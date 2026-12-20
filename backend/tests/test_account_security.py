"""Account security tests: email verification, password change/reset, email change."""

import re
import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.models.audit import AuditLog
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.user import User
from app.models.verification import VerificationCode

INVALID_CODE = {
    "detail": "That code is invalid or has expired.",
    "code": "invalid_code",
}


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


async def _latest_code(test_database, *, kind: str, to_email: str | None = None) -> str:
    async with test_database.sessionmaker() as session:
        stmt = (
            select(EmailOutbox)
            .where(EmailOutbox.kind == kind)
            .order_by(EmailOutbox.created_at.desc())
            .limit(1)
        )
        if to_email is not None:
            stmt = stmt.where(EmailOutbox.to_email == to_email)
        row = await session.scalar(stmt)
        assert row is not None, f"no {kind} email queued"
        match = re.search(r"\b(\d{6})\b", row.body)
        assert match is not None, row.body
        return match.group(1)


async def _outbox_count(test_database, *, kind: str | None = None) -> int:
    async with test_database.sessionmaker() as session:
        stmt = select(func.count()).select_from(EmailOutbox)
        if kind is not None:
            stmt = stmt.where(EmailOutbox.kind == kind)
        return int(await session.scalar(stmt) or 0)


def _wrong_code(code: str) -> str:
    return "000000" if code != "000000" else "111111"


async def _seed_user(db_session, *, email: str, password: str | None = "seed-password-1"):
    firm = Firm(name=f"Seed Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=email.lower(),
        password_hash=hash_password(password) if password is not None else None,
        full_name="Seed User",
        role="owner",
    )
    db_session.add(user)
    await db_session.flush()
    await db_session.commit()
    return firm, user


# ---------------------------------------------------------------- email verification


async def test_email_verification_confirm_marks_verified(api_client, test_database):
    payload, _ = await _register(api_client)
    code = await _latest_code(test_database, kind="verify_email")

    response = await api_client.post(
        "/auth/email/verify/confirm", json={"code": code}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["user"]["email_verified"] is True
    assert body["user"]["email"] == payload["email"].lower()

    async with test_database.sessionmaker() as fresh:
        user = await fresh.scalar(
            select(User).where(User.email == payload["email"].lower())
        )
        assert user is not None
        assert user.email_verified_at is not None
        logs = list(await fresh.scalars(select(AuditLog)))
        assert any(log.action == "user.email_verified" for log in logs)

    # Already verified -> 409.
    again = await api_client.post("/auth/email/verify/request")
    assert again.status_code == 409
    assert again.json() == {
        "detail": "Your email is already verified.",
        "code": "conflict",
    }


async def test_email_verification_wrong_code_is_400(api_client, test_database):
    await _register(api_client)
    code = await _latest_code(test_database, kind="verify_email")

    response = await api_client.post(
        "/auth/email/verify/confirm", json={"code": _wrong_code(code)}
    )
    assert response.status_code == 400
    assert response.json() == INVALID_CODE


async def test_email_verify_request_issues_new_code_and_confirms(
    api_client, db_session, test_database
):
    email = _unique_email("seed")
    firm, user = await _seed_user(db_session, email=email)
    api_client.cookies.set(
        settings.cookie_name, create_access_token(user.id, firm.id)
    )

    request = await api_client.post("/auth/email/verify/request")
    assert request.status_code == 204
    code = await _latest_code(test_database, kind="verify_email", to_email=email)
    assert await _outbox_count(test_database, kind="verify_email") == 1

    confirm = await api_client.post(
        "/auth/email/verify/confirm", json={"code": code}
    )
    assert confirm.status_code == 200
    assert confirm.json()["user"]["email_verified"] is True


async def test_email_verification_locks_out_after_five_failed_attempts(
    api_client, test_database
):
    await _register(api_client)
    code = await _latest_code(test_database, kind="verify_email")
    wrong = _wrong_code(code)

    for _ in range(5):
        response = await api_client.post(
            "/auth/email/verify/confirm", json={"code": wrong}
        )
        assert response.status_code == 400
        assert response.json() == INVALID_CODE

    blocked = await api_client.post(
        "/auth/email/verify/confirm", json={"code": code}
    )
    assert blocked.status_code == 400
    assert blocked.json() == INVALID_CODE

    async with test_database.sessionmaker() as fresh:
        row = await fresh.scalar(
            select(VerificationCode).where(VerificationCode.purpose == "verify_email")
        )
        assert row is not None
        assert row.attempts == 5
        assert row.consumed_at is None


async def test_email_verify_request_cooldown_returns_429(api_client):
    await _register(api_client)

    response = await api_client.post("/auth/email/verify/request")

    assert response.status_code == 429
    assert response.json() == {
        "detail": "Please wait 45 seconds before requesting another code.",
        "code": "rate_limited",
    }


# ------------------------------------------------------------------ change password


async def test_change_password_requires_valid_current_password(
    api_client, test_database
):
    payload, _ = await _register(api_client)

    wrong = await api_client.post(
        "/auth/password/change",
        json={
            "current_password": "not-the-password",
            "new_password": "brand-new-password",
        },
    )
    assert wrong.status_code == 400
    assert wrong.json() == {
        "detail": "Current password is incorrect.",
        "code": "invalid_password",
    }

    ok = await api_client.post(
        "/auth/password/change",
        json={
            "current_password": payload["password"],
            "new_password": "brand-new-password",
        },
    )
    assert ok.status_code == 204

    async with test_database.sessionmaker() as fresh:
        logs = list(await fresh.scalars(select(AuditLog)))
        assert any(log.action == "user.password_changed" for log in logs)

    api_client.cookies.clear()
    old_login = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": payload["password"]},
    )
    assert old_login.status_code == 401
    new_login = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": "brand-new-password"},
    )
    assert new_login.status_code == 200
    assert new_login.json()["user"]["has_password"] is True


