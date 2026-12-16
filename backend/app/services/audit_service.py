"""Audit trail helper. Services call ``record_audit`` inside their own transaction."""

from typing import Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditLog
from app.models.enums import AuditActorType
from app.repositories.audit_repo import AuditRepository


async def record_audit(
    session: AsyncSession,
    *,
    firm_id: UUID,
    action: str,
    entity_type: str,
    entity_id: UUID | None = None,
    actor_user_id: UUID | None = None,
    actor_type: str = AuditActorType.USER.value,
    details: dict[str, Any] | None = None,
) -> AuditLog:
    """Insert an audit entry and flush (the caller commits)."""
    log = AuditLog(
        firm_id=firm_id,
        actor_user_id=actor_user_id,
        actor_type=str(actor_type),
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
    )
    return await AuditRepository(session).add(log)
