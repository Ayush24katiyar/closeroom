"""Google OAuth flow tests: start redirect, pending token, linking, completion."""

import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlparse

import jwt
from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password
from app.models.audit import AuditLog
from app.models.firm import Firm
from app.models.user import User
from app.services import google_oauth_service
from app.services.auth_service import google_login_or_link


def _unique_email(prefix: str = "google") -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}@example.com"


def _configure(monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "test-client-id")
    monkeypatch.setattr(settings, "google_client_secret", "test-client-secret")


async def test_google_start_requires_configuration(api_client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "")
    monkeypatch.setattr(settings, "google_client_secret", "")

    response = await api_client.get("/auth/google/start", follow_redirects=False)

    assert response.status_code == 503
    assert response.json() == {
        "detail": "Google sign-in is not configured.",
        "code": "google_not_configured",
    }


async def test_google_start_redirects_with_state_cookie(api_client, monkeypatch):
    _configure(monkeypatch)
    monkeypatch.setattr(settings, "backend_url", "http://localhost:8000")

    response = await api_client.get("/auth/google/start", follow_redirects=False)

    assert response.status_code == 302
    location = response.headers["location"]
    parsed = urlparse(location)
    assert f"{parsed.scheme}://{parsed.netloc}{parsed.path}" == (
        "https://accounts.google.com/o/oauth2/v2/auth"
    )
    query = parse_qs(parsed.query)
    assert query["client_id"] == ["test-client-id"]
    assert query["response_type"] == ["code"]
    assert query["scope"] == ["openid email profile"]
    assert query["prompt"] == ["select_account"]
    assert query["redirect_uri"] == [
        "http://localhost:8000/api/v1/auth/google/callback"
    ]
    state = query["state"][0]
    assert len(state) >= 32

    set_cookie = response.headers.get("set-cookie", "")
    lowered = set_cookie.lower()
    assert f"{google_oauth_service.OAUTH_STATE_COOKIE}={state}" in set_cookie
    assert "httponly" in lowered
    assert "samesite=lax" in lowered.replace(" ", "")
    assert "path=/api/v1/auth/google" in lowered
    assert "max-age=600" in lowered


async def test_google_pending_without_cookie_is_401(api_client, monkeypatch):
    _configure(monkeypatch)

    response = await api_client.get("/auth/google/pending")

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Google sign-up session expired. Try again.",
        "code": "unauthorized",
    }


async def test_google_pending_requires_configuration(api_client, monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "")
    monkeypatch.setattr(settings, "google_client_secret", "")

    response = await api_client.get("/auth/google/pending")
    assert response.status_code == 503
    assert response.json()["code"] == "google_not_configured"


async def test_google_callback_without_state_redirects_to_login_error(
    api_client, monkeypatch
):
    _configure(monkeypatch)

    response = await api_client.get(
        "/auth/google/callback", params={"code": "abc"}, follow_redirects=False
    )

    assert response.status_code == 302
    assert response.headers["location"] == "http://localhost:3000/login?error=google"


