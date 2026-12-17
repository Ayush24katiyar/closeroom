"""Auth tests: register, login, logout, /me (cookie + bearer) and validation."""

import re
import uuid

from sqlalchemy import func, select

from app.core.config import settings
from app.core.security import verify_password
from app.models.audit import AuditLog
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.user import User
from app.models.verification import VerificationCode


def _unique_email(prefix: str = "owner") -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}@example.com"


def _register_payload(**overrides) -> dict:
    payload = {
        "firm_name": f"Firm {uuid.uuid4().hex[:8]}",
        "full_name": "Dana Whitfield",
        "email": _unique_email(),
        "password": "correct-horse-battery",
    }
    payload.update(overrides)
    return payload


async def _register(api_client, **overrides):
    payload = _register_payload(**overrides)
    response = await api_client.post("/auth/register", json=payload)
    assert response.status_code == 201, response.text
    return payload, response


# ----------------------------------------------------------------------- register


async def test_register_creates_firm_user_and_audit(api_client, db_session):
    raw_email = f"Owner-{uuid.uuid4().hex[:8]}@Example.COM"
    payload = _register_payload(
        firm_name="  Bright Books  ",
        full_name="  Dana Whitfield  ",
        email=raw_email,
    )
    response = await api_client.post("/auth/register", json=payload)

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"user", "firm"}
    assert set(body["user"]) == {
        "id",
        "email",
        "full_name",
        "role",
        "firm_id",
        "email_verified",
        "has_password",
        "google_connected",
    }
    assert set(body["firm"]) == {"id", "name"}
    assert body["user"]["email"] == raw_email.lower()
    assert body["user"]["full_name"] == "Dana Whitfield"
    assert body["user"]["role"] == "owner"
    assert body["user"]["firm_id"] == body["firm"]["id"]
    assert body["user"]["email_verified"] is False
    assert body["user"]["has_password"] is True
    assert body["user"]["google_connected"] is False
    assert body["firm"]["name"] == "Bright Books"

    set_cookie = response.headers.get("set-cookie", "")
    lowered = set_cookie.lower()
    assert f"{settings.cookie_name}=" in set_cookie
    assert "httponly" in lowered
    assert "samesite=lax" in lowered.replace(" ", "")
    assert "path=/" in lowered
    assert f"max-age={settings.access_token_expire_minutes * 60}" in lowered
    assert response.cookies.get(settings.cookie_name)

    user = await db_session.scalar(select(User).where(User.email == raw_email.lower()))
    assert user is not None
    assert str(user.id) == body["user"]["id"]
    assert str(user.firm_id) == body["firm"]["id"]
    assert user.password_hash != payload["password"]
    assert payload["password"] not in user.password_hash
    assert verify_password(payload["password"], user.password_hash)

    firm = await db_session.get(Firm, user.firm_id)
    assert firm is not None
    assert firm.name == "Bright Books"

    logs = (await db_session.scalars(select(AuditLog))).all()
    assert len(logs) == 1
    log = logs[0]
    assert log.firm_id == firm.id
    assert log.action == "user.registered"
    assert log.entity_type == "user"
    assert log.entity_id == user.id
    assert log.actor_type == "user"
    assert log.actor_user_id == user.id
    assert log.details == {"firm_id": str(firm.id), "firm_name": "Bright Books"}

    codes = (
        await db_session.scalars(
            select(VerificationCode).where(VerificationCode.user_id == user.id)
        )
    ).all()
    assert len(codes) == 1
    assert codes[0].purpose == "verify_email"
    assert codes[0].email == raw_email.lower()
    assert codes[0].consumed_at is None

    emails = (await db_session.scalars(select(EmailOutbox))).all()
    assert len(emails) == 1
    outbox = emails[0]
    assert outbox.kind == "verify_email"
    assert outbox.to_email == raw_email.lower()
    assert outbox.sent_at is None
    match = re.search(r"\b(\d{6})\b", outbox.body)
    assert match is not None


async def test_register_duplicate_email_returns_409_case_insensitive(api_client, db_session):
    payload = _register_payload(email=f"Owner-{uuid.uuid4().hex[:8]}@Example.com")
    first = await api_client.post("/auth/register", json=payload)
    assert first.status_code == 201

    duplicate = payload | {
        "email": payload["email"].upper(),
        "firm_name": "Second Firm",
    }
    response = await api_client.post("/auth/register", json=duplicate)

    assert response.status_code == 409
    assert response.json() == {
        "detail": "An account with this email already exists.",
        "code": "conflict",
    }
    assert await db_session.scalar(select(func.count()).select_from(User)) == 1
    assert await db_session.scalar(select(func.count()).select_from(Firm)) == 1
    assert await db_session.scalar(select(func.count()).select_from(AuditLog)) == 1


