"""Security hardening pass 1: sessions, reauth, rate limits, hardening, OTP race."""

import asyncio
import re
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from pydantic import ValidationError
from sqlalchemy import select, update

from app.core.config import Settings, settings
from app.core.errors import AppError
from app.core.rate_limit import limiter, reset_rate_limits
from app.core.security import create_access_token, decode_access_token
from app.main import create_app
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.user import User
from app.models.verification import VerificationCode
from app.repositories.verification_repo import VerificationRepository
from app.services.email_service import (
    queue_email,
    send_reminder_email,
    send_verification_code_email,
)
from app.services import verification_service
from app.services.verification_service import issue_code, verify_code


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


async def _google_only_user(db_session, *, email: str | None = None):
    email = email or _unique_email("googleonly")
    firm = Firm(name=f"Google Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=email,
        password_hash=None,
        full_name="Google Owner",
        role="owner",
        email_verified_at=datetime.now(timezone.utc),
    )
    db_session.add(user)
    await db_session.commit()
    return firm, user


# -------------------------------------------------------- token version / sessions


def test_access_token_includes_token_version():
    token = create_access_token(uuid.uuid4(), uuid.uuid4(), token_version=3)
    payload = decode_access_token(token)
    assert payload is not None
    assert payload["ver"] == 3
    default_payload = decode_access_token(create_access_token(uuid.uuid4(), uuid.uuid4()))
    assert default_payload is not None
    assert default_payload["ver"] == 0


async def test_password_change_revokes_old_cookie_and_issues_fresh_cookie(
    api_client, test_database
):
    payload, register_response = await _register(api_client)
    old_cookie = register_response.cookies.get(settings.cookie_name)
    assert old_cookie

    changed = await api_client.post(
        "/auth/password/change",
        json={
            "current_password": payload["password"],
            "new_password": "brand-new-password-1",
        },
    )
    assert changed.status_code == 204
    new_cookie = changed.cookies.get(settings.cookie_name)
    assert new_cookie and new_cookie != old_cookie

    api_client.cookies.clear()
    fresh = await api_client.get(
        "/auth/me", headers={"Cookie": f"{settings.cookie_name}={new_cookie}"}
    )
    assert fresh.status_code == 200

    api_client.cookies.clear()
    old = await api_client.get(
        "/auth/me", headers={"Cookie": f"{settings.cookie_name}={old_cookie}"}
    )
    assert old.status_code == 401
    assert old.json()["detail"] == "Invalid or expired session."


async def test_password_change_old_bearer_is_rejected(api_client, test_database):
    payload, register_response = await _register(api_client)
    old_token = register_response.cookies.get(settings.cookie_name)
    assert old_token

    changed = await api_client.post(
        "/auth/password/change",
        json={
            "current_password": payload["password"],
            "new_password": "brand-new-password-1",
        },
    )
    assert changed.status_code == 204

    api_client.cookies.clear()
    old = await api_client.get(
        "/auth/me", headers={"Authorization": f"Bearer {old_token}"}
    )
    assert old.status_code == 401


async def test_password_reset_revokes_pre_reset_bearer(api_client, test_database):
    payload, register_response = await _register(api_client)
    old_token = register_response.cookies.get(settings.cookie_name)
    assert old_token
    api_client.cookies.clear()

    forgot = await api_client.post(
        "/auth/password/forgot", json={"email": payload["email"]}
    )
    assert forgot.status_code == 204
    code = await _latest_code(
        test_database, kind="reset_password", to_email=payload["email"].lower()
    )
    reset = await api_client.post(
        "/auth/password/reset",
        json={
            "email": payload["email"],
            "code": code,
            "new_password": "reset-password-1",
        },
    )
    assert reset.status_code == 204

    old = await api_client.get(
        "/auth/me", headers={"Authorization": f"Bearer {old_token}"}
    )
    assert old.status_code == 401


async def test_logout_revokes_replayed_cookie(api_client):
    _payload, register_response = await _register(api_client)
    old_cookie = register_response.cookies.get(settings.cookie_name)
    assert old_cookie

    response = await api_client.post("/auth/logout")
    assert response.status_code == 204

    api_client.cookies.clear()
    replay = await api_client.get(
        "/auth/me", headers={"Cookie": f"{settings.cookie_name}={old_cookie}"}
    )
    assert replay.status_code == 401


