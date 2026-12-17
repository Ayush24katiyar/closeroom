"""CLI job: run every background processor in order.

Usage (from ``backend/``)::

    uv run python -m app.jobs.run_jobs

Processes due reminders, then delivers queued outbox emails.
"""

import asyncio
import json

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db import session as db_session
from app.jobs import process_emails, process_reminders
from app.services.email_service import EmailSender


async def run(
    session_factory: async_sessionmaker[AsyncSession] | None = None,
    *,
    sender: EmailSender | None = None,
) -> dict[str, dict[str, int]]:
    reminders = await process_reminders.run(session_factory=session_factory)
    emails = await process_emails.run(session_factory=session_factory, sender=sender)
    return {"reminders": reminders, "emails": emails}


async def main() -> None:
    try:
        result = await run()
    finally:
        await db_session.engine.dispose()
    print(json.dumps(result))


if __name__ == "__main__":
    asyncio.run(main())
