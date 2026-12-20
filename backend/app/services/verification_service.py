"""One-time email verification / password reset codes.

Codes are 6 digits, stored only as argon2 hashes, expire after 10 minutes,
allow 5 failed attempts and enforce a 45 second resend cooldown per purpose.
"""

import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.security import hash_password, normalize_email, verify_password
from app.models.verification import VerificationCode
from app.repositories.verification_repo import VerificationRepository, lock_user_codes

CODE_TTL_MINUTES = 10
MAX_ATTEMPTS = 5
RESEND_COOLDOWN_SECONDS = 45

PURPOSE_VERIFY_EMAIL = "verify_email"
PURPOSE_CHANGE_EMAIL = "change_email"
PURPOSE_RESET_PASSWORD = "reset_password"
PURPOSE_REAUTH = "reauth"

INVALID_CODE_MESSAGE = "That code is invalid or has expired."


def _invalid_code_error() -> AppError:
    return AppError(INVALID_CODE_MESSAGE, status_code=400, code="invalid_code")


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


async def issue_code(
    session: AsyncSession,
    *,
    user_id: UUID,
    email: str,
    purpose: str,
    enforce_cooldown: bool = True,
) -> str | None:
    """Create a fresh 6-digit code and return the plaintext once.

    With ``enforce_cooldown`` a request within 45s of an active code raises 429;
    otherwise it returns None without creating a code.
    """
    now = datetime.now(timezone.utc)
    # Serialize concurrent issue requests for the same user so only one can pass cooldown.
    await lock_user_codes(session, user_id)
    repo = VerificationRepository(session)
    active = await repo.list_active(user_id, purpose)
    if active:
        latest_created_at = _as_utc(active[0].created_at)
        if (now - latest_created_at).total_seconds() < RESEND_COOLDOWN_SECONDS:
            if enforce_cooldown:
                raise AppError(
                    "Please wait 45 seconds before requesting another code.",
                    status_code=429,
                    code="rate_limited",
                )
            return None
        for previous in active:
            previous.consumed_at = now

    plain_code = f"{secrets.randbelow(1_000_000):06d}"
    await repo.add(
        VerificationCode(
            user_id=user_id,
            email=normalize_email(email),
            purpose=purpose,
            code_hash=hash_password(plain_code),
            expires_at=now + timedelta(minutes=CODE_TTL_MINUTES),
            attempts=0,
        )
    )
    return plain_code


async def verify_code(
    session: AsyncSession,
    *,
    user_id: UUID,
    email: str,
    purpose: str,
    code: str,
) -> None:
    """Validate and consume the latest matching code, or raise 400 invalid_code."""
    code = code.strip()
    if len(code) != 6 or not code.isascii() or not code.isdigit():
        raise _invalid_code_error()
    normalized_email = normalize_email(email)
    row = await VerificationRepository(session).get_latest_active(
        user_id, purpose, email=normalized_email
    )
    if row is None:
        raise _invalid_code_error()

    now = datetime.now(timezone.utc)
    if _as_utc(row.expires_at) <= now or row.attempts >= MAX_ATTEMPTS:
        raise _invalid_code_error()
    if not verify_password(code, row.code_hash):
        await session.execute(
            update(VerificationCode)
            .where(
                VerificationCode.id == row.id,
                VerificationCode.attempts < MAX_ATTEMPTS,
            )
            .values(attempts=VerificationCode.attempts + 1)
            .execution_options(synchronize_session=False)
        )
        # Commit here because the request dependency rolls back when we raise;
        # otherwise failed-attempt lockout would never persist.
        await session.commit()
        raise _invalid_code_error()

    result = await session.execute(
        update(VerificationCode)
        .where(VerificationCode.id == row.id, VerificationCode.consumed_at.is_(None))
        .values(consumed_at=now)
        .returning(VerificationCode.id)
    )
    if result.scalar_one_or_none() is None:
        raise _invalid_code_error()
