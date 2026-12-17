"""Google OAuth Authorization Code flow helpers and pending-signup tokens."""

from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import httpx
import jwt

from app.core.config import settings
from app.core.errors import AppError, UnauthorizedError

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"

OAUTH_STATE_COOKIE = "closeroom_oauth_state"
GOOGLE_SIGNUP_COOKIE = "closeroom_google_signup"
PENDING_TTL_MINUTES = 15
JWT_ALGORITHM = "HS256"


class GoogleOAuthError(Exception):
    """Raised when Google's token exchange or userinfo call fails."""


def is_configured() -> bool:
    return bool(settings.google_client_id and settings.google_client_secret)


def require_configured() -> None:
    if not is_configured():
        raise AppError(
            "Google sign-in is not configured.",
            status_code=503,
            code="google_not_configured",
        )


def redirect_uri() -> str:
    return f"{settings.backend_url.rstrip('/')}/api/v1/auth/google/callback"


def build_authorization_url(state: str) -> str:
    params = {
        "client_id": settings.google_client_id,
        "redirect_uri": redirect_uri(),
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "prompt": "select_account",
    }
    return f"{GOOGLE_AUTH_URL}?{urlencode(params)}"


async def fetch_google_profile(code: str) -> dict:
    """Exchange an authorization code and return the OpenID userinfo claims."""
    data = {
        "code": code,
        "client_id": settings.google_client_id,
        "client_secret": settings.google_client_secret,
        "redirect_uri": redirect_uri(),
        "grant_type": "authorization_code",
    }
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            token_response = await client.post(GOOGLE_TOKEN_URL, data=data)
            if not 200 <= token_response.status_code < 300:
                raise GoogleOAuthError("Google token exchange failed.")
            token_payload = token_response.json()
            access_token = token_payload.get("access_token")
            if not access_token:
                raise GoogleOAuthError("Google token exchange returned no access token.")
            userinfo_response = await client.get(
                GOOGLE_USERINFO_URL,
                headers={"Authorization": f"Bearer {access_token}"},
            )
            if not 200 <= userinfo_response.status_code < 300:
                raise GoogleOAuthError("Google userinfo request failed.")
            return userinfo_response.json()
    except httpx.HTTPError as exc:
        raise GoogleOAuthError("Google request failed.") from exc
    except ValueError as exc:
        raise GoogleOAuthError("Google returned an invalid response.") from exc


def create_pending_token(*, email: str, full_name: str, google_sub: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "typ": "google_signup",
        "email": email,
        "full_name": full_name,
        "google_sub": google_sub,
        "exp": now + timedelta(minutes=PENDING_TTL_MINUTES),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=JWT_ALGORITHM)


def decode_pending_token(token: str | None) -> dict:
    expired_error = UnauthorizedError(
        "Google sign-up session expired. Try again.", status_code=401, code="unauthorized"
    )
    if not token:
        raise expired_error
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        raise expired_error from None
    if (
        payload.get("typ") != "google_signup"
        or not payload.get("email")
        or not payload.get("full_name")
        or not payload.get("google_sub")
    ):
        raise expired_error
    return payload
