"""Auth business logic: register a firm + owner, log in, build auth responses."""

import logging
import secrets
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Literal

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ConflictError, UnauthorizedError
from app.core.security import hash_password, normalize_email, verify_password
from app.models.enums import UserRole
from app.models.firm import Firm
from app.models.user import User
from app.repositories.firm_repo import FirmRepository
from app.repositories.user_repo import UserRepository
from app.repositories.verification_repo import VerificationRepository
from app.schemas.auth import AuthResponse, FirmOut, UserOut
from app.services.audit_service import record_audit
from app.services.email_service import send_verification_code_email
from app.services.email_validation import validate_deliverable_email
from app.services.verification_service import (
    INVALID_CODE_MESSAGE,
    PURPOSE_CHANGE_EMAIL,
    PURPOSE_REAUTH,
    PURPOSE_RESET_PASSWORD,
    PURPOSE_VERIFY_EMAIL,
    issue_code,
    verify_code,
)

logger = logging.getLogger(__name__)

_INVALID_CREDENTIALS = "Invalid email or password."
_dummy_password_hash_cache: str | None = None


def _dummy_password_hash() -> str:
    """Cached argon2 hash used to equalize timing for unknown/Google-only accounts."""
    global _dummy_password_hash_cache
    if _dummy_password_hash_cache is None:
        _dummy_password_hash_cache = hash_password(secrets.token_hex(16))
    return _dummy_password_hash_cache


def _invalid_code_error() -> AppError:
    return AppError(INVALID_CODE_MESSAGE, status_code=400, code="invalid_code")


def auth_response(user: User, firm: Firm) -> AuthResponse:
    return AuthResponse(
        user=UserOut.model_validate(user),
        firm=FirmOut.model_validate(firm),
    )


async def _queue_verification_email(
    session: AsyncSession,
    *,
    user: User,
    to_email: str,
    purpose: str,
    enforce_cooldown: bool = True,
) -> None:
    code = await issue_code(
        session,
        user_id=user.id,
        email=to_email,
        purpose=purpose,
        enforce_cooldown=enforce_cooldown,
    )
    if code:
        await send_verification_code_email(
            session,
            to_email=to_email,
            full_name=user.full_name,
            code=code,
            purpose=purpose,
            firm_id=user.firm_id,
        )


async def register(
    session: AsyncSession,
    *,
    firm_name: str,
    full_name: str,
    email: str,
    password: str,
) -> AuthResponse:
    normalized_email = normalize_email(email)
    stripped_firm_name = firm_name.strip()
    if not stripped_firm_name:
        raise AppError(
            "Firm name must not be blank.", status_code=422, code="validation_error"
        )
    stripped_full_name = full_name.strip()
    if not stripped_full_name:
        raise AppError(
            "Full name must not be blank.", status_code=422, code="validation_error"
        )
    await validate_deliverable_email(normalized_email)
    users = UserRepository(session)
    if await users.get_by_email(normalized_email) is not None:
        raise ConflictError("An account with this email already exists.")

    firm = await FirmRepository(session).add(Firm(name=stripped_firm_name))
    user = await users.add(
        User(
            firm_id=firm.id,
            email=normalized_email,
            password_hash=hash_password(password),
            full_name=stripped_full_name,
            role=UserRole.OWNER.value,
        )
    )
    await record_audit(
        session,
        firm_id=firm.id,
        action="user.registered",
        entity_type="user",
        entity_id=user.id,
        actor_user_id=user.id,
        actor_type="user",
        details={"firm_id": str(firm.id), "firm_name": firm.name},
    )
    try:
        await _queue_verification_email(
            session, user=user, to_email=user.email, purpose=PURPOSE_VERIFY_EMAIL
        )
    except Exception:
        # Verification email is best-effort; registration itself already succeeded.
        logger.exception("Failed to queue verification email for user %s", user.id)
    return auth_response(user, firm)


async def login(
    session: AsyncSession,
    *,
    email: str,
    password: str,
) -> AuthResponse:
    user = await UserRepository(session).get_by_email(normalize_email(email))
    if user is None or user.password_hash is None:
        verify_password(password, _dummy_password_hash())
        raise UnauthorizedError(_INVALID_CREDENTIALS)
    if not verify_password(password, user.password_hash):
        raise UnauthorizedError(_INVALID_CREDENTIALS)
    firm = await FirmRepository(session).get_by_id(user.firm_id)
    if firm is None:
        raise UnauthorizedError(_INVALID_CREDENTIALS)
    return auth_response(user, firm)


