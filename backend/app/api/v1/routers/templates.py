"""Checklist template endpoints (firm-scoped)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthContext, get_current_auth
from app.db.session import get_db
from app.schemas.template import TemplateCreate, TemplateList, TemplateOut, TemplateUpdate
from app.services import template_service

router = APIRouter(prefix="/templates", tags=["templates"])


@router.get("", response_model=TemplateList)
async def list_templates(
    include_archived: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> TemplateList:
    return await template_service.list_templates(
        session,
        firm_id=auth.firm.id,
        include_archived=include_archived,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=TemplateOut, status_code=status.HTTP_201_CREATED)
async def create_template(
    payload: TemplateCreate,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> TemplateOut:
    return await template_service.create_template(
        session,
        firm_id=auth.firm.id,
        actor_user_id=auth.user.id,
        data=payload,
    )


@router.get("/{template_id}", response_model=TemplateOut)
async def get_template(
    template_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> TemplateOut:
    return await template_service.get_template(
        session, firm_id=auth.firm.id, template_id=template_id
    )


@router.patch("/{template_id}", response_model=TemplateOut)
async def update_template(
    template_id: UUID,
    payload: TemplateUpdate,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> TemplateOut:
    return await template_service.update_template(
        session,
        firm_id=auth.firm.id,
        actor_user_id=auth.user.id,
        template_id=template_id,
        data=payload,
    )


@router.post("/{template_id}/archive", response_model=TemplateOut)
async def archive_template(
    template_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> TemplateOut:
    return await template_service.archive_template(
        session,
        firm_id=auth.firm.id,
        actor_user_id=auth.user.id,
        template_id=template_id,
    )


@router.post("/{template_id}/restore", response_model=TemplateOut)
async def restore_template(
    template_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> TemplateOut:
    return await template_service.restore_template(
        session,
        firm_id=auth.firm.id,
        actor_user_id=auth.user.id,
        template_id=template_id,
    )


@router.delete("/{template_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_template(
    template_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> Response:
    await template_service.delete_template(
        session,
        firm_id=auth.firm.id,
        actor_user_id=auth.user.id,
        template_id=template_id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
