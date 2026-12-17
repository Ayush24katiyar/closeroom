"""Server-side email-verification gate for business APIs."""

import re
import uuid

from sqlalchemy import func, select

from app.core.security import create_access_token
from app.models.client import Client
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.user import User
from app.models.verification import VerificationCode


def _register_payload(**overrides) -> dict:
    payload = {
        "firm_name": f"Firm {uuid.uuid4().hex[:8]}",
        "full_name": "Dana Whitfield",
        "email": f"owner-{uuid.uuid4().hex[:10]}@example.com",
        "password": "correct-horse-battery",
    }
    payload.update(overrides)
    return payload


async def _register(api_client, **overrides):
    payload = _register_payload(**overrides)
    response = await api_client.post("/auth/register", json=payload)
    assert response.status_code == 201, response.text
    return payload, response


async def _latest_verify_code(test_database, to_email: str) -> str:
    async with test_database.sessionmaker() as session:
        row = await session.scalar(
            select(EmailOutbox)
            .where(EmailOutbox.kind == "verify_email", EmailOutbox.to_email == to_email)
            .order_by(EmailOutbox.created_at.desc())
            .limit(1)
        )
        assert row is not None, "no verify_email outbox row"
        match = re.search(r"\b(\d{6})\b", row.body)
        assert match is not None, row.body
        return match.group(1)


async def _counts(test_database) -> tuple[int, int]:
    async with test_database.sessionmaker() as session:
        codes = await session.scalar(select(func.count()).select_from(VerificationCode))
        outbox = await session.scalar(select(func.count()).select_from(EmailOutbox))
        return int(codes or 0), int(outbox or 0)


async def _verify(api_client, test_database, email: str) -> None:
    code = await _latest_verify_code(test_database, email)
    response = await api_client.post(
        "/auth/email/verify/confirm", json={"code": code}
    )
    assert response.status_code == 200, response.text
    assert response.json()["user"]["email_verified"] is True


async def test_unverified_session_is_blocked_from_all_business_routes(
    api_client, db_session, test_database
):
    payload, _ = await _register(api_client)

    me = await api_client.get("/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["email_verified"] is False
    user_id = me.json()["user"]["id"]
    firm_id = me.json()["firm"]["id"]

    blocked = [
        await api_client.get("/clients"),
        await api_client.get("/templates"),
        await api_client.get("/requests"),
        await api_client.get("/dashboard/summary"),
        await api_client.get("/audit"),
        await api_client.post("/clients", json={"name": "Blocked Client"}),
    ]
    for response in blocked:
        assert response.status_code == 403, response.text
        assert response.json() == {
            "detail": "Verify your email address to continue.",
            "code": "email_not_verified",
        }

    assert await db_session.scalar(select(func.count()).select_from(Client)) == 0

    token = create_access_token(uuid.UUID(user_id), uuid.UUID(firm_id))
    api_client.cookies.clear()
    bearer = await api_client.get(
        "/clients", headers={"Authorization": f"Bearer {token}"}
    )
    assert bearer.status_code == 403
    assert bearer.json()["code"] == "email_not_verified"

    anonymous = await api_client.get("/clients")
    assert anonymous.status_code == 401
    assert anonymous.json()["code"] == "unauthorized"


async def test_confirming_email_unlocks_business_routes(
    api_client, test_database
):
    payload, _ = await _register(api_client)

    await _verify(api_client, test_database, payload["email"])

    response = await api_client.get("/clients")
    assert response.status_code == 200


async def test_login_works_before_and_after_verification(
    api_client, test_database
):
    payload, _ = await _register(api_client)
    api_client.cookies.clear()

    unverified_login = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": payload["password"]},
    )
    assert unverified_login.status_code == 200
    assert unverified_login.json()["user"]["email_verified"] is False

    await _verify(api_client, test_database, payload["email"])
    api_client.cookies.clear()

    verified_login = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": payload["password"]},
    )
    assert verified_login.status_code == 200
    assert verified_login.json()["user"]["email_verified"] is True


async def test_verified_login_sends_no_verification_code_or_email(
    api_client, test_database
):
    payload, _ = await _register(api_client)
    await _verify(api_client, test_database, payload["email"])
    api_client.cookies.clear()

    before = await _counts(test_database)
    response = await api_client.post(
        "/auth/login",
        json={"email": payload["email"], "password": payload["password"]},
    )
    assert response.status_code == 200
    assert response.json()["user"]["email_verified"] is True

    after = await _counts(test_database)
    assert after == before


async def test_unverified_user_bearer_token_gets_403(api_client, db_session):
    firm = Firm(name=f"Gate Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=f"gate-{uuid.uuid4().hex[:8]}@example.com",
        password_hash="test-hash",
        full_name="Gate User",
    )
    db_session.add(user)
    await db_session.commit()
    token = create_access_token(user.id, firm.id)

    response = await api_client.get(
        "/clients", headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 403
    assert response.json() == {
        "detail": "Verify your email address to continue.",
        "code": "email_not_verified",
    }
