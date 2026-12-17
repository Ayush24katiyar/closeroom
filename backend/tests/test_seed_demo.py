"""Demo-account seed script: idempotent, pre-verified, no OTP rows."""

import uuid

import pytest
from sqlalchemy import func, select

from app.core.config import settings
from app.core.security import verify_password
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.verification import VerificationCode
from app.models.user import User
from app.seed_demo import (
    DEMO_ACCOUNTS,
    _require_dev_environment,
    seed_demo_accounts,
)


async def test_seed_demo_accounts_is_idempotent_and_pre_verified(
    api_client, db_session, test_database
):
    first = await seed_demo_accounts(db_session)
    second = await seed_demo_accounts(db_session)
    await db_session.commit()

    emails = {account[0] for account in DEMO_ACCOUNTS}
    assert set(first) == emails
    assert set(second) == emails

    users = list(await db_session.scalars(select(User).where(User.email.in_(emails))))
    assert len(users) == 3
    assert all(user.email_verified_at is not None for user in users)
    assert all(
        user.password_hash is not None
        and verify_password("DemoPass!2026", user.password_hash)
        for user in users
    )

    firm_ids = {user.firm_id for user in users}
    firm_count = await db_session.scalar(
        select(func.count()).select_from(Firm).where(Firm.id.in_(firm_ids))
    )
    assert firm_count == 3
    for model in (VerificationCode, EmailOutbox):
        count = await db_session.scalar(select(func.count()).select_from(model))
        assert count == 0

    login = await api_client.post(
        "/auth/login",
        json={"email": "demo@closeroom.test", "password": "DemoPass!2026"},
    )
    assert login.status_code == 200, login.text
    assert login.json()["user"]["email_verified"] is True

    summary = await api_client.get("/dashboard/summary")
    assert summary.status_code == 200

    async with test_database.sessionmaker() as fresh:
        codes = await fresh.scalar(select(func.count()).select_from(VerificationCode))
        assert codes == 0


async def test_seed_demo_leaves_existing_unverified_account_untouched(db_session):
    email = DEMO_ACCOUNTS[0][0]
    firm = Firm(name=f"Existing Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    existing = User(
        firm_id=firm.id,
        email=email,
        password_hash=None,
        full_name="Existing Unverified",
        role="owner",
    )
    db_session.add(existing)
    await db_session.commit()

    emails = await seed_demo_accounts(db_session)
    await db_session.commit()
    assert set(emails) == {account[0] for account in DEMO_ACCOUNTS}

    stored = await db_session.get(User, existing.id)
    assert stored is not None
    assert stored.email_verified_at is None
    assert stored.full_name == "Existing Unverified"
    assert stored.password_hash is None


async def test_seed_demo_accounts_refuses_production(db_session, monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    with pytest.raises(SystemExit) as exc_info:
        await seed_demo_accounts(db_session)
    assert exc_info.value.code == 1


def test_require_dev_environment_blocks_production(monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    with pytest.raises(SystemExit) as exc_info:
        _require_dev_environment()
    assert exc_info.value.code == 1


def test_require_dev_environment_allows_development(monkeypatch):
    monkeypatch.setattr(settings, "environment", "development")
    _require_dev_environment()