async def test_logout_with_bogus_token_is_still_204(api_client):
    api_client.cookies.clear()
    response = await api_client.post(
        "/auth/logout", headers={"Authorization": "Bearer not-a-real-token"}
    )
    assert response.status_code == 204


# ------------------------------------------------------- passwordless re-auth


async def test_google_only_change_password_requires_reauth_code(
    api_client, db_session, test_database
):
    _firm, user = await _google_only_user(db_session)
    token = create_access_token(user.id, _firm.id)
    api_client.cookies.clear()
    headers = {"Authorization": f"Bearer {token}"}

    requested = await api_client.post("/auth/reauth/request", headers=headers)
    assert requested.status_code == 204
    code = await _latest_code(test_database, kind="reauth", to_email=user.email)

    no_code = await api_client.post(
        "/auth/password/change",
        json={"new_password": "first-password-1"},
        headers=headers,
    )
    assert no_code.status_code == 400
    assert no_code.json()["code"] == "invalid_code"

    ok = await api_client.post(
        "/auth/password/change",
        json={"new_password": "first-password-1", "code": code},
        headers=headers,
    )
    assert ok.status_code == 204

    api_client.cookies.clear()
    login = await api_client.post(
        "/auth/login",
        json={"email": user.email, "password": "first-password-1"},
    )
    assert login.status_code == 200


async def test_google_only_email_change_requires_reauth_code(
    api_client, db_session, test_database
):
    _firm, user = await _google_only_user(db_session)
    token = create_access_token(user.id, _firm.id)
    api_client.cookies.clear()
    headers = {"Authorization": f"Bearer {token}"}

    requested = await api_client.post("/auth/reauth/request", headers=headers)
    assert requested.status_code == 204
    code = await _latest_code(test_database, kind="reauth", to_email=user.email)

    new_email = _unique_email("new")
    no_code = await api_client.post(
        "/auth/email/request",
        json={"new_email": new_email},
        headers=headers,
    )
    assert no_code.status_code == 400
    assert no_code.json()["code"] == "invalid_code"

    ok = await api_client.post(
        "/auth/email/request",
        json={"new_email": new_email, "code": code},
        headers=headers,
    )
    assert ok.status_code == 204
    change_code = await _latest_code(
        test_database, kind="change_email", to_email=new_email.lower()
    )
    assert re.fullmatch(r"\d{6}", change_code)


async def test_reauth_email_copy_contains_code(db_session):
    firm = Firm(name=f"Copy Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=_unique_email("copy"),
        password_hash=None,
        full_name="Copy User",
        role="owner",
    )
    db_session.add(user)
    await db_session.flush()

    row = await send_verification_code_email(
        db_session,
        to_email=user.email,
        full_name=user.full_name,
        code="123456",
        purpose="reauth",
        firm_id=firm.id,
    )
    assert row.kind == "reauth"
    assert "123456" in row.body
    assert row.subject


# ----------------------------------------------------------------- rate limiting


async def test_login_rate_limit_blocks_eleventh_attempt(api_client, monkeypatch):
    monkeypatch.setattr(settings, "rate_limit_enabled", True)
    reset_rate_limits()
    email = _unique_email("ratelimit")

    for _ in range(10):
        response = await api_client.post(
            "/auth/login",
            json={"email": email, "password": "wrong-password"},
        )
        assert response.status_code == 401

    blocked = await api_client.post(
        "/auth/login",
        json={"email": email, "password": "wrong-password"},
    )
    assert blocked.status_code == 429
    assert blocked.json() == {
        "detail": "Too many attempts. Please try again later.",
        "code": "rate_limited",
    }


async def test_forgot_password_rate_limit_blocks_sixth_attempt(
    api_client, monkeypatch
):
    monkeypatch.setattr(settings, "rate_limit_enabled", True)
    reset_rate_limits()
    email = _unique_email("forgot")

    for _ in range(5):
        response = await api_client.post(
            "/auth/password/forgot", json={"email": email}
        )
        assert response.status_code == 204

    blocked = await api_client.post(
        "/auth/password/forgot", json={"email": email}
    )
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "rate_limited"


