"""CLI job: process due reminders.

Usage (from ``backend/``)::

    uv run python -m app.jobs.process_reminders

Processes every scheduled reminder whose time has come, queues email and commits.
"""

import asyncio
import json
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db import session as db_session
from app.services.reminder_service import process_due_reminders


async def run(
    session_factory: async_sessionmaker[AsyncSession] | None = None,
    *,
    now: datetime | None = None,
) -> dict[str, int]:
    """Process due reminders in one transaction and return ``{"sent", "cancelled"}``."""
    factory = session_factory or db_session.async_session_maker
    async with factory() as session:
        result = await process_due_reminders(session, now=now)
        await session.commit()
    return result


async def main() -> None:
    try:
        result = await run()
    finally:
        await db_session.engine.dispose()
    print(json.dumps(result))


if __name__ == "__main__":
    asyncio.run(main())
