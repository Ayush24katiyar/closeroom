"""Reminder scheduling, manual reminders and due-reminder processing.

Time convention: reminder times are 09:00 UTC on the computed day.
A reminder is only scheduled when its fire time is still in the future.
"""

from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy.exc import InvalidRequestError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.client import Client
from app.models.enums import (
    OUTSTANDING_ITEM_STATUSES,
    AuditActorType,
    ReminderChannel,
    ReminderKind,
    ReminderStatus,
    RequestStatus,
)
from app.models.firm import Firm
from app.models.reminder import Reminder
from app.models.request import DocumentRequest
from app.repositories.reminder_repo import ReminderRepository
from app.services.audit_service import record_audit
from app.services.email_service import send_reminder_email
from app.services.upload_token_service import issue_upload_token

_REMINDER_HOUR_UTC = time(hour=9)

# Requests in these statuses never get (or keep) reminders.
_UNREMINDABLE_REQUEST_STATUSES: frozenset[str] = frozenset(
    {
        RequestStatus.DRAFT.value,
        RequestStatus.COMPLETE.value,
        RequestStatus.CANCELLED.value,
    }
)


def compute_reminder_schedule(
    due_date: date | None,
    *,
    now: datetime | None = None,
    days_before: int = 2,
    days_overdue: int = 1,
) -> list[tuple[str, datetime]]:
    """Return the ``(kind, scheduled_for)`` reminders still in the future for ``due_date``.

    - ``before_due``: ``(due_date - days_before)`` at 09:00 UTC
    - ``overdue``: ``(due_date + days_overdue)`` at 09:00 UTC
    Returns ``[]`` when ``due_date`` is None; entries at or before ``now`` are omitted.
    """
    if due_date is None:
        return []
    now = now or datetime.now(timezone.utc)
    due_at_nine = datetime.combine(due_date, _REMINDER_HOUR_UTC, tzinfo=timezone.utc)
    candidates = (
        (ReminderKind.BEFORE_DUE.value, due_at_nine - timedelta(days=days_before)),
        (ReminderKind.OVERDUE.value, due_at_nine + timedelta(days=days_overdue)),
    )
    return [(kind, when) for kind, when in candidates if when > now]


async def schedule_request_reminders(
    session: AsyncSession,
    *,
    request: DocumentRequest,
    recipient_email: str,
    now: datetime | None = None,
) -> list[Reminder]:
    """(Re)schedule reminders for a request from its due date.

    Any still-scheduled reminders for the request are cancelled first, so calling
    this again after a due-date change or re-send never leaves duplicates behind.
    Uncommitted; the caller commits.
    """
    repo = ReminderRepository(session)
    await repo.cancel_scheduled_for_request(request.id)
    schedule = compute_reminder_schedule(
        request.due_date,
        now=now,
        days_before=settings.reminder_days_before,
        days_overdue=settings.reminder_days_overdue,
    )
    if not schedule:
        return []
    reminders = [
        Reminder(
            firm_id=request.firm_id,
            request_id=request.id,
            channel=ReminderChannel.EMAIL.value,
            recipient_email=recipient_email,
            kind=kind,
            scheduled_for=scheduled_for,
            status=ReminderStatus.SCHEDULED.value,
        )
        for kind, scheduled_for in schedule
    ]
    return await repo.add_many(reminders)


async def cancel_request_reminders(session: AsyncSession, *, request_id) -> int:
    """Cancel all still-scheduled reminders for a request. Returns the count cancelled."""
    return await ReminderRepository(session).cancel_scheduled_for_request(request_id)


def outstanding_items(request: DocumentRequest) -> list:
    """Items the client still has to upload or re-upload (``request.items`` must be loaded)."""
    return [item for item in request.items if item.status in OUTSTANDING_ITEM_STATUSES]


