"""Data access for reminders."""

from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.enums import ReminderStatus
from app.models.reminder import Reminder
from app.models.request import DocumentRequest


class ReminderRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, reminder: Reminder) -> Reminder:
        self.session.add(reminder)
        await self.session.flush()
        return reminder

    async def add_many(self, reminders: Sequence[Reminder]) -> list[Reminder]:
        items = list(reminders)
        self.session.add_all(items)
        await self.session.flush()
        return items

    async def list_due(self, now: datetime) -> list[Reminder]:
        """Scheduled reminders whose time has come, with request -> client/firm/items loaded."""
        stmt = (
            select(Reminder)
            .where(
                Reminder.status == ReminderStatus.SCHEDULED.value,
                Reminder.scheduled_for <= now,
            )
            .order_by(Reminder.scheduled_for.asc(), Reminder.id.asc())
            .options(
                selectinload(Reminder.request).selectinload(DocumentRequest.client),
                selectinload(Reminder.request).selectinload(DocumentRequest.firm),
                selectinload(Reminder.request).selectinload(DocumentRequest.items),
            )
        )
        return list(await self.session.scalars(stmt))

    async def cancel_scheduled_for_request(self, request_id: UUID) -> int:
        """Cancel all still-scheduled reminders for a request. Returns how many changed."""
        result = await self.session.execute(
            update(Reminder)
            .where(
                Reminder.request_id == request_id,
                Reminder.status == ReminderStatus.SCHEDULED.value,
            )
            .values(status=ReminderStatus.CANCELLED.value)
        )
        return int(result.rowcount or 0)

    async def list_for_request(self, request_id: UUID) -> list[Reminder]:
        return list(
            await self.session.scalars(
                select(Reminder)
                .where(Reminder.request_id == request_id)
                .order_by(Reminder.scheduled_for.asc(), Reminder.created_at.asc())
            )
        )