async def test_google_login_or_link_links_existing_email_account(
    db_session, test_database
):
    firm = Firm(name=f"Google Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    email = _unique_email("existing")
    verified_at = datetime.now(timezone.utc)
    user = User(
        firm_id=firm.id,
        email=email,
        password_hash=hash_password("password-123"),
        full_name="Existing User",
        role="owner",
        email_verified_at=verified_at,
    )
    db_session.add(user)
    await db_session.commit()

    result = await google_login_or_link(
        db_session,
        google_sub="google-sub-1",
        email=email,
        full_name="Existing User",
    )
    await db_session.commit()

    assert result.status == "authenticated"
    assert result.response is not None
    assert result.response.user.id == user.id
    assert result.response.user.google_connected is True
    assert result.response.user.email_verified is True

    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(User, user.id)
        assert stored is not None
        assert stored.google_sub == "google-sub-1"
        assert stored.email_verified_at == verified_at
        logs = list(await fresh.scalars(select(AuditLog)))
        assert any(log.action == "user.google_linked" for log in logs)


async def test_google_login_or_link_returns_existing_by_sub_and_signup_for_new(
    db_session, test_database
):
    firm = Firm(name=f"Google Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    email = _unique_email("sub")
    user = User(
        firm_id=firm.id,
        email=email,
        password_hash=None,
        full_name="Sub User",
        role="owner",
        google_sub="google-sub-2",
    )
    db_session.add(user)
    await db_session.commit()

    found = await google_login_or_link(
        db_session,
        google_sub="google-sub-2",
        email=_unique_email("other"),
        full_name="Ignored",
    )
    assert found.status == "authenticated"
    assert found.response is not None
    assert found.response.user.id == user.id

    missing = await google_login_or_link(
        db_session,
        google_sub="google-sub-new",
        email=_unique_email("new"),
        full_name="New User",
    )
    assert missing.status == "signup_required"
    assert missing.response is None


async def _start_google_state(api_client) -> str:
    response = await api_client.get("/auth/google/start", follow_redirects=False)
    assert response.status_code == 302
    parsed = urlparse(response.headers["location"])
    return parse_qs(parsed.query)["state"][0]


def _fake_google_profile(monkeypatch, *, sub: str, email: str, name: str = "Google User"):
    async def _fetch(code: str) -> dict:
        assert code
        return {
            "sub": sub,
            "email": email,
            "email_verified": True,
            "name": name,
        }

    monkeypatch.setattr(google_oauth_service, "fetch_google_profile", _fetch)


async def test_google_callback_unverified_account_requires_link(
    api_client, db_session, test_database, monkeypatch
):
    _configure(monkeypatch)
    firm = Firm(name=f"Google Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    email = _unique_email("unverified")
    user = User(
        firm_id=firm.id,
        email=email,
        password_hash=hash_password("password-123"),
        full_name="Unverified User",
        role="owner",
    )
    db_session.add(user)
    await db_session.commit()

    state = await _start_google_state(api_client)
    _fake_google_profile(
        monkeypatch, sub="google-sub-unverified", email=email, name="Google User"
    )
    response = await api_client.get(
        "/auth/google/callback",
        params={"code": "auth-code", "state": state},
        follow_redirects=False,
    )

    assert response.status_code == 302
    assert response.headers["location"] == (
        "http://localhost:3000/login?error=google_link_required"
    )
    assert response.cookies.get(settings.cookie_name) is None
    assert api_client.cookies.get(settings.cookie_name) is None

    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(User, user.id)
        assert stored is not None
        assert stored.google_sub is None
        assert stored.email_verified_at is None
        logs = list(await fresh.scalars(select(AuditLog)))
        assert not any(log.action == "user.google_linked" for log in logs)


async def test_google_callback_links_verified_account(
    api_client, db_session, test_database, monkeypatch
):
    _configure(monkeypatch)
    firm = Firm(name=f"Google Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    email = _unique_email("verified")
    verified_at = datetime.now(timezone.utc)
    user = User(
        firm_id=firm.id,
        email=email,
        password_hash=hash_password("password-123"),
        full_name="Verified User",
        role="owner",
        email_verified_at=verified_at,
    )
    db_session.add(user)
    await db_session.commit()

    state = await _start_google_state(api_client)
    _fake_google_profile(
        monkeypatch, sub="google-sub-verified", email=email, name="Google User"
    )
    response = await api_client.get(
        "/auth/google/callback",
        params={"code": "auth-code", "state": state},
        follow_redirects=False,
    )

    assert response.status_code == 302
    assert response.headers["location"] == "http://localhost:3000/dashboard"
    assert response.cookies.get(settings.cookie_name) is not None

    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(User, user.id)
        assert stored is not None
        assert stored.google_sub == "google-sub-verified"
        assert stored.email_verified_at == verified_at
        logs = list(await fresh.scalars(select(AuditLog)))
        assert sum(log.action == "user.google_linked" for log in logs) == 1


async def test_google_callback_does_not_overwrite_existing_google_sub(
    api_client, db_session, test_database, monkeypatch
):
    _configure(monkeypatch)
    firm = Firm(name=f"Google Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    email = _unique_email("different-sub")
    user = User(
        firm_id=firm.id,
        email=email,
        password_hash=hash_password("password-123"),
        full_name="Already Linked",
        role="owner",
        email_verified_at=datetime.now(timezone.utc),
        google_sub="original-google-sub",
    )
    db_session.add(user)
    await db_session.commit()

    state = await _start_google_state(api_client)
    _fake_google_profile(
        monkeypatch, sub="different-google-sub", email=email, name="Google User"
    )
    response = await api_client.get(
        "/auth/google/callback",
        params={"code": "auth-code", "state": state},
        follow_redirects=False,
    )

    assert response.status_code == 302
    assert response.headers["location"] == (
        "http://localhost:3000/login?error=google_link_required"
    )
    assert response.cookies.get(settings.cookie_name) is None
    assert api_client.cookies.get(settings.cookie_name) is None

    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(User, user.id)
        assert stored is not None
        assert stored.google_sub == "original-google-sub"
        logs = list(await fresh.scalars(select(AuditLog)))
        assert not any(log.action == "user.google_linked" for log in logs)


async def test_google_pending_and_complete_create_account(
    api_client, test_database, monkeypatch
):
    _configure(monkeypatch)
    email = _unique_email("signup")
    token = google_oauth_service.create_pending_token(
        email=email,
        full_name="Google Person",
        google_sub="google-sub-3",
    )
    api_client.cookies.set(google_oauth_service.GOOGLE_SIGNUP_COOKIE, token)

    pending = await api_client.get("/auth/google/pending")
    assert pending.status_code == 200
    assert pending.json() == {"email": email, "full_name": "Google Person"}

    complete = await api_client.post(
        "/auth/google/complete", json={"firm_name": "  Google Books  "}
    )
    assert complete.status_code == 201, complete.text
    body = complete.json()
    assert body["firm"]["name"] == "Google Books"
    assert body["user"]["email"] == email
    assert body["user"]["has_password"] is False
    assert body["user"]["google_connected"] is True
    assert body["user"]["email_verified"] is True
    assert settings.cookie_name in complete.cookies
    assert any(
        "max-age=0" in header.lower()
        for header in complete.headers.get_list("set-cookie")
    )

    async with test_database.sessionmaker() as fresh:
        user = await fresh.scalar(select(User).where(User.email == email))
        assert user is not None
        assert user.password_hash is None
        assert user.google_sub == "google-sub-3"
        assert user.email_verified_at is not None
        logs = list(await fresh.scalars(select(AuditLog)))
        registered = [log for log in logs if log.action == "user.registered"]
        assert len(registered) == 1
        assert registered[0].details is not None
        assert registered[0].details["method"] == "google"
        assert registered[0].details["firm_name"] == "Google Books"

    # Replaying the same pending sign-up now conflicts on email/google_sub.
    api_client.cookies.set(google_oauth_service.GOOGLE_SIGNUP_COOKIE, token)
    again = await api_client.post(
        "/auth/google/complete", json={"firm_name": "Another Firm"}
    )
    assert again.status_code == 409
    assert again.json()["code"] == "conflict"


async def test_google_pending_token_expired_is_401(api_client, monkeypatch):
    _configure(monkeypatch)
    monkeypatch.setattr(
        settings, "secret_key", "test-secret-key-for-jwt-0123456789abcdef"
    )

    expired = jwt.encode(
        {
            "typ": "google_signup",
            "email": "expired@example.com",
            "full_name": "Expired",
            "google_sub": "sub-expired",
            "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
        },
        settings.secret_key,
        algorithm="HS256",
    )
    api_client.cookies.set(google_oauth_service.GOOGLE_SIGNUP_COOKIE, expired)

    response = await api_client.get("/auth/google/pending")
    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"
