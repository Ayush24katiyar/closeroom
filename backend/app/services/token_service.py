"""Raw upload-token generation, hashing and public URL building."""

import hashlib
import secrets

from app.core.config import settings


def generate_token() -> str:
    """URL-safe random token (256 bits of entropy)."""
    return secrets.token_urlsafe(32)


def hash_token(raw: str) -> str:
    """SHA-256 hex digest stored in ``upload_tokens.token_hash``."""
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def build_upload_url(raw_token: str) -> str:
    """Public frontend URL the client opens to see the checklist and upload files.

    The token lives in the URL fragment so browsers never send it to servers,
    access logs or ``Referer`` headers.
    """
    return f"{settings.frontend_url.rstrip('/')}/upload#{raw_token}"