async def update_profile(
    session: AsyncSession,
    *,
    user: User,
    firm: Firm,
    full_name: str,
) -> AuthResponse:
    stripped = full_name.strip()
    if not stripped:
        raise AppError(
            "Full name must not be blank.", status_code=422, code="validation_error"
        )
    user.full_name = stripped
    await record_audit(
        session,
        firm_id=user.firm_id,
        action="user.profile_updated",
        entity_type="user",
        entity_id=user.id,
        actor_user_id=user.id,
    )
    await session.flush()
    return auth_response(user, firm)


async def change_password(
    session: AsyncSession,
    *,
    user: User,
    current_password: str,
    new_password: str,
    code: str = "",
) -> None:
    if user.has_password:
        if not current_password or not verify_password(
            current_password, user.password_hash or ""
        ):
            raise AppError(
                "Current password is incorrect.",
                status_code=400,
                code="invalid_password",
            )
    else:
        await verify_code(
            session,
            user_id=user.id,
            email=user.email,
            purpose=PURPOSE_REAUTH,
            code=code,
        )
    user.password_hash = hash_password(new_password)
    user.token_version = int(user.token_version or 0) + 1
    await record_audit(
        session,
        firm_id=user.firm_id,
        action="user.password_changed",
        entity_type="user",
        entity_id=user.id,
        actor_user_id=user.id,
    )
    await session.flush()


async def forgot_password(session: AsyncSession, *, email: str) -> None:
    user = await UserRepository(session).get_by_email(normalize_email(email))
    if user is None:
        hash_password(secrets.token_hex(16))
        return
    await _queue_verification_email(
        session,
        user=user,
        to_email=user.email,
        purpose=PURPOSE_RESET_PASSWORD,
        enforce_cooldown=False,
    )


async def reset_password(
    session: AsyncSession,
    *,
    email: str,
    code: str,
    new_password: str,
) -> None:
    user = await UserRepository(session).get_by_email(normalize_email(email))
    if user is None:
        verify_password(code, _dummy_password_hash())
        raise _invalid_code_error()
    await verify_code(
        session,
        user_id=user.id,
        email=user.email,
        purpose=PURPOSE_RESET_PASSWORD,
        code=code,
    )
    user.password_hash = hash_password(new_password)
    user.token_version = int(user.token_version or 0) + 1
    await record_audit(
        session,
        firm_id=user.firm_id,
        action="user.password_reset",
        entity_type="user",
        entity_id=user.id,
        actor_user_id=user.id,
    )
    await session.flush()


async def request_email_change(
    session: AsyncSession,
    *,
    user: User,
    new_email: str,
    current_password: str,
    code: str = "",
) -> None:
    target = normalize_email(new_email)
    await validate_deliverable_email(target)
    if target == user.email:
        raise AppError(
            "That is already your email address.",
            status_code=422,
            code="validation_error",
        )
    if await UserRepository(session).get_by_email(target) is not None:
        raise ConflictError("An account with this email already exists.")
    if user.has_password:
        if not current_password or not verify_password(
            current_password, user.password_hash or ""
        ):
            raise AppError(
                "Current password is incorrect.",
                status_code=400,
                code="invalid_password",
            )
    else:
        await verify_code(
            session,
            user_id=user.id,
            email=user.email,
            purpose=PURPOSE_REAUTH,
            code=code,
        )
    await _queue_verification_email(
        session, user=user, to_email=target, purpose=PURPOSE_CHANGE_EMAIL
    )


async def confirm_email_change(
    session: AsyncSession,
    *,
    user: User,
    firm: Firm,
    code: str,
) -> AuthResponse:
    pending = await VerificationRepository(session).get_latest_active(
        user.id, PURPOSE_CHANGE_EMAIL
    )
    if pending is None:
        raise _invalid_code_error()
    await verify_code(
        session,
        user_id=user.id,
        email=pending.email,
        purpose=PURPOSE_CHANGE_EMAIL,
        code=code,
    )
    existing = await UserRepository(session).get_by_email(pending.email)
    if existing is not None and existing.id != user.id:
        raise ConflictError("An account with this email already exists.")
    user.email = pending.email
    user.email_verified_at = datetime.now(timezone.utc)
    await record_audit(
        session,
        firm_id=user.firm_id,
        action="user.email_changed",
        entity_type="user",
        entity_id=user.id,
        actor_user_id=user.id,
        details={"changed": True},
    )
    await session.flush()
    return auth_response(user, firm)


