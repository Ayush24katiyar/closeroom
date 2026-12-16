"""Data access for clients. All SQLAlchemy queries live in repositories."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.client import Client
from app.models.request import DocumentRequest


def _like_pattern(term: str) -> str:
    """Build a case-insensitive substring pattern, treating % and _ literally."""
    escaped = (
        term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    )
    return f"%{escaped}%"


class ClientRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, client: Client) -> Client:
        self.session.add(client)
        await self.session.flush()
        return client

    async def get(self, client_id: UUID, firm_id: UUID) -> Client | None:
        return await self.session.scalar(
            select(Client).where(Client.id == client_id, Client.firm_id == firm_id)
        )

    async def list(
        self,
        firm_id: UUID,
        *,
        status: str | None = None,
        search: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[Client], int]:
        """Return (page, total) for a firm, ordered by lower(name), created_at."""
        conditions = [Client.firm_id == firm_id]
        if status is not None:
            conditions.append(Client.status == status)
        if search:
            pattern = _like_pattern(search)
            conditions.append(
                or_(
                    Client.name.ilike(pattern, escape="\\"),
                    Client.contact_name.ilike(pattern, escape="\\"),
                    Client.contact_email.ilike(pattern, escape="\\"),
                )
            )

        total = await self.session.scalar(
            select(func.count()).select_from(Client).where(*conditions)
        )
        rows = await self.session.scalars(
            select(Client)
            .where(*conditions)
            .order_by(func.lower(Client.name).asc(), Client.created_at.asc())
            .limit(limit)
            .offset(offset)
        )
        return list(rows), int(total or 0)

    async def count_requests(self, client_id: UUID, firm_id: UUID) -> int:
        total = await self.session.scalar(
            select(func.count())
            .select_from(DocumentRequest)
            .where(
                DocumentRequest.client_id == client_id,
                DocumentRequest.firm_id == firm_id,
            )
        )
        return int(total or 0)

    async def delete(self, client: Client) -> None:
        await self.session.delete(client)
        await self.session.flush()
