"""Data access for the email outbox."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.email import EmailOutbox

MAX_EMAIL_ATTEMPTS = 5


class EmailOutboxRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_pending(self, *, limit: int = 50) -> list[EmailOutbox]:
        """Unsent emails that have attempts remaining, oldest first."""
        stmt = (
            select(EmailOutbox)
            .where(
                EmailOutbox.sent_at.is_(None),
                EmailOutbox.attempts < MAX_EMAIL_ATTEMPTS,
            )
            .order_by(EmailOutbox.created_at.asc(), EmailOutbox.id.asc())
            .limit(limit)
            .with_for_update(skip_locked=True)
        )
        return list(await self.session.scalars(stmt))