async def test_google_only_user_can_set_initial_password(
    api_client, db_session, test_database
):
    email = _unique_email("googleonly")
    firm, user = await _seed_user(db_session, email=email, password=None)
    user.email_verified_at = datetime.now(timezone.utc)
    await db_session.commit()
    api_client.cookies.set(
        settings.cookie_name, create_access_token(user.id, firm.id)
    )

    no_code = await api_client.post(
        "/auth/password/change",
        json={"new_password": "first-password-1"},
    )
    assert no_code.status_code == 400
    assert no_code.json() == INVALID_CODE

    requested = await api_client.post("/auth/reauth/request")
    assert requested.status_code == 204
    code = await _latest_code(test_database, kind="reauth", to_email=email)

    response = await api_client.post(
        "/auth/password/change",
        json={"new_password": "first-password-1", "code": code},
    )

    assert response.status_code == 204
    assert response.cookies.get(settings.cookie_name)
    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(User, user.id)
        assert stored is not None
        assert stored.password_hash is not None

    api_client.cookies.clear()
    login = await api_client.post(
        "/auth/login",
        json={"email": email, "password": "first-password-1"},
    )
    assert login.status_code == 200


# ------------------------------------------------------------- forgot/reset password


async def test_forgot_password_unknown_email_is_204_and_queues_nothing(
    api_client, test_database
):
    response = await api_client.post(
        "/auth/password/forgot", json={"email": _unique_email("nobody")}
    )

    assert response.status_code == 204
    assert response.content == b""
    assert await _outbox_count(test_database) == 0


async def test_forgot_and_reset_password_flow(api_client, test_database):
    payload, _ = await _register(api_client)
    api_client.cookies.clear()

    forgot = await api_client.post(
        "/auth/password/forgot", json={"email": payload["email"].upper()}
    )
    assert forgot.status_code == 204
    code = await _latest_code(
        test_database, kind="reset_password", to_email=payload["email"].lower()
    )

    wrong = await api_client.post(
        "/auth/password/reset",
        json={
            "email": payload["email"],
            "code": _wrong_code(code),
            "new_password": "reset-password-1",
        },
    )
    assert wrong.status_code == 400
    assert wrong.json() == INVALID_CODE

    reset = await api_client.post(
        "/auth/password/reset",
        json={
            "email": payload["email"],
            "code": code,
            "new_password": "reset-password-1",
        },
    )
    assert reset.status_code == 204

    async with test_database.sessionmaker() as fresh:
        logs = list(await fresh.scalars(select(AuditLog)))
        assert any(log.action == "user.password_reset" for log in logs)

    old_login = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": payload["password"]},
    )
    assert old_login.status_code == 401
    new_login = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": "reset-password-1"},
    )
    assert new_login.status_code == 200


async def test_password_reset_locks_out_after_five_failed_attempts(
    api_client, test_database
):
    payload, _ = await _register(api_client)
    api_client.cookies.clear()

    forgot = await api_client.post(
        "/auth/password/forgot", json={"email": payload["email"]}
    )
    assert forgot.status_code == 204
    code = await _latest_code(
        test_database, kind="reset_password", to_email=payload["email"].lower()
    )
    wrong = _wrong_code(code)

    for _ in range(5):
        response = await api_client.post(
            "/auth/password/reset",
            json={
                "email": payload["email"],
                "code": wrong,
                "new_password": "reset-password-1",
            },
        )
        assert response.status_code == 400
        assert response.json() == INVALID_CODE

    blocked = await api_client.post(
        "/auth/password/reset",
        json={
            "email": payload["email"],
            "code": code,
            "new_password": "reset-password-1",
        },
    )
    assert blocked.status_code == 400
    assert blocked.json() == INVALID_CODE

    async with test_database.sessionmaker() as fresh:
        row = await fresh.scalar(
            select(VerificationCode).where(VerificationCode.purpose == "reset_password")
        )
        assert row is not None
        assert row.attempts == 5

    login = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": payload["password"]},
    )
    assert login.status_code == 200


