"""Data access for document requests and request items."""

from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.client import Client
from app.models.request import DocumentRequest, RequestItem
from app.models.template import ChecklistTemplate


def _eager_load_request():
    """Everything ``serialize_request`` touches, so ``lazy="raise"`` never fires."""
    return (
        selectinload(DocumentRequest.client),
        selectinload(DocumentRequest.items).selectinload(RequestItem.uploads),
    )


class RequestRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, request: DocumentRequest) -> DocumentRequest:
        self.session.add(request)
        await self.session.flush()
        return request

    async def add_items(self, items: Sequence[RequestItem]) -> list[RequestItem]:
        rows = list(items)
        self.session.add_all(rows)
        await self.session.flush()
        return rows

    async def get_for_firm(
        self,
        firm_id: UUID,
        request_id: UUID,
        *,
        refresh: bool = False,
    ) -> DocumentRequest | None:
        """Fetch one request in a firm with client, items and uploads loaded.

        ``refresh=True`` re-populates already-mapped objects from the database so
        server-side timestamps (``updated_at``) and flushed changes are visible.
        """
        stmt = (
            select(DocumentRequest)
            .where(
                DocumentRequest.id == request_id,
                DocumentRequest.firm_id == firm_id,
            )
            .options(*_eager_load_request())
        )
        if refresh:
            stmt = stmt.execution_options(populate_existing=True)
        return await self.session.scalar(stmt)

    async def exists_for_firm(self, firm_id: UUID, request_id: UUID) -> bool:
        found = await self.session.scalar(
            select(DocumentRequest.id).where(
                DocumentRequest.id == request_id,
                DocumentRequest.firm_id == firm_id,
            )
        )
        return found is not None

    async def list_for_firm(
        self,
        *,
        firm_id: UUID,
        client_id: UUID | None = None,
        status: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[DocumentRequest], int]:
        """Return ``(page, total)`` newest first (``created_at`` desc, ``id`` desc)."""
        conditions = [DocumentRequest.firm_id == firm_id]
        if client_id is not None:
            conditions.append(DocumentRequest.client_id == client_id)
        if status is not None:
            conditions.append(DocumentRequest.status == status)

        total = await self.session.scalar(
            select(func.count()).select_from(DocumentRequest).where(*conditions)
        )
        rows = await self.session.scalars(
            select(DocumentRequest)
            .where(*conditions)
            .options(*_eager_load_request())
            .order_by(DocumentRequest.created_at.desc(), DocumentRequest.id.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(rows), int(total or 0)

    async def get_item(self, request_id: UUID, item_id: UUID) -> RequestItem | None:
        """Fetch an item only when it belongs to ``request_id``."""
        return await self.session.scalar(
            select(RequestItem).where(
                RequestItem.id == item_id,
                RequestItem.request_id == request_id,
            )
        )

    async def get_client(self, firm_id: UUID, client_id: UUID) -> Client | None:
        return await self.session.scalar(
            select(Client).where(Client.id == client_id, Client.firm_id == firm_id)
        )

    async def get_template_with_items(
        self, firm_id: UUID, template_id: UUID
    ) -> ChecklistTemplate | None:
        return await self.session.scalar(
            select(ChecklistTemplate)
            .where(
                ChecklistTemplate.id == template_id,
                ChecklistTemplate.firm_id == firm_id,
            )
            .options(selectinload(ChecklistTemplate.items))
        )

    async def delete(self, request: DocumentRequest) -> None:
        await self.session.delete(request)
        await self.session.flush()
