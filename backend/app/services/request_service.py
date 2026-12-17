"""Business rules for document requests, item review, sends and reminders."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, ConflictError, NotFoundError
from app.models.enums import (
    CLOSED_REQUEST_STATUSES,
    OUTSTANDING_ITEM_STATUSES,
    OPEN_REQUEST_STATUSES,
    AuditActorType,
    RequestItemStatus,
    RequestStatus,
)
from app.models.firm import Firm
from app.models.request import DocumentRequest, RequestItem
from app.repositories.reminder_repo import ReminderRepository
from app.repositories.request_repo import RequestRepository
from app.repositories.upload_token_repo import UploadTokenRepository
from app.schemas.reminder import ReminderOut
from app.schemas.request import (
    RequestChangesRequest,
    RequestCreate,
    RequestList,
    RequestOut,
    RequestUpdate,
    SendRequestResponse,
)
from app.services.audit_service import record_audit
from app.services.email_service import send_magic_link_email
from app.services.reminder_service import (
    cancel_request_reminders,
    schedule_request_reminders,
    send_reminder_now,
)
from app.services.request_serializer import serialize_request
from app.services.storage_service import delete_stored_file
from app.services.upload_token_service import issue_upload_token


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _validation_error(message: str) -> AppError:
    return AppError(message, status_code=422, code="validation_error")


async def _request_or_404(
    repo: RequestRepository, firm_id: UUID, request_id: UUID
) -> DocumentRequest:
    request = await repo.get_for_firm(firm_id, request_id)
    if request is None:
        raise NotFoundError("Request not found.")
    return request


async def list_requests(
    session: AsyncSession,
    *,
    firm_id: UUID,
    client_id: UUID | None = None,
    status: RequestStatus | str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> RequestList:
    status_value = status.value if isinstance(status, RequestStatus) else status
    rows, total = await RequestRepository(session).list_for_firm(
        firm_id=firm_id,
        client_id=client_id,
        status=status_value,
        limit=limit,
        offset=offset,
    )
    return RequestList(
        items=[serialize_request(row) for row in rows],
        total=total,
    )


async def get_request(
    session: AsyncSession, *, firm_id: UUID, request_id: UUID
) -> RequestOut:
    repo = RequestRepository(session)
    request = await _request_or_404(repo, firm_id, request_id)
    return serialize_request(request)


async def create_request(
    session: AsyncSession,
    *,
    firm_id: UUID,
    user_id: UUID,
    payload: RequestCreate,
) -> RequestOut:
    repo = RequestRepository(session)

    client = await repo.get_client(firm_id, payload.client_id)
    if client is None:
        raise NotFoundError("Client not found.")

    template = None
    if payload.template_id is not None:
        template = await repo.get_template_with_items(firm_id, payload.template_id)
        if template is None:
            raise NotFoundError("Template not found.")

    item_specs: list[tuple[str, str | None, bool]]
    if payload.items:
        item_specs = [
            (item.label, item.description, item.required) for item in payload.items
        ]
    elif template is not None:
        item_specs = [
            (item.label, item.description, item.required) for item in template.items
        ]
    else:
        raise _validation_error(
            "Add at least one checklist item or choose a template."
        )

    if not item_specs:
        raise _validation_error(
            "Add at least one checklist item or choose a template."
        )

    request = DocumentRequest(
        firm_id=firm_id,
        client_id=client.id,
        template_id=payload.template_id,
        title=payload.title,
        period_label=payload.period_label,
        due_date=payload.due_date,
        status=RequestStatus.DRAFT.value,
        sent_at=None,
        completed_at=None,
    )
    await repo.add(request)
    await repo.add_items(
        [
            RequestItem(
                request_id=request.id,
                label=label,
                description=description,
                position=position,
                required=required,
                status=RequestItemStatus.PENDING.value,
            )
            for position, (label, description, required) in enumerate(item_specs)
        ]
    )
    await record_audit(
        session,
        firm_id=firm_id,
        action="request.created",
        entity_type="document_request",
        entity_id=request.id,
        actor_user_id=user_id,
        actor_type=AuditActorType.USER.value,
        details={"title": request.title, "client_id": str(client.id)},
    )
    await session.flush()

    fresh = await repo.get_for_firm(firm_id, request.id, refresh=True)
    assert fresh is not None
    return serialize_request(fresh)


async def update_request(
    session: AsyncSession,
    *,
    firm_id: UUID,
    user_id: UUID,
    request_id: UUID,
    payload: RequestUpdate,
) -> RequestOut:
    repo = RequestRepository(session)
    request = await _request_or_404(repo, firm_id, request_id)
    if request.status in CLOSED_REQUEST_STATUSES:
        raise ConflictError("Completed or cancelled requests cannot be edited.")

    provided = payload.model_fields_set
    changed: list[str] = []
    due_date_changed = False

    if "title" in provided and payload.title is not None and payload.title != request.title:
        request.title = payload.title
        changed.append("title")
    if "period_label" in provided and payload.period_label != request.period_label:
        request.period_label = payload.period_label
        changed.append("period_label")
    if "due_date" in provided and payload.due_date != request.due_date:
        request.due_date = payload.due_date
        changed.append("due_date")
        due_date_changed = True

    now = _now()
    if (
        due_date_changed
        and request.status in OPEN_REQUEST_STATUSES
        and request.client.contact_email
    ):
        await schedule_request_reminders(
            session,
            request=request,
            recipient_email=request.client.contact_email,
            now=now,
        )

    if changed:
        await record_audit(
            session,
            firm_id=firm_id,
            action="request.updated",
            entity_type="document_request",
            entity_id=request.id,
            actor_user_id=user_id,
            actor_type=AuditActorType.USER.value,
            details={"fields": changed},
        )
    await session.flush()

    fresh = await repo.get_for_firm(firm_id, request.id, refresh=True)
    assert fresh is not None
    return serialize_request(fresh)


async def delete_request(
    session: AsyncSession,
    *,
    firm_id: UUID,
    user_id: UUID,
    request_id: UUID,
) -> None:
    repo = RequestRepository(session)
    request = await _request_or_404(repo, firm_id, request_id)
    if request.status != RequestStatus.DRAFT.value:
        raise ConflictError("Only draft requests can be deleted.")

    await record_audit(
        session,
        firm_id=firm_id,
        action="request.deleted",
        entity_type="document_request",
        entity_id=request.id,
        actor_user_id=user_id,
        actor_type=AuditActorType.USER.value,
        details={"title": request.title},
    )
    for item in request.items:
        for upload in item.uploads:
            await delete_stored_file(upload.storage_path)
    await repo.delete(request)


async def send_request(
    session: AsyncSession,
    *,
    firm: Firm,
    user_id: UUID,
    request_id: UUID,
) -> SendRequestResponse:
    repo = RequestRepository(session)
    request = await _request_or_404(repo, firm.id, request_id)
    if request.status in CLOSED_REQUEST_STATUSES:
        raise ConflictError("Completed or cancelled requests cannot be sent.")

    client = request.client
    if not request.items:
        raise _validation_error("Add at least one item before sending this request.")
    if not client.contact_email:
        raise _validation_error("Client has no contact email.")

    now = _now()
    was_draft = request.status == RequestStatus.DRAFT.value
    if was_draft:
        request.status = RequestStatus.SENT.value
        request.sent_at = now
        request.completed_at = None

    await UploadTokenRepository(session).revoke_for_request(request.id, now)
    issued = await issue_upload_token(
        session,
        firm_id=request.firm_id,
        client_id=request.client_id,
        request_id=request.id,
        now=now,
    )
    outstanding_count = sum(
        1 for item in request.items if item.status in OUTSTANDING_ITEM_STATUSES
    )
    await send_magic_link_email(
        session,
        to_email=client.contact_email,
        firm_name=firm.name,
        client_name=client.name,
        request_title=request.title,
        period_label=request.period_label,
        due_date=request.due_date,
        upload_url=issued.upload_url,
        expires_at=issued.expires_at,
        outstanding_count=outstanding_count,
        firm_id=request.firm_id,
        related_id=request.id,
    )
    await schedule_request_reminders(
        session,
        request=request,
        recipient_email=client.contact_email,
        now=now,
    )
    await record_audit(
        session,
        firm_id=request.firm_id,
        action="request.sent",
        entity_type="document_request",
        entity_id=request.id,
        actor_user_id=user_id,
        actor_type=AuditActorType.USER.value,
        details={"resend": not was_draft},
    )
    await session.flush()

    fresh = await repo.get_for_firm(firm.id, request.id, refresh=True)
    assert fresh is not None
    return SendRequestResponse(
        request=serialize_request(fresh),
        upload_url=issued.upload_url,
        expires_at=issued.expires_at,
    )


async def approve_item(
    session: AsyncSession,
    *,
    firm_id: UUID,
    user_id: UUID,
    request_id: UUID,
    item_id: UUID,
) -> RequestOut:
    repo = RequestRepository(session)
    request = await _request_or_404(repo, firm_id, request_id)
    item = await repo.get_item(request.id, item_id)
    if item is None:
        raise NotFoundError("Request item not found.")
    if request.status in (
        RequestStatus.DRAFT.value,
        RequestStatus.CANCELLED.value,
    ):
        raise ConflictError("Items cannot be reviewed while the request is a draft or cancelled.")
    if item.status != RequestItemStatus.UPLOADED.value:
        raise ConflictError("Only uploaded items can be approved.")

    now = _now()
    item.status = RequestItemStatus.APPROVED.value
    item.approved_at = now

    await record_audit(
        session,
        firm_id=firm_id,
        action="request_item.approved",
        entity_type="request_item",
        entity_id=item.id,
        actor_user_id=user_id,
        actor_type=AuditActorType.USER.value,
        details={"request_id": str(request.id)},
    )

    if all(i.status == RequestItemStatus.APPROVED.value for i in request.items):
        request.status = RequestStatus.COMPLETE.value
        request.completed_at = now
        await cancel_request_reminders(session, request_id=request.id)
        await UploadTokenRepository(session).revoke_for_request(request.id, now)
        await record_audit(
            session,
            firm_id=firm_id,
            action="request.completed",
            entity_type="document_request",
            entity_id=request.id,
            actor_user_id=user_id,
            actor_type=AuditActorType.USER.value,
        )

    await session.flush()
    fresh = await repo.get_for_firm(firm_id, request.id, refresh=True)
    assert fresh is not None
    return serialize_request(fresh)


async def request_item_changes(
    session: AsyncSession,
    *,
    firm_id: UUID,
    user_id: UUID,
    request_id: UUID,
    item_id: UUID,
    payload: RequestChangesRequest | None = None,
) -> RequestOut:
    repo = RequestRepository(session)
    request = await _request_or_404(repo, firm_id, request_id)
    item = await repo.get_item(request.id, item_id)
    if item is None:
        raise NotFoundError("Request item not found.")
    if request.status in (
        RequestStatus.DRAFT.value,
        RequestStatus.CANCELLED.value,
    ):
        raise ConflictError("Items cannot be reviewed while the request is a draft or cancelled.")
    if item.status not in (
        RequestItemStatus.UPLOADED.value,
        RequestItemStatus.APPROVED.value,
    ):
        raise ConflictError(
            "Changes can only be requested for uploaded or approved items."
        )

    note = payload.note if payload is not None else None
    now = _now()
    was_complete = request.status == RequestStatus.COMPLETE.value

    item.status = RequestItemStatus.CHANGES_REQUESTED.value
    item.review_note = note
    item.approved_at = None

    if request.status in (RequestStatus.SENT.value, RequestStatus.COMPLETE.value):
        request.status = RequestStatus.IN_PROGRESS.value
    if was_complete:
        request.completed_at = None

    if request.due_date is not None and request.client.contact_email:
        await schedule_request_reminders(
            session,
            request=request,
            recipient_email=request.client.contact_email,
            now=now,
        )

    await record_audit(
        session,
        firm_id=firm_id,
        action="request_item.changes_requested",
        entity_type="request_item",
        entity_id=item.id,
        actor_user_id=user_id,
        actor_type=AuditActorType.USER.value,
        details={"request_id": str(request.id), "note": note},
    )
    await session.flush()

    fresh = await repo.get_for_firm(firm_id, request.id, refresh=True)
    assert fresh is not None
    return serialize_request(fresh)


async def send_manual_reminder(
    session: AsyncSession,
    *,
    firm: Firm,
    user_id: UUID,
    request_id: UUID,
) -> ReminderOut:
    repo = RequestRepository(session)
    request = await _request_or_404(repo, firm.id, request_id)
    if request.status not in OPEN_REQUEST_STATUSES:
        raise ConflictError(
            "Reminders can only be sent for sent or in-progress requests."
        )
    client = request.client
    if not client.contact_email:
        raise _validation_error("Client has no contact email.")

    outstanding_count = sum(
        1 for item in request.items if item.status in OUTSTANDING_ITEM_STATUSES
    )
    if outstanding_count == 0:
        raise ConflictError("No outstanding items to remind about.")

    now = _now()
    reminder = await send_reminder_now(
        session,
        request=request,
        client=client,
        firm=firm,
        recipient_email=client.contact_email,
        outstanding_count=outstanding_count,
        now=now,
    )
    await record_audit(
        session,
        firm_id=request.firm_id,
        action="reminder.sent",
        entity_type="document_request",
        entity_id=request.id,
        actor_user_id=user_id,
        actor_type=AuditActorType.USER.value,
        details={
            "reminder_id": str(reminder.id),
            "kind": reminder.kind,
            "recipient_email": reminder.recipient_email,
            "outstanding_count": outstanding_count,
        },
    )
    await session.flush()
    return ReminderOut.model_validate(reminder)


async def list_request_reminders(
    session: AsyncSession, *, firm_id: UUID, request_id: UUID
) -> list[ReminderOut]:
    repo = RequestRepository(session)
    if not await repo.exists_for_firm(firm_id, request_id):
        raise NotFoundError("Request not found.")
    reminders = await ReminderRepository(session).list_for_request(request_id)
    return [ReminderOut.model_validate(reminder) for reminder in reminders]
