"""Document request and reminder endpoints (API contract §3.5)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthContext, get_current_auth
from app.db.session import get_db
from app.models.enums import RequestStatus
from app.schemas.reminder import ReminderOut
from app.schemas.request import (
    RequestChangesRequest,
    RequestCreate,
    RequestList,
    RequestOut,
    RequestUpdate,
    SendRequestResponse,
)
from app.services import request_service

router = APIRouter(prefix="/requests", tags=["requests"])


@router.get("", response_model=RequestList)
async def list_requests(
    client_id: UUID | None = Query(default=None),
    status_filter: RequestStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> RequestList:
    return await request_service.list_requests(
        session,
        firm_id=auth.firm.id,
        client_id=client_id,
        status=status_filter,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=RequestOut, status_code=status.HTTP_201_CREATED)
async def create_request(
    payload: RequestCreate,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> RequestOut:
    return await request_service.create_request(
        session,
        firm_id=auth.firm.id,
        user_id=auth.user.id,
        payload=payload,
    )


@router.get("/{request_id}", response_model=RequestOut)
async def get_request(
    request_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> RequestOut:
    return await request_service.get_request(
        session, firm_id=auth.firm.id, request_id=request_id
    )


@router.patch("/{request_id}", response_model=RequestOut)
async def update_request(
    request_id: UUID,
    payload: RequestUpdate,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> RequestOut:
    return await request_service.update_request(
        session,
        firm_id=auth.firm.id,
        user_id=auth.user.id,
        request_id=request_id,
        payload=payload,
    )


@router.delete("/{request_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_request(
    request_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> Response:
    await request_service.delete_request(
        session,
        firm_id=auth.firm.id,
        user_id=auth.user.id,
        request_id=request_id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{request_id}/send", response_model=SendRequestResponse)
async def send_request(
    request_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> SendRequestResponse:
    return await request_service.send_request(
        session,
        firm=auth.firm,
        user_id=auth.user.id,
        request_id=request_id,
    )


@router.post("/{request_id}/items/{item_id}/approve", response_model=RequestOut)
async def approve_item(
    request_id: UUID,
    item_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> RequestOut:
    return await request_service.approve_item(
        session,
        firm_id=auth.firm.id,
        user_id=auth.user.id,
        request_id=request_id,
        item_id=item_id,
    )


@router.post("/{request_id}/items/{item_id}/request-changes", response_model=RequestOut)
async def request_item_changes(
    request_id: UUID,
    item_id: UUID,
    payload: RequestChangesRequest | None = None,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> RequestOut:
    return await request_service.request_item_changes(
        session,
        firm_id=auth.firm.id,
        user_id=auth.user.id,
        request_id=request_id,
        item_id=item_id,
        payload=payload,
    )


@router.post(
    "/{request_id}/reminders",
    response_model=ReminderOut,
    status_code=status.HTTP_201_CREATED,
)
async def send_manual_reminder(
    request_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> ReminderOut:
    return await request_service.send_manual_reminder(
        session,
        firm=auth.firm,
        user_id=auth.user.id,
        request_id=request_id,
    )


@router.get("/{request_id}/reminders", response_model=list[ReminderOut])
async def list_request_reminders(
    request_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> list[ReminderOut]:
    return await request_service.list_request_reminders(
        session, firm_id=auth.firm.id, request_id=request_id
    )
