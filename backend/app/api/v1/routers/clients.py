"""Client endpoints: list, create, get, update, delete (firm-scoped)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthContext, get_current_auth
from app.db.session import get_db
from app.models.enums import ClientStatus
from app.schemas.client import ClientCreate, ClientList, ClientOut, ClientUpdate
from app.services import client_service

router = APIRouter(prefix="/clients", tags=["clients"])


@router.get("", response_model=ClientList)
async def list_clients(
    status_filter: ClientStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> ClientList:
    return await client_service.list_clients(
        session,
        firm_id=auth.firm.id,
        status=status_filter,
        search=search,
        limit=limit,
        offset=offset,
    )


@router.post("", response_model=ClientOut, status_code=status.HTTP_201_CREATED)
async def create_client(
    payload: ClientCreate,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> ClientOut:
    return await client_service.create_client(
        session,
        firm_id=auth.firm.id,
        actor_user_id=auth.user.id,
        data=payload,
    )


@router.get("/{client_id}", response_model=ClientOut)
async def get_client(
    client_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> ClientOut:
    return await client_service.get_client(
        session, firm_id=auth.firm.id, client_id=client_id
    )


@router.patch("/{client_id}", response_model=ClientOut)
async def update_client(
    client_id: UUID,
    payload: ClientUpdate,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> ClientOut:
    return await client_service.update_client(
        session,
        firm_id=auth.firm.id,
        actor_user_id=auth.user.id,
        client_id=client_id,
        data=payload,
    )


@router.delete("/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_client(
    client_id: UUID,
    session: AsyncSession = Depends(get_db),
    auth: AuthContext = Depends(get_current_auth),
) -> Response:
    await client_service.delete_client(
        session,
        firm_id=auth.firm.id,
        actor_user_id=auth.user.id,
        client_id=client_id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
