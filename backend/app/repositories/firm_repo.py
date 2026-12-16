"""Data access for firms. All SQLAlchemy queries live in repositories."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.firm import Firm


class FirmRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, firm: Firm) -> Firm:
        self.session.add(firm)
        await self.session.flush()
        return firm

    async def get_by_id(self, firm_id: UUID) -> Firm | None:
        return await self.session.get(Firm, firm_id)
