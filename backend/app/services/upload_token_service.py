"""Issue and resolve magic-link upload tokens."""

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import GoneError, NotFoundError
from app.models.upload_token import UploadToken
from app.repositories.upload_token_repo import UploadTokenRepository
from app.services.token_service import build_upload_url, generate_token, hash_token


@dataclass(frozen=True)
class IssuedToken:
    token: UploadToken
    raw_token: str
    upload_url: str
    expires_at: datetime


async def issue_upload_token(
    session: AsyncSession,
    *,
    firm_id,
    client_id,
    request_id,
    expires_hours: int | None = None,
    now: datetime | None = None,
) -> IssuedToken:
    """Create a fresh magic-link token for a request.

    Only the SHA-256 hash is stored; the raw token is returned once to the caller.
    Existing tokens are NOT revoked here — callers decide that (see
    ``UploadTokenRepository.revoke_for_request``).
    """
    now = now or datetime.now(timezone.utc)
    hours = settings.upload_token_expire_hours if expires_hours is None else expires_hours
    expires_at = now + timedelta(hours=hours)
    raw_token = generate_token()
    token = UploadToken(
        firm_id=firm_id,
        client_id=client_id,
        request_id=request_id,
        token_hash=hash_token(raw_token),
        expires_at=expires_at,
    )
    await UploadTokenRepository(session).add(token)
    return IssuedToken(
        token=token,
        raw_token=raw_token,
        upload_url=build_upload_url(raw_token),
        expires_at=expires_at,
    )


async def resolve_token(
    session: AsyncSession,
    raw_token: str,
) -> UploadToken:
    """Look up a raw token regardless of its active state. Unknown/blank -> 404."""
    candidate = (raw_token or "").strip()
    if not candidate:
        raise NotFoundError("Upload link is invalid.")
    token = await UploadTokenRepository(session).get_by_hash(hash_token(candidate))
    if token is None:
        raise NotFoundError("Upload link is invalid.")
    return token


def ensure_token_active(token: UploadToken, *, now: datetime) -> None:
    """Revoked -> 410; expired -> 410."""
    if token.revoked_at is not None:
        raise GoneError("This upload link is no longer active.")
    if token.expires_at <= now:
        raise GoneError("This upload link has expired.")


async def resolve_active_token(
    session: AsyncSession,
    raw_token: str,
    *,
    now: datetime | None = None,
) -> UploadToken:
    """Look up a raw token. Unknown -> 404; revoked/expired -> 410."""
    now = now or datetime.now(timezone.utc)
    token = await resolve_token(session, raw_token)
    ensure_token_active(token, now=now)
    return token