async def test_change_password_rate_limit_blocks_eleventh_attempt(
    api_client, monkeypatch
):
    payload, _ = await _register(api_client)
    monkeypatch.setattr(settings, "rate_limit_enabled", True)
    reset_rate_limits()

    for _ in range(10):
        response = await api_client.post(
            "/auth/password/change",
            json={
                "current_password": "wrong-password",
                "new_password": "brand-new-password-1",
            },
        )
        assert response.status_code == 400

    blocked = await api_client.post(
        "/auth/password/change",
        json={
            "current_password": payload["password"],
            "new_password": "brand-new-password-1",
        },
    )
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "rate_limited"


async def test_reset_password_rate_limit_blocks_eleventh_attempt(
    api_client, monkeypatch
):
    monkeypatch.setattr(settings, "rate_limit_enabled", True)
    reset_rate_limits()
    email = _unique_email("resetlimit")

    for _ in range(10):
        response = await api_client.post(
            "/auth/password/reset",
            json={
                "email": email,
                "code": "123456",
                "new_password": "reset-password-1",
            },
        )
        assert response.status_code == 400

    blocked = await api_client.post(
        "/auth/password/reset",
        json={
            "email": email,
            "code": "123456",
            "new_password": "reset-password-1",
        },
    )
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "rate_limited"


# ----------------------------------------------------------- timing equalization


async def test_unknown_email_and_wrong_password_both_401(api_client):
    payload, _ = await _register(api_client)
    api_client.cookies.clear()

    wrong = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": "wrong-password"},
    )
    unknown = await api_client.post(
        "/auth/login",
        json={"email": _unique_email("nobody"), "password": "wrong-password"},
    )
    assert wrong.status_code == 401
    assert unknown.status_code == 401
    assert wrong.json() == unknown.json()


# -------------------------------------------------------- production hardening


def test_settings_rejects_weak_secret_keys():
    for bad in (
        "short",
        "replace-with-a-long-random-string",
        "changeme",
        "secret",
        "dev-secret",
    ):
        with pytest.raises(ValidationError):
            Settings(_env_file=None, secret_key=bad)

    valid = Settings(_env_file=None, secret_key="a" * 40)
    assert valid.secret_key == "a" * 40


