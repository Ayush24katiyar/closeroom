"""Audit-log listing (see docs/API_CONTRACT.md §3.9)."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.audit_repo import AuditRepository
from app.schemas.audit import AuditList, AuditLogOut


async def list_audit_logs(
    session: AsyncSession,
    *,
    firm_id: UUID,
    entity_type: str | None = None,
    entity_id: UUID | None = None,
    limit: int = 50,
    offset: int = 0,
) -> AuditList:
    rows, total = await AuditRepository(session).list(
        firm_id=firm_id,
        entity_type=entity_type,
        entity_id=entity_id,
        limit=limit,
        offset=offset,
    )
    return AuditList(
        items=[AuditLogOut.model_validate(row) for row in rows],
        total=total,
    )
