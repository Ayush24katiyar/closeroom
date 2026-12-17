"""Seed three pre-verified demo accounts for local/demo use.

Usage (from ``backend/``)::

    uv run python -m app.seed_demo

Idempotent: existing accounts are kept untouched (never auto-verified).
"""

import asyncio
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import hash_password
from app.db import session as db_session
from app.models.enums import UserRole
from app.models.firm import Firm
from app.models.user import User


def _require_dev_environment() -> None:
    environment = settings.environment.strip().lower()
    if environment not in {"development", "test", "testing"}:
        print(
            f"Refusing to seed demo accounts in environment "
            f"'{settings.environment}'. Set ENVIRONMENT=development or test."
        )
        raise SystemExit(1)

DEMO_ACCOUNTS: list[tuple[str, str, str, str]] = [
    ("demo@closeroom.test", "DemoPass!2026", "Demo Books Studio", "Demo Owner"),
    ("demo2@closeroom.test", "DemoPass!2026", "Northside Ledger Demo", "Demo Partner"),
    ("demo3@closeroom.test", "DemoPass!2026", "Cedar Tax Demo", "Demo Reviewer"),
]


async def seed_demo_accounts(session: AsyncSession) -> list[str]:
    """Create the demo firms/users if missing; never modify existing accounts."""
    _require_dev_environment()
    emails: list[str] = []
    for email, password, firm_name, full_name in DEMO_ACCOUNTS:
        existing = await session.scalar(select(User).where(User.email == email))
        if existing is not None:
            emails.append(existing.email)
            continue

        firm = Firm(name=firm_name)
        session.add(firm)
        await session.flush()
        user = User(
            firm_id=firm.id,
            email=email,
            password_hash=hash_password(password),
            full_name=full_name,
            role=UserRole.OWNER.value,
            email_verified_at=datetime.now(timezone.utc),
        )
        session.add(user)
        await session.flush()
        emails.append(user.email)
    return emails


async def main() -> None:
    _require_dev_environment()
    try:
        async with db_session.async_session_maker() as session:
            await seed_demo_accounts(session)
            await session.commit()
    finally:
        await db_session.engine.dispose()

    print("Demo accounts ready (pre-verified, local/demo use only):")
    for email, password, firm_name, full_name in DEMO_ACCOUNTS:
        print(f"  {email} / {password}  firm={firm_name!r} name={full_name!r}")


if __name__ == "__main__":
    asyncio.run(main())
