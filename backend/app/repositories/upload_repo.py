"""Data access for uploads and the public-upload request view."""

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload, selectinload

from app.models.request import DocumentRequest, RequestItem
from app.models.upload import Upload


class UploadRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, upload: Upload) -> Upload:
        self.session.add(upload)
        await self.session.flush()
        return upload

    async def delete(self, upload: Upload) -> None:
        await self.session.delete(upload)
        await self.session.flush()

    async def get_for_firm(self, upload_id: UUID, firm_id: UUID) -> Upload | None:
        return await self.session.scalar(
            select(Upload).where(Upload.id == upload_id, Upload.firm_id == firm_id)
        )

    async def get_with_parents(self, upload_id: UUID, firm_id: UUID) -> Upload | None:
        """Upload scoped to a firm with its parent item and request loaded."""
        return await self.session.scalar(
            select(Upload)
            .where(Upload.id == upload_id, Upload.firm_id == firm_id)
            .options(joinedload(Upload.request_item).joinedload(RequestItem.request))
        )

    async def count_for_item(self, item_id: UUID) -> int:
        count = await self.session.scalar(
            select(func.count()).select_from(Upload).where(Upload.request_item_id == item_id)
        )
        return int(count or 0)

    async def get_request_with_public_data(self, request_id: UUID) -> DocumentRequest | None:
        """Request with client, firm, items (by position) and item uploads (by created-at)."""
        return await self.session.scalar(
            select(DocumentRequest)
            .where(DocumentRequest.id == request_id)
            .options(
                joinedload(DocumentRequest.client),
                joinedload(DocumentRequest.firm),
                selectinload(DocumentRequest.items).selectinload(RequestItem.uploads),
            )
        )
