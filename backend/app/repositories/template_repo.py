"""Data access for checklist templates and their items."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.template import ChecklistTemplate, TemplateItem


class TemplateRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, template: ChecklistTemplate) -> ChecklistTemplate:
        self.session.add(template)
        await self.session.flush()
        return template

    async def get(self, template_id: UUID, firm_id: UUID) -> ChecklistTemplate | None:
        stmt = (
            select(ChecklistTemplate)
            .where(ChecklistTemplate.id == template_id, ChecklistTemplate.firm_id == firm_id)
            .options(selectinload(ChecklistTemplate.items))
            .execution_options(populate_existing=True)
        )
        return await self.session.scalar(stmt)

    async def list(
        self,
        firm_id: UUID,
        *,
        include_archived: bool = False,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[ChecklistTemplate], int]:
        """Return (page, total) for a firm, ordered by lower(name), created_at."""
        conditions = [ChecklistTemplate.firm_id == firm_id]
        if not include_archived:
            conditions.append(ChecklistTemplate.is_archived.is_(False))

        total = await self.session.scalar(
            select(func.count()).select_from(ChecklistTemplate).where(*conditions)
        )
        rows = await self.session.scalars(
            select(ChecklistTemplate)
            .where(*conditions)
            .options(selectinload(ChecklistTemplate.items))
            .order_by(
                func.lower(ChecklistTemplate.name).asc(),
                ChecklistTemplate.created_at.asc(),
            )
            .limit(limit)
            .offset(offset)
        )
        return list(rows), int(total or 0)

    async def replace_items(self, template_id: UUID, items: list[TemplateItem]) -> None:
        existing = list(
            await self.session.scalars(
                select(TemplateItem).where(TemplateItem.template_id == template_id)
            )
        )
        for old in existing:
            await self.session.delete(old)
        await self.session.flush()

        for item in items:
            item.template_id = template_id
        if items:
            self.session.add_all(items)
        await self.session.flush()

    async def delete(self, template: ChecklistTemplate) -> None:
        await self.session.delete(template)
        await self.session.flush()
