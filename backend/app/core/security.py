"""Password hashing and access-token helpers (pwdlib argon2 + PyJWT HS256)."""

from datetime import datetime, timedelta, timezone
from uuid import UUID

import jwt
from pwdlib import PasswordHash

from app.core.config import settings

_ALGORITHM = "HS256"
_password_hash = PasswordHash.recommended()


def normalize_email(email: str) -> str:
    """Canonical form for account emails: trimmed + lowercased."""
    return email.strip().lower()


def hash_password(password: str) -> str:
    return _password_hash.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _password_hash.verify(password, password_hash)
    except Exception:
        # Unknown/corrupt hashes are simply a failed verification.
        return False


def create_access_token(
    user_id: UUID | str,
    firm_id: UUID | str,
    expires_minutes: int | None = None,
    token_version: int = 0,
) -> str:
    now = datetime.now(timezone.utc)
    minutes = settings.access_token_expire_minutes if expires_minutes is None else expires_minutes
    payload = {
        "sub": str(user_id),
        "firm": str(firm_id),
        "ver": int(token_version),
        "iat": now,
        "exp": now + timedelta(minutes=minutes),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=_ALGORITHM)


def decode_access_token(token: str) -> dict | None:
    """Return the token claims, or None when the token is missing/invalid/expired."""
    if not token:
        return None
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[_ALGORITHM])
    except jwt.PyJWTError:
        return None
    if not payload.get("sub") or not payload.get("firm"):
        return None
    return payload
