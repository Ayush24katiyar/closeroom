"""Audit-log endpoint (see docs/API_CONTRACT.md §3.9)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthContext, get_current_auth
from app.db.session import get_db
from app.schemas.audit import AuditList
from app.services.audit_log_service import list_audit_logs

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("", response_model=AuditList)
async def read_audit_logs(
    entity_type: str | None = Query(default=None),
    entity_id: UUID | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> AuditList:
    return await list_audit_logs(
        session,
        firm_id=auth.firm.id,
        entity_type=entity_type,
        entity_id=entity_id,
        limit=limit,
        offset=offset,
    )