# -------------------------------------------------------------------------- login


async def test_login_sets_cookie_and_returns_session(api_client):
    payload, register_response = await _register(api_client)
    registered = register_response.json()
    api_client.cookies.clear()

    response = await api_client.post(
        "/auth/login",
        json={"email": payload["email"].upper(), "password": payload["password"]},
    )

    assert response.status_code == 200
    assert response.json() == registered
    set_cookie = response.headers.get("set-cookie", "")
    lowered = set_cookie.lower()
    assert f"{settings.cookie_name}=" in set_cookie
    assert "httponly" in lowered
    assert "samesite=lax" in lowered.replace(" ", "")
    assert "path=/" in lowered
    assert response.cookies.get(settings.cookie_name)


async def test_login_wrong_password_returns_401(api_client):
    payload, _ = await _register(api_client)
    api_client.cookies.clear()

    response = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": "not-the-password"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Invalid email or password.",
        "code": "unauthorized",
    }
    assert response.headers.get("set-cookie") is None


async def test_login_unknown_email_returns_401(api_client):
    response = await api_client.post(
        "/auth/login",
        json={"email": _unique_email("nobody"), "password": "whatever-password"},
    )

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Invalid email or password.",
        "code": "unauthorized",
    }
    assert response.headers.get("set-cookie") is None


# ------------------------------------------------------------------------- logout


async def test_logout_clears_cookie_and_is_idempotent(api_client):
    await _register(api_client)
    assert api_client.cookies.get(settings.cookie_name)

    response = await api_client.post("/auth/logout")

    assert response.status_code == 204
    assert response.content == b""
    set_cookie = response.headers.get("set-cookie", "")
    lowered = set_cookie.lower()
    assert f"{settings.cookie_name}=" in set_cookie
    assert "max-age=0" in lowered
    assert "path=/" in lowered
    assert api_client.cookies.get(settings.cookie_name) is None

    # No auth required; calling it again is still a clean 204.
    again = await api_client.post("/auth/logout")
    assert again.status_code == 204
    assert again.content == b""
    assert f"{settings.cookie_name}=" in again.headers.get("set-cookie", "")


# ----------------------------------------------------------------------------- me


async def test_me_with_cookie_returns_user_and_firm(api_client):
    _payload, register_response = await _register(api_client)
    registered = register_response.json()

    response = await api_client.get("/auth/me")

    assert response.status_code == 200
    assert response.json() == registered
    set_cookie = response.headers.get("set-cookie", "")
    assert f"{settings.cookie_name}=" in set_cookie
    assert "httponly" in set_cookie.lower()
    assert response.cookies.get(settings.cookie_name)


async def test_me_with_bearer_token_returns_user_and_firm(api_client):
    _payload, register_response = await _register(api_client)
    registered = register_response.json()
    token = register_response.cookies.get(settings.cookie_name)
    assert token

    api_client.cookies.clear()
    response = await api_client.get(
        "/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == registered
    assert f"{settings.cookie_name}=" in response.headers.get("set-cookie", "")


async def test_me_without_token_returns_401(api_client):
    api_client.cookies.clear()

    response = await api_client.get("/auth/me")

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Authentication required.",
        "code": "unauthorized",
    }


async def test_me_with_invalid_token_returns_401(api_client):
    api_client.cookies.clear()

    response = await api_client.get(
        "/auth/me",
        headers={"Authorization": "Bearer not-a-real-token"},
    )

    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


# --------------------------------------------------------------------- validation


async def test_register_validation_error_shape(api_client):
    response = await api_client.post(
        "/auth/register",
        json={
            "firm_name": "",
            "full_name": "",
            "email": "not-an-email",
            "password": "short",
        },
    )

    assert response.status_code == 422
    body = response.json()
    assert body["detail"] == "Request validation failed."
    assert body["code"] == "validation_error"
    assert isinstance(body["errors"], list) and body["errors"]
    for error in body["errors"]:
        assert set(error) == {"type", "loc", "msg"}
        assert isinstance(error["type"], str)
        assert isinstance(error["msg"], str)
        assert isinstance(error["loc"], list)
        assert error["loc"][0] == "body"
    fields = {error["loc"][-1] for error in body["errors"]}
    assert {"firm_name", "full_name", "email", "password"} <= fields


async def test_login_validation_error_shape(api_client):
    response = await api_client.post(
        "/auth/login",
        json={"email": "not-an-email", "password": ""},
    )

    assert response.status_code == 422
    body = response.json()
    assert body["detail"] == "Request validation failed."
    assert body["code"] == "validation_error"
    fields = {error["loc"][-1] for error in body["errors"]}
    assert {"email", "password"} <= fields
