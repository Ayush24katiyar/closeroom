"""Auth business logic: register a firm + owner, log in, build auth responses."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ConflictError, UnauthorizedError
from app.core.security import hash_password, normalize_email, verify_password
from app.models.enums import UserRole
from app.models.firm import Firm
from app.models.user import User
from app.repositories.firm_repo import FirmRepository
from app.repositories.user_repo import UserRepository
from app.schemas.auth import AuthResponse, FirmOut, UserOut
from app.services.audit_service import record_audit

_INVALID_CREDENTIALS = "Invalid email or password."


def auth_response(user: User, firm: Firm) -> AuthResponse:
    return AuthResponse(
        user=UserOut.model_validate(user),
        firm=FirmOut.model_validate(firm),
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
    return auth_response(user, firm)


async def login(
    session: AsyncSession,
    *,
    email: str,
    password: str,
) -> AuthResponse:
    user = await UserRepository(session).get_by_email(normalize_email(email))
    if user is None or not verify_password(password, user.password_hash):
        raise UnauthorizedError(_INVALID_CREDENTIALS)
    firm = await FirmRepository(session).get_by_id(user.firm_id)
    if firm is None:
        raise UnauthorizedError(_INVALID_CREDENTIALS)
    return auth_response(user, firm)
