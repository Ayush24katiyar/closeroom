"""Shared FastAPI dependencies. Feature routers depend on ``get_current_auth``:

    auth: AuthContext = Depends(get_current_auth)
    firm_id = auth.firm.id
    user_id = auth.user.id
"""

from dataclasses import dataclass
from uuid import UUID

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import AppError, ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.firm import Firm
from app.models.user import User
from app.services import billing_service


@dataclass
class AuthContext:
    user: User
    firm: Firm


def _extract_token(request: Request) -> str | None:
    """Cookie wins; otherwise ``Authorization: Bearer <token>``."""
    cookie_token = request.cookies.get(settings.cookie_name)
    if cookie_token:
        return cookie_token
    header = request.headers.get("Authorization") or ""
    scheme, _, credentials = header.partition(" ")
    if scheme.lower() == "bearer" and credentials.strip():
        return credentials.strip()
    return None


async def get_current_auth(
    request: Request,
    session: AsyncSession = Depends(get_db),
) -> AuthContext:
    token = _extract_token(request)
    if not token:
        raise UnauthorizedError("Authentication required.")
    payload = decode_access_token(token)
    if payload is None:
        raise UnauthorizedError("Invalid or expired session.")
    try:
        user_id = UUID(str(payload["sub"]))
        firm_id = UUID(str(payload["firm"]))
    except (KeyError, ValueError):
        raise UnauthorizedError("Invalid or expired session.") from None

    user = await session.get(User, user_id)
    if user is None or user.firm_id != firm_id:
        raise UnauthorizedError("Invalid or expired session.")
    if int(payload.get("ver", 0)) != int(user.token_version or 0):
        raise UnauthorizedError("Invalid or expired session.")
    firm = await session.get(Firm, firm_id)
    if firm is None:
        raise UnauthorizedError("Invalid or expired session.")
    return AuthContext(user=user, firm=firm)


async def get_verified_auth(auth: AuthContext = Depends(get_current_auth)) -> AuthContext:
    if auth.user.email_verified_at is None:
        raise ForbiddenError(
            "Verify your email address to continue.", code="email_not_verified"
        )
    return auth


def require_entitlement(feature: str):
    """Dependency factory: verified auth plus a server-side active entitlement."""

    async def dependency(
        auth: AuthContext = Depends(get_verified_auth),
        session: AsyncSession = Depends(get_db),
    ) -> AuthContext:
        if not settings.billing_enabled:
            return auth
        if not await billing_service.has_entitlement(
            session, auth.firm.id, feature
        ):
            raise AppError(
                "An active subscription is required to use this feature.",
                status_code=402,
                code="entitlement_required",
            )
        return auth

    return dependency
