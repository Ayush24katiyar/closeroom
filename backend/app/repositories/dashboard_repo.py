"""Data access for the dashboard summary (firm-scoped aggregate queries)."""

from datetime import date
from uuid import UUID

from sqlalchemy import exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.client import Client
from app.models.enums import (
    OPEN_REQUEST_STATUSES,
    ClientStatus,
    RequestItemStatus,
)
from app.models.request import DocumentRequest, RequestItem

_BLOCKER_LIMIT = 50


class DashboardRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def count_active_clients(self, *, firm_id: UUID) -> int:
        total = await self.session.scalar(
            select(func.count())
            .select_from(Client)
            .where(
                Client.firm_id == firm_id,
                Client.status == ClientStatus.ACTIVE.value,
            )
        )
        return int(total or 0)

    async def open_request_counts(
        self, *, firm_id: UUID, today: date
    ) -> tuple[int, int]:
        """Return ``(open_requests, overdue_requests)`` for a firm."""
        row = (
            await self.session.execute(
                select(
                    func.count(),
                    func.count().filter(DocumentRequest.due_date < today),
                ).where(
                    DocumentRequest.firm_id == firm_id,
                    DocumentRequest.status.in_(OPEN_REQUEST_STATUSES),
                )
            )
        ).one()
        return int(row[0] or 0), int(row[1] or 0)

    async def open_item_status_counts(self, *, firm_id: UUID) -> dict[str, int]:
        """Item counts grouped by status, restricted to open requests of a firm."""
        rows = await self.session.execute(
            select(RequestItem.status, func.count())
            .join(DocumentRequest, DocumentRequest.id == RequestItem.request_id)
            .where(
                DocumentRequest.firm_id == firm_id,
                DocumentRequest.status.in_(OPEN_REQUEST_STATUSES),
            )
            .group_by(RequestItem.status)
        )
        return {status: int(count) for status, count in rows.all()}

    async def list_blockers(
        self, *, firm_id: UUID, limit: int = _BLOCKER_LIMIT
    ) -> list[DocumentRequest]:
        """Open requests with at least one item not yet approved, ordered for follow-up."""
        has_unapproved_item = exists(
            select(RequestItem.id).where(
                RequestItem.request_id == DocumentRequest.id,
                RequestItem.status != RequestItemStatus.APPROVED.value,
            )
        )
        rows = await self.session.scalars(
            select(DocumentRequest)
            .where(
                DocumentRequest.firm_id == firm_id,
                DocumentRequest.status.in_(OPEN_REQUEST_STATUSES),
                has_unapproved_item,
            )
            .order_by(
                DocumentRequest.due_date.asc().nulls_last(),
                DocumentRequest.created_at.asc(),
                DocumentRequest.id.asc(),
            )
            .limit(limit)
            .options(
                selectinload(DocumentRequest.client),
                selectinload(DocumentRequest.items),
            )
        )
        return list(rows)
