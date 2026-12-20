"""CLI job: deliver queued outbox emails.

Usage (from ``backend/``)::

    uv run python -m app.jobs.process_emails

Sends pending email_outbox rows through the configured transport and commits.
"""

import asyncio
import json
import logging

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db import session as db_session
from app.services.email_service import EmailSender, process_pending_emails

logger = logging.getLogger(__name__)


async def run(
    session_factory: async_sessionmaker[AsyncSession] | None = None,
    *,
    sender: EmailSender | None = None,
) -> dict[str, int]:
    """Drain pending outbox emails in one transaction and return ``{"sent", "failed"}``."""
    factory = session_factory or db_session.async_session_maker
    async with factory() as session:
        result = await process_pending_emails(session, sender=sender)
        await session.commit()
    return result


async def dispatch_pending(
    session_factory: async_sessionmaker[AsyncSession] | None = None,
) -> None:
    """Background-task entrypoint: drain outbox without raising into the caller."""
    try:
        await run(session_factory)
    except Exception:
        logger.exception("Failed to dispatch pending emails")


async def main() -> None:
    try:
        result = await run()
    finally:
        await db_session.engine.dispose()
    print(json.dumps(result))


if __name__ == "__main__":
    asyncio.run(main())