async def test_reset_password_unknown_email_returns_invalid_code(api_client):
    response = await api_client.post(
        "/auth/password/reset",
        json={
            "email": _unique_email("nobody"),
            "code": "123456",
            "new_password": "reset-password-1",
        },
    )
    assert response.status_code == 400
    assert response.json() == INVALID_CODE


# ----------------------------------------------------------------------- email change


async def test_change_email_flow(api_client, db_session, test_database):
    payload, _ = await _register(api_client)
    new_email = _unique_email("changed")

    wrong = await api_client.post(
        "/auth/email/request",
        json={"new_email": new_email, "current_password": "wrong-password"},
    )
    assert wrong.status_code == 400
    assert wrong.json()["code"] == "invalid_password"

    request = await api_client.post(
        "/auth/email/request",
        json={"new_email": new_email, "current_password": payload["password"]},
    )
    assert request.status_code == 204
    code = await _latest_code(
        test_database, kind="change_email", to_email=new_email.lower()
    )

    bad_confirm = await api_client.post(
        "/auth/email/confirm", json={"code": _wrong_code(code)}
    )
    assert bad_confirm.status_code == 400
    assert bad_confirm.json() == INVALID_CODE

    confirm = await api_client.post("/auth/email/confirm", json={"code": code})
    assert confirm.status_code == 200
    body = confirm.json()
    assert body["user"]["email"] == new_email.lower()
    assert body["user"]["email_verified"] is True

    async with test_database.sessionmaker() as fresh:
        user = await fresh.scalar(select(User).where(User.email == new_email.lower()))
        assert user is not None
        assert user.email_verified_at is not None
        logs = list(await fresh.scalars(select(AuditLog)))
        assert any(log.action == "user.email_changed" for log in logs)

    api_client.cookies.clear()
    old_login = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": payload["password"]},
    )
    assert old_login.status_code == 401
    new_login = await api_client.post(
        "/auth/login",
        json={"email": new_email, "password": payload["password"]},
    )
    assert new_login.status_code == 200


async def test_change_email_validates_same_and_existing(
    api_client, db_session, test_database
):
    payload, _ = await _register(api_client)

    same = await api_client.post(
        "/auth/email/request",
        json={"new_email": payload["email"], "current_password": payload["password"]},
    )
    assert same.status_code == 422
    assert same.json() == {
        "detail": "That is already your email address.",
        "code": "validation_error",
    }

    existing_email = _unique_email("taken")
    await _seed_user(db_session, email=existing_email)
    conflict = await api_client.post(
        "/auth/email/request",
        json={"new_email": existing_email, "current_password": payload["password"]},
    )
    assert conflict.status_code == 409
    assert conflict.json() == {
        "detail": "An account with this email already exists.",
        "code": "conflict",
    }


async def test_change_email_request_cooldown_returns_429(api_client):
    payload, _ = await _register(api_client)

    first = await api_client.post(
        "/auth/email/request",
        json={
            "new_email": _unique_email("first"),
            "current_password": payload["password"],
        },
    )
    assert first.status_code == 204

    second = await api_client.post(
        "/auth/email/request",
        json={
            "new_email": _unique_email("second"),
            "current_password": payload["password"],
        },
    )
    assert second.status_code == 429
    assert second.json()["code"] == "rate_limited"


async def test_confirm_email_change_without_pending_code_is_400(api_client):
    await _register(api_client)
    response = await api_client.post("/auth/email/confirm", json={"code": "123456"})
    assert response.status_code == 400
    assert response.json() == INVALID_CODE


# ------------------------------------------------------------------------ profile


async def test_update_profile_trims_and_audits(api_client, test_database):
    await _register(api_client)

    blank = await api_client.patch("/auth/me", json={"full_name": "   "})
    assert blank.status_code == 422
    assert blank.json()["code"] == "validation_error"

    response = await api_client.patch("/auth/me", json={"full_name": "  New Name  "})
    assert response.status_code == 200
    assert response.json()["user"]["full_name"] == "New Name"

    async with test_database.sessionmaker() as fresh:
        logs = list(await fresh.scalars(select(AuditLog)))
        assert any(log.action == "user.profile_updated" for log in logs)


async def test_verification_codes_are_hashed_and_single_use(
    api_client, test_database
):
    payload, _ = await _register(api_client)
    code = await _latest_code(test_database, kind="verify_email")

    async with test_database.sessionmaker() as fresh:
        row = await fresh.scalar(select(VerificationCode))
        assert row is not None
        assert row.code_hash != code
        assert row.attempts == 0

    confirm = await api_client.post("/auth/email/verify/confirm", json={"code": code})
    assert confirm.status_code == 200
    replay = await api_client.post("/auth/email/verify/confirm", json={"code": code})
    assert replay.status_code == 400
    assert replay.json() == INVALID_CODE
    assert payload["email"] == payload["email"].lower()