async def request_email_verification(session: AsyncSession, *, user: User) -> None:
    if user.email_verified:
        raise AppError(
            "Your email is already verified.", status_code=409, code="conflict"
        )
    await _queue_verification_email(
        session, user=user, to_email=user.email, purpose=PURPOSE_VERIFY_EMAIL
    )


async def request_reauth_code(session: AsyncSession, *, user: User) -> None:
    await _queue_verification_email(
        session, user=user, to_email=user.email, purpose=PURPOSE_REAUTH
    )


async def confirm_email_verification(
    session: AsyncSession,
    *,
    user: User,
    firm: Firm,
    code: str,
) -> AuthResponse:
    await verify_code(
        session,
        user_id=user.id,
        email=user.email,
        purpose=PURPOSE_VERIFY_EMAIL,
        code=code,
    )
    user.email_verified_at = datetime.now(timezone.utc)
    await record_audit(
        session,
        firm_id=user.firm_id,
        action="user.email_verified",
        entity_type="user",
        entity_id=user.id,
        actor_user_id=user.id,
    )
    await session.flush()
    return auth_response(user, firm)


GoogleLoginStatus = Literal["authenticated", "link_required", "signup_required"]


@dataclass(frozen=True)
class GoogleLoginResult:
    status: GoogleLoginStatus
    response: AuthResponse | None = None


async def google_login_or_link(
    session: AsyncSession,
    *,
    google_sub: str,
    email: str,
    full_name: str,
) -> GoogleLoginResult:
    """Resolve a Google identity to an existing account or a next step.

    Never auto-links to an unverified account or overwrites an existing Google link:
    either case returns ``link_required`` so the user proves ownership first.
    """
    users = UserRepository(session)
    firms = FirmRepository(session)
    user = await users.get_by_google_sub(google_sub)
    if user is None:
        user = await users.get_by_email(normalize_email(email))
        if user is None:
            return GoogleLoginResult(status="signup_required")
        if user.email_verified_at is None or user.google_sub is not None:
            return GoogleLoginResult(status="link_required")
        user.google_sub = google_sub
        await record_audit(
            session,
            firm_id=user.firm_id,
            action="user.google_linked",
            entity_type="user",
            entity_id=user.id,
            actor_user_id=user.id,
        )
        await session.flush()
    firm = await firms.get_by_id(user.firm_id)
    if firm is None:
        return GoogleLoginResult(status="link_required")
    return GoogleLoginResult(status="authenticated", response=auth_response(user, firm))


async def complete_google_signup(
    session: AsyncSession,
    *,
    email: str,
    full_name: str,
    google_sub: str,
    firm_name: str,
) -> AuthResponse:
    stripped_firm_name = firm_name.strip()
    if not stripped_firm_name:
        raise AppError(
            "Firm name must not be blank.", status_code=422, code="validation_error"
        )
    normalized_email = normalize_email(email)
    users = UserRepository(session)
    if (
        await users.get_by_email(normalized_email) is not None
        or await users.get_by_google_sub(google_sub) is not None
    ):
        raise ConflictError("An account with this email already exists.")

    stripped_full_name = full_name.strip() or normalized_email.split("@")[0]
    firm = await FirmRepository(session).add(Firm(name=stripped_firm_name))
    user = await users.add(
        User(
            firm_id=firm.id,
            email=normalized_email,
            password_hash=None,
            full_name=stripped_full_name[:200],
            role=UserRole.OWNER.value,
            email_verified_at=datetime.now(timezone.utc),
            google_sub=google_sub,
        )
    )
    await record_audit(
        session,
        firm_id=firm.id,
        action="user.registered",
        entity_type="user",
        entity_id=user.id,
        actor_user_id=user.id,
        actor_type="user",
        details={
            "firm_id": str(firm.id),
            "firm_name": firm.name,
            "method": "google",
        },
    )
    return auth_response(user, firm)
