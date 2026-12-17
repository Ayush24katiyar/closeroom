"""Reminder CLI job tests (docs/API_CONTRACT.md §3.5 background processing)."""

import uuid
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select

from app.jobs.process_reminders import run
from app.models.audit import AuditLog
from app.models.client import Client
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.reminder import Reminder
from app.models.request import DocumentRequest, RequestItem
from app.models.upload_token import UploadToken

FIXED_NOW = datetime(2027, 3, 10, 12, 0, tzinfo=timezone.utc)


async def _seed_request(
    db_session,
    *,
    status: str,
    item_statuses: tuple[str, ...],
    contact_email: str | None = None,
):
    firm = Firm(name=f"Jobs Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    client = Client(
        firm_id=firm.id,
        name=f"Client {uuid.uuid4().hex[:6]}",
        contact_email=contact_email or f"client-{uuid.uuid4().hex[:6]}@example.com",
    )
    db_session.add(client)
    await db_session.flush()
    request = DocumentRequest(
        firm_id=firm.id,
        client_id=client.id,
        title=f"Books {uuid.uuid4().hex[:6]}",
        period_label="March 2027",
        due_date=date(2027, 3, 12),
        status=status,
        sent_at=FIXED_NOW - timedelta(days=5),
    )
    db_session.add(request)
    await db_session.flush()
    for position, item_status in enumerate(item_statuses):
        db_session.add(
            RequestItem(
                request_id=request.id,
                label=f"Document {position + 1}",
                position=position,
                status=item_status,
            )
        )
    await db_session.flush()
    return firm, client, request


def _reminder(
    firm,
    client,
    request,
    *,
    kind: str = "before_due",
    scheduled_for: datetime,
    recipient_email: str | None = None,
) -> Reminder:
    return Reminder(
        firm_id=firm.id,
        request_id=request.id,
        recipient_email=recipient_email or client.contact_email,
        kind=kind,
        scheduled_for=scheduled_for,
        status="scheduled",
    )


async def test_run_sends_due_reminder_and_commits(db_session, test_database):
    firm, client, request = await _seed_request(
        db_session,
        status="sent",
        item_statuses=("pending", "approved"),
        contact_email="dana@example.com",
    )
    reminder = _reminder(
        firm,
        client,
        request,
        kind="before_due",
        scheduled_for=FIXED_NOW - timedelta(hours=3),
    )
    db_session.add(reminder)
    await db_session.commit()

    result = await run(session_factory=test_database.sessionmaker, now=FIXED_NOW)
    assert result == {"sent": 1, "cancelled": 0}

    # A fresh session proves the job committed its work.
    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(Reminder, reminder.id)
        assert stored is not None
        assert stored.status == "sent"
        assert stored.sent_at == FIXED_NOW

        emails = list(await fresh.scalars(select(EmailOutbox)))
        assert len(emails) == 1
        email = emails[0]
        assert email.kind == "before_due"
        assert email.to_email == "dana@example.com"
        assert email.firm_id == firm.id
        assert email.related_type == "document_request"
        assert email.related_id == request.id
        assert request.title in email.subject
        assert "/upload#" in email.body
        assert "Outstanding documents to upload: 1" in email.body

        tokens = list(
            await fresh.scalars(
                select(UploadToken).where(UploadToken.request_id == request.id)
            )
        )
        assert len(tokens) == 1
        assert tokens[0].firm_id == firm.id
        assert tokens[0].client_id == client.id
        assert tokens[0].revoked_at is None
        assert tokens[0].expires_at > FIXED_NOW

        logs = list(await fresh.scalars(select(AuditLog)))
        assert len(logs) == 1
        audit = logs[0]
        assert audit.firm_id == firm.id
        assert audit.action == "reminder.sent"
        assert audit.entity_type == "document_request"
        assert audit.entity_id == request.id
        assert audit.actor_type == "system"
        assert audit.actor_user_id is None
        assert audit.details is not None
        assert audit.details["reminder_id"] == str(reminder.id)
        assert audit.details["kind"] == "before_due"
        assert audit.details["recipient_email"] == "dana@example.com"
        assert audit.details["outstanding_count"] == 1


async def test_run_cancels_due_reminders_without_outstanding_items(
    db_session, test_database
):
    due = FIXED_NOW - timedelta(minutes=5)
    complete = await _seed_request(
        db_session, status="complete", item_statuses=("approved", "pending")
    )
    cancelled = await _seed_request(
        db_session, status="cancelled", item_statuses=("pending",)
    )
    all_approved = await _seed_request(
        db_session, status="in_progress", item_statuses=("approved", "uploaded")
    )
    draft = await _seed_request(db_session, status="draft", item_statuses=("pending",))

    reminders = [
        _reminder(*seed, scheduled_for=due, kind="overdue")
        for seed in (complete, cancelled, all_approved, draft)
    ]
    db_session.add_all(reminders)
    await db_session.commit()

    result = await run(session_factory=test_database.sessionmaker, now=FIXED_NOW)
    assert result == {"sent": 0, "cancelled": 4}

    async with test_database.sessionmaker() as fresh:
        for reminder in reminders:
            stored = await fresh.get(Reminder, reminder.id)
            assert stored is not None
            assert stored.status == "cancelled"
            assert stored.sent_at is None

        assert list(await fresh.scalars(select(EmailOutbox))) == []
        assert list(await fresh.scalars(select(UploadToken))) == []
        assert list(await fresh.scalars(select(AuditLog))) == []


async def test_run_leaves_future_reminders_untouched(db_session, test_database):
    firm, client, request = await _seed_request(
        db_session, status="sent", item_statuses=("pending",)
    )
    future = _reminder(
        firm,
        client,
        request,
        kind="before_due",
        scheduled_for=FIXED_NOW + timedelta(hours=1),
    )
    db_session.add(future)
    await db_session.commit()

    result = await run(session_factory=test_database.sessionmaker, now=FIXED_NOW)
    assert result == {"sent": 0, "cancelled": 0}

    async with test_database.sessionmaker() as fresh:
        stored = await fresh.get(Reminder, future.id)
        assert stored is not None
        assert stored.status == "scheduled"
        assert stored.sent_at is None
        assert list(await fresh.scalars(select(EmailOutbox))) == []
        assert list(await fresh.scalars(select(UploadToken))) == []
        assert list(await fresh.scalars(select(AuditLog))) == []