async def send_reminder_now(
    session: AsyncSession,
    *,
    request: DocumentRequest,
    client: Client,
    firm: Firm,
    recipient_email: str,
    outstanding_count: int | None = None,
    now: datetime | None = None,
) -> Reminder:
    """Send a manual reminder immediately with a freshly issued upload link.

    When ``outstanding_count`` is omitted it is computed from ``request.items``
    (which must be loaded). The caller must record the ``reminder.sent`` audit entry
    with the acting user (``actor_type = "user"``, ``actor_user_id`` per the contract).
    """
    now = now or datetime.now(timezone.utc)
    if outstanding_count is None:
        try:
            request.items
        except InvalidRequestError as exc:
            raise ValueError(
                "send_reminder_now requires request.items to be loaded when "
                "outstanding_count is not provided."
            ) from exc
        outstanding_count = len(outstanding_items(request))
    issued = await issue_upload_token(
        session,
        firm_id=request.firm_id,
        client_id=request.client_id,
        request_id=request.id,
        now=now,
    )
    await send_reminder_email(
        session,
        to_email=recipient_email,
        firm_name=firm.name,
        client_name=client.name,
        request_title=request.title,
        period_label=request.period_label,
        due_date=request.due_date,
        upload_url=issued.upload_url,
        kind=ReminderKind.MANUAL.value,
        outstanding_count=outstanding_count,
        firm_id=request.firm_id,
        related_type="document_request",
        related_id=request.id,
    )
    reminder = Reminder(
        firm_id=request.firm_id,
        request_id=request.id,
        channel=ReminderChannel.EMAIL.value,
        recipient_email=recipient_email,
        kind=ReminderKind.MANUAL.value,
        scheduled_for=now,
        status=ReminderStatus.SENT.value,
        sent_at=now,
    )
    return await ReminderRepository(session).add(reminder)


async def process_due_reminders(
    session: AsyncSession, *, now: datetime | None = None
) -> dict[str, int]:
    """Process every scheduled reminder that is due at ``now``.

    A due reminder is cancelled when its request is missing, in draft/complete/cancelled,
    or has no outstanding (pending / changes_requested) items. Otherwise a fresh upload
    link is issued, the reminder email is queued, the reminder is marked sent and a
    ``reminder.sent`` audit entry is recorded as ``system``.

    Only flushes — the caller (CLI job) commits. Returns ``{"sent": n, "cancelled": m}``.
    """
    now = now or datetime.now(timezone.utc)
    due = await ReminderRepository(session).list_due(now)
    sent = 0
    cancelled = 0

    for reminder in due:
        request = reminder.request
        if request is None or request.status in _UNREMINDABLE_REQUEST_STATUSES:
            reminder.status = ReminderStatus.CANCELLED.value
            cancelled += 1
            continue

        client = request.client
        firm = request.firm
        outstanding = outstanding_items(request)
        if client is None or firm is None or not outstanding:
            reminder.status = ReminderStatus.CANCELLED.value
            cancelled += 1
            continue

        issued = await issue_upload_token(
            session,
            firm_id=request.firm_id,
            client_id=request.client_id,
            request_id=request.id,
            now=now,
        )
        await send_reminder_email(
            session,
            to_email=reminder.recipient_email,
            firm_name=firm.name,
            client_name=client.name,
            request_title=request.title,
            period_label=request.period_label,
            due_date=request.due_date,
            upload_url=issued.upload_url,
            kind=reminder.kind,
            outstanding_count=len(outstanding),
            firm_id=request.firm_id,
            related_type="document_request",
            related_id=request.id,
        )
        reminder.status = ReminderStatus.SENT.value
        reminder.sent_at = now
        await record_audit(
            session,
            firm_id=request.firm_id,
            action="reminder.sent",
            entity_type="document_request",
            entity_id=request.id,
            actor_type=AuditActorType.SYSTEM.value,
            details={
                "reminder_id": str(reminder.id),
                "kind": reminder.kind,
                "recipient_email": reminder.recipient_email,
                "outstanding_count": len(outstanding),
            },
        )
        sent += 1

    await session.flush()
    return {"sent": sent, "cancelled": cancelled}