def test_create_app_disables_docs_outside_dev(monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    production_app = create_app()
    assert production_app.docs_url is None
    assert production_app.redoc_url is None
    assert production_app.openapi_url is None


async def test_request_body_limit_returns_413(api_client, monkeypatch):
    monkeypatch.setattr(settings, "max_upload_bytes", 100)
    limit = 100 + 1_048_576
    body = '{"email":"a@b.com","password":"' + ("x" * limit) + '"}'
    response = await api_client.post(
        "/auth/login",
        content=body.encode(),
        headers={
            "Content-Type": "application/json",
            "Origin": settings.frontend_url.rstrip("/"),
        },
    )
    assert response.status_code == 413
    assert response.json() == {
        "detail": "Request body is too large.",
        "code": "payload_too_large",
    }
    assert response.headers.get("access-control-allow-origin")


async def test_queue_email_sanitizes_crlf_in_headers(db_session):
    firm = Firm(name=f"CRLF Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()

    row = await send_reminder_email(
        db_session,
        to_email="client@example.com\r\nBcc: evil@example.com",
        firm_name="CRLF Firm",
        client_name="Client",
        request_title="Books\r\nBcc: evil@example.com",
        period_label=None,
        due_date=None,
        upload_url="http://localhost:3000/upload/token",
        kind="manual",
        outstanding_count=1,
        firm_id=firm.id,
        related_id=uuid.uuid4(),
    )
    assert "\r" not in row.subject and "\n" not in row.subject
    assert "Books" in row.subject
    assert "Bcc: evil@example.com" in row.subject
    assert "\r" not in row.to_email and "\n" not in row.to_email

    direct = await queue_email(
        db_session,
        to_email="a@example.com\r\nX-Evil: 1",
        subject="Hi\r\nBcc: evil@example.com",
        body="body",
        kind="test",
    )
    assert "\r" not in direct.subject and "\n" not in direct.subject
    assert "\r" not in direct.to_email and "\n" not in direct.to_email


# ------------------------------------------------------------------- OTP race


async def test_verify_code_rejects_when_consumed_concurrently(
    db_session, test_database, monkeypatch
):
    firm = Firm(name=f"Race Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=_unique_email("race"),
        password_hash=None,
        full_name="Race User",
        role="owner",
    )
    db_session.add(user)
    await db_session.flush()
    code = await issue_code(
        db_session, user_id=user.id, email=user.email, purpose="verify_email"
    )
    assert code is not None
    await db_session.commit()

    async def racing_get_latest_active(self, user_id, purpose, *, email=None):
        stmt = select(VerificationCode).where(
            VerificationCode.user_id == user_id,
            VerificationCode.purpose == purpose,
            VerificationCode.consumed_at.is_(None),
        )
        if email is not None:
            stmt = stmt.where(VerificationCode.email == email)
        stmt = stmt.order_by(
            VerificationCode.created_at.desc(), VerificationCode.id.desc()
        ).limit(1)
        row = await self.session.scalar(stmt)
        if row is not None:
            async with test_database.sessionmaker() as other:
                await other.execute(
                    update(VerificationCode)
                    .where(VerificationCode.id == row.id)
                    .values(consumed_at=datetime.now(timezone.utc))
                )
                await other.commit()
        return row

    monkeypatch.setattr(
        VerificationRepository, "get_latest_active", racing_get_latest_active
    )
    with pytest.raises(Exception) as exc_info:
        await verify_code(
            db_session,
            user_id=user.id,
            email=user.email,
            purpose="verify_email",
            code=code,
        )
    assert getattr(exc_info.value, "code", None) == "invalid_code"


async def test_verify_code_rejects_non_digits_without_consuming_attempt(
    db_session, test_database
):
    firm = Firm(name=f"Otp Format Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=_unique_email("otpformat"),
        password_hash=None,
        full_name="Otp Format User",
        role="owner",
    )
    db_session.add(user)
    await db_session.flush()
    code = await issue_code(
        db_session, user_id=user.id, email=user.email, purpose="verify_email"
    )
    assert code is not None
    await db_session.commit()

    for bad in ("12ab56", "12345", "1234567", "１２３４５６"):
        with pytest.raises(AppError) as exc_info:
            await verify_code(
                db_session,
                user_id=user.id,
                email=user.email,
                purpose="verify_email",
                code=bad,
            )
        assert exc_info.value.code == "invalid_code"
        assert exc_info.value.status_code == 400

    async with test_database.sessionmaker() as fresh:
        row = await fresh.scalar(
            select(VerificationCode).where(VerificationCode.user_id == user.id)
        )
        assert row is not None
        assert row.attempts == 0
        assert row.consumed_at is None

    await verify_code(
        db_session,
        user_id=user.id,
        email=user.email,
        purpose="verify_email",
        code=f" {code} ",
    )
    await db_session.commit()
    async with test_database.sessionmaker() as fresh:
        row = await fresh.scalar(
            select(VerificationCode).where(VerificationCode.user_id == user.id)
        )
        assert row is not None
        assert row.consumed_at is not None


async def test_concurrent_issue_and_verify_do_not_deadlock(
    db_session, test_database
):
    firm = Firm(name=f"Deadlock Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=_unique_email("deadlock"),
        password_hash=None,
        full_name="Deadlock User",
        role="owner",
    )
    db_session.add(user)
    await db_session.flush()
    old_code = await issue_code(
        db_session, user_id=user.id, email=user.email, purpose="verify_email"
    )
    assert old_code is not None
    await db_session.commit()

    async with test_database.sessionmaker() as session:
        await session.execute(
            update(VerificationCode)
            .where(VerificationCode.user_id == user.id)
            .values(created_at=datetime.now(timezone.utc) - timedelta(seconds=60))
        )
        await session.commit()

    issuer_ready = asyncio.Event()
    release_issuer = asyncio.Event()
    issued: dict[str, str] = {}

    async def issuer() -> tuple[str, str | None]:
        async with test_database.sessionmaker() as session:
            new_code = await issue_code(
                session,
                user_id=user.id,
                email=user.email,
                purpose="verify_email",
                enforce_cooldown=False,
            )
            assert new_code is not None
            issued["code"] = new_code
            issuer_ready.set()
            await release_issuer.wait()
            await session.commit()
            return ("issued", new_code)

    async def verifier() -> tuple[str, str | None]:
        await issuer_ready.wait()
        wrong = "000000" if issued["code"] != "000000" else "111111"
        async with test_database.sessionmaker() as session:
            try:
                await verify_code(
                    session,
                    user_id=user.id,
                    email=user.email,
                    purpose="verify_email",
                    code=wrong,
                )
            except AppError as exc:
                assert exc.code == "invalid_code"
                return ("invalid_code", None)
            await session.commit()
            return ("verified", None)

    issuer_task = asyncio.create_task(issuer())
    await asyncio.wait_for(issuer_ready.wait(), timeout=5)
    verifier_task = asyncio.create_task(verifier())
    await asyncio.sleep(0.05)
    release_issuer.set()
    results = await asyncio.wait_for(
        asyncio.gather(issuer_task, verifier_task), timeout=10
    )

    assert results[0][0] == "issued"
    assert results[1][0] == "invalid_code"


async def test_concurrent_issue_code_cooldown_allows_only_one(
    db_session, test_database
):
    firm = Firm(name=f"Cooldown Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=_unique_email("cooldownrace"),
        password_hash=None,
        full_name="Cooldown User",
        role="owner",
    )
    db_session.add(user)
    await db_session.flush()
    first_code = await issue_code(
        db_session, user_id=user.id, email=user.email, purpose="verify_email"
    )
    assert first_code is not None
    await db_session.commit()

    async with test_database.sessionmaker() as session:
        await session.execute(
            update(VerificationCode)
            .where(VerificationCode.user_id == user.id)
            .values(created_at=datetime.now(timezone.utc) - timedelta(seconds=60))
        )
        await session.commit()

    barrier = asyncio.Barrier(2)

    async def attempt() -> tuple[str, str | None]:
        async with test_database.sessionmaker() as session:
            await barrier.wait()
            try:
                new_code = await issue_code(
                    session,
                    user_id=user.id,
                    email=user.email,
                    purpose="verify_email",
                    enforce_cooldown=True,
                )
            except AppError as exc:
                await session.rollback()
                assert exc.code == "rate_limited"
                return ("rate_limited", None)
            await session.commit()
            return ("issued", new_code)

    results = await asyncio.wait_for(
        asyncio.gather(attempt(), attempt()), timeout=10
    )

    assert sorted(kind for kind, _ in results) == ["issued", "rate_limited"]
    async with test_database.sessionmaker() as fresh:
        rows = list(
            await fresh.scalars(
                select(VerificationCode)
                .where(VerificationCode.user_id == user.id)
                .order_by(VerificationCode.created_at.asc())
            )
        )
        assert len(rows) == 2
        assert rows[0].consumed_at is not None
        assert rows[1].consumed_at is None


async def test_verify_code_lockout_holds_under_concurrent_wrong_guesses(
    db_session, test_database, monkeypatch
):
    firm = Firm(name=f"Lockout Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=_unique_email("lockout"),
        password_hash=None,
        full_name="Lockout User",
        role="owner",
    )
    db_session.add(user)
    await db_session.flush()
    code = await issue_code(
        db_session, user_id=user.id, email=user.email, purpose="verify_email"
    )
    assert code is not None
    await db_session.commit()
    wrong = "000000" if code != "000000" else "111111"

    original_verify = verification_service.verify_password
    calls = 0

    def counting_verify(plain: str, hashed: str) -> bool:
        nonlocal calls
        calls += 1
        return original_verify(plain, hashed)

    monkeypatch.setattr(verification_service, "verify_password", counting_verify)

    async def worker() -> str:
        async with test_database.sessionmaker() as session:
            try:
                await verify_code(
                    session,
                    user_id=user.id,
                    email=user.email,
                    purpose="verify_email",
                    code=wrong,
                )
            except AppError as exc:
                assert exc.code == "invalid_code"
                return "invalid"
            return "ok"

    results = await asyncio.gather(*(worker() for _ in range(12)))

    assert results == ["invalid"] * 12
    assert calls <= 5
    async with test_database.sessionmaker() as fresh:
        row = await fresh.scalar(select(VerificationCode))
        assert row is not None
        assert row.attempts == 5
        assert row.consumed_at is None
