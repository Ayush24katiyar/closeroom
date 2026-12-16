"""Business logic for clients (create, list, get, update, delete)."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ConflictError, NotFoundError
from app.models.client import Client
from app.models.enums import ClientStatus
from app.repositories.client_repo import ClientRepository
from app.schemas.client import ClientCreate, ClientList, ClientOut, ClientUpdate
from app.services.audit_service import record_audit


async def create_client(
    session: AsyncSession,
    *,
    firm_id: UUID,
    actor_user_id: UUID,
    data: ClientCreate,
) -> ClientOut:
    repo = ClientRepository(session)
    client = Client(
        firm_id=firm_id,
        name=data.name,
        contact_name=data.contact_name,
        contact_email=data.contact_email,
        notes=data.notes,
        status=ClientStatus.ACTIVE.value,
    )
    await repo.add(client)
    await session.refresh(client)
    await record_audit(
        session,
        firm_id=firm_id,
        action="client.created",
        entity_type="client",
        entity_id=client.id,
        actor_user_id=actor_user_id,
    )
    return ClientOut.model_validate(client)


async def list_clients(
    session: AsyncSession,
    *,
    firm_id: UUID,
    status: str | ClientStatus | None = None,
    search: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> ClientList:
    status_value: str | None = None
    if status is not None:
        status_value = str(status.value) if isinstance(status, ClientStatus) else str(status)
    rows, total = await ClientRepository(session).list(
        firm_id,
        status=status_value,
        search=search,
        limit=limit,
        offset=offset,
    )
    return ClientList(
        items=[ClientOut.model_validate(row) for row in rows],
        total=total,
    )


async def get_client(
    session: AsyncSession,
    *,
    firm_id: UUID,
    client_id: UUID,
) -> ClientOut:
    client = await ClientRepository(session).get(client_id, firm_id)
    if client is None:
        raise NotFoundError("Client not found.")
    return ClientOut.model_validate(client)


async def update_client(
    session: AsyncSession,
    *,
    firm_id: UUID,
    actor_user_id: UUID,
    client_id: UUID,
    data: ClientUpdate,
) -> ClientOut:
    repo = ClientRepository(session)
    client = await repo.get(client_id, firm_id)
    if client is None:
        raise NotFoundError("Client not found.")

    fields_set = data.model_fields_set
    other_changed = False

    # name is non-nullable; an explicit null is ignored per the contract.
    if "name" in fields_set and data.name is not None:
        if client.name != data.name:
            client.name = data.name
            other_changed = True

    # Nullable fields clear when explicitly set to null.
    if "contact_name" in fields_set and client.contact_name != data.contact_name:
        client.contact_name = data.contact_name
        other_changed = True
    if "contact_email" in fields_set and client.contact_email != data.contact_email:
        client.contact_email = data.contact_email
        other_changed = True
    if "notes" in fields_set and client.notes != data.notes:
        client.notes = data.notes
        other_changed = True

    new_status: str | None = None
    if "status" in fields_set and data.status is not None:
        try:
            resolved_status = ClientStatus(data.status).value
        except ValueError:
            raise AppError(
                "Invalid client status.", status_code=422, code="validation_error"
            ) from None
        if resolved_status != client.status:
            client.status = resolved_status
            new_status = resolved_status

    if other_changed or new_status is not None:
        await session.flush()
        await session.refresh(client)

    if other_changed:
        await record_audit(
            session,
            firm_id=firm_id,
            action="client.updated",
            entity_type="client",
            entity_id=client.id,
            actor_user_id=actor_user_id,
        )
    if new_status is not None:
        action = (
            "client.archived"
            if new_status == ClientStatus.ARCHIVED.value
            else "client.restored"
        )
        await record_audit(
            session,
            firm_id=firm_id,
            action=action,
            entity_type="client",
            entity_id=client.id,
            actor_user_id=actor_user_id,
        )

    return ClientOut.model_validate(client)


async def delete_client(
    session: AsyncSession,
    *,
    firm_id: UUID,
    actor_user_id: UUID,
    client_id: UUID,
) -> None:
    repo = ClientRepository(session)
    client = await repo.get(client_id, firm_id)
    if client is None:
        raise NotFoundError("Client not found.")

    if await repo.count_requests(client_id, firm_id) > 0:
        raise ConflictError(
            "Client has document requests. Archive the client instead."
        )

    name = client.name
    await record_audit(
        session,
        firm_id=firm_id,
        action="client.deleted",
        entity_type="client",
        entity_id=client_id,
        actor_user_id=actor_user_id,
        details={"name": name},
    )
    await repo.delete(client)
