"""Reminder API tests: manual reminders, listing order and tenant isolation."""

import re
import uuid
from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select, update

from app.core.config import settings
from app.core.security import create_access_token
from app.models.audit import AuditLog
from app.models.client import Client
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.reminder import Reminder
from app.models.request import DocumentRequest, RequestItem
from app.models.upload_token import UploadToken
from app.models.user import User
from app.services.token_service import hash_token
from app.services.upload_token_service import resolve_active_token

_AUTO = object()


# --------------------------------------------------------------------------- helpers


async def make_firm_user(db_session):
    firm = Firm(name=f"Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=f"owner-{uuid.uuid4().hex[:10]}@example.com",
        password_hash="test-hash",
        full_name="Test Owner",
        email_verified_at=datetime.now(timezone.utc),
    )
    db_session.add(user)
    await db_session.commit()
    headers = {"Authorization": f"Bearer {create_access_token(user.id, firm.id)}"}
    return firm, user, headers


async def make_client(db_session, firm_id, *, contact_email=_AUTO, name=None):
    if contact_email is _AUTO:
        contact_email = f"client-{uuid.uuid4().hex[:10]}@example.com"
    client = Client(
        firm_id=firm_id,
        name=name or f"Client {uuid.uuid4().hex[:8]}",
        contact_email=contact_email,
        status="active",
    )
    db_session.add(client)
    await db_session.commit()
    return client


def future_due(days=10):
    return date.today() + timedelta(days=days)


async def create_request(api_client, headers, *, client_id, title="Monthly close", items=None, due_date=None):
    body = {
        "client_id": str(client_id),
        "title": title,
        "items": items if items is not None else [{"label": "Bank statements"}, {"label": "Payroll report"}],
    }
    if due_date is not None:
        body["due_date"] = due_date.isoformat()
    response = await api_client.post("/requests", json=body, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


async def get_reminders(db_session, request_id):
    return list(
        await db_session.scalars(
            select(Reminder)
            .where(Reminder.request_id == UUID(str(request_id)))
            .order_by(Reminder.scheduled_for.asc(), Reminder.created_at.asc())
            .execution_options(populate_existing=True)
        )
    )


async def get_tokens(db_session, request_id):
    return list(
        await db_session.scalars(
            select(UploadToken)
            .where(UploadToken.request_id == UUID(str(request_id)))
            .order_by(UploadToken.created_at.asc())
            .execution_options(populate_existing=True)
        )
    )


async def get_emails(db_session, request_id):
    return list(
        await db_session.scalars(
            select(EmailOutbox)
            .where(EmailOutbox.related_id == UUID(str(request_id)))
            .order_by(EmailOutbox.created_at.asc(), EmailOutbox.id.asc())
        )
    )


async def get_audits(db_session, *, firm_id, action=None, entity_id=None):
    stmt = select(AuditLog).where(AuditLog.firm_id == firm_id)
    if action is not None:
        stmt = stmt.where(AuditLog.action == action)
    if entity_id is not None:
        stmt = stmt.where(AuditLog.entity_id == entity_id)
    stmt = stmt.order_by(AuditLog.created_at.asc(), AuditLog.id.asc())
    return list(await db_session.scalars(stmt))


def extract_upload_token(body: str) -> str:
    pattern = re.escape(settings.frontend_url.rstrip("/")) + r"/upload#([A-Za-z0-9_\-]+)"
    match = re.search(pattern, body)
    assert match is not None, f"no upload URL in email body: {body!r}"
    return match.group(1)


# ----------------------------------------------------------------- manual reminders


async def test_manual_reminder_success(api_client, db_session):
    firm, user, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id, name="Dana Whitfield")
    created = await create_request(
        api_client, headers, client_id=client.id, title="November 2026 close", due_date=future_due(10)
    )
    request_id = created["id"]

    send = await api_client.post(f"/requests/{request_id}/send", headers=headers)
    assert send.status_code == 200
    raw_primary = send.json()["upload_url"].rsplit("#", 1)[-1]
    scheduled_before = await get_reminders(db_session, request_id)
    assert len(scheduled_before) == 2
    assert all(r.status == "scheduled" for r in scheduled_before)

    response = await api_client.post(f"/requests/{request_id}/reminders", headers=headers)
    assert response.status_code == 201, response.text
    data = response.json()
    assert set(data) == {
        "id",
        "request_id",
        "kind",
        "recipient_email",
        "scheduled_for",
        "status",
        "sent_at",
    }
    assert data["request_id"] == request_id
    assert data["kind"] == "manual"
    assert data["recipient_email"] == client.contact_email
    assert data["status"] == "sent"
    assert data["sent_at"] is not None
    assert data["scheduled_for"] == data["sent_at"]
    reminder_id = UUID(data["id"])
    sent_at = datetime.fromisoformat(data["sent_at"])

    # The manual reminder row is added; scheduled ones are untouched.
    reminders = await get_reminders(db_session, request_id)
    assert len(reminders) == 3
    manual = next(r for r in reminders if r.id == reminder_id)
    assert manual.kind == "manual"
    assert manual.status == "sent"
    assert manual.recipient_email == client.contact_email
    assert manual.scheduled_for == sent_at
    assert manual.sent_at == sent_at
    assert sorted(r.status for r in reminders if r.id != reminder_id) == [
        "scheduled",
        "scheduled",
    ]

    # Reminder email is queued as manual with the request linkage.
    emails = await get_emails(db_session, request_id)
    assert len(emails) == 2
    manual_emails = [e for e in emails if e.kind == "manual"]
    assert len(manual_emails) == 1
    email = manual_emails[0]
    assert email.to_email == client.contact_email
    assert email.firm_id == firm.id
    assert email.related_type == "document_request"
    assert email.related_id == UUID(request_id)
    assert "Outstanding documents to upload: 2" in email.body
    raw_reminder_token = extract_upload_token(email.body)

    # A fresh token is issued without revoking existing links.
    tokens = await get_tokens(db_session, request_id)
    assert len(tokens) == 2
    assert all(t.revoked_at is None for t in tokens)
    by_hash = {t.token_hash: t for t in tokens}
    assert hash_token(raw_primary) in by_hash
    assert hash_token(raw_reminder_token) in by_hash
    assert raw_reminder_token != raw_primary
    assert (await resolve_active_token(db_session, raw_primary)).id == by_hash[hash_token(raw_primary)].id
    assert (
        await resolve_active_token(db_session, raw_reminder_token)
    ).id == by_hash[hash_token(raw_reminder_token)].id

    # Audit records the acting user.
    audits = await get_audits(
        db_session, firm_id=firm.id, action="reminder.sent", entity_id=UUID(request_id)
    )
    assert len(audits) == 1
    audit = audits[0]
    assert audit.entity_type == "document_request"
    assert audit.actor_type == "user"
    assert audit.actor_user_id == user.id
    assert audit.details["reminder_id"] == data["id"]
    assert audit.details["kind"] == "manual"
    assert audit.details["recipient_email"] == client.contact_email
    assert audit.details["outstanding_count"] == 2

    # The reminders list endpoint includes the manual reminder.
    listing = await api_client.get(f"/requests/{request_id}/reminders", headers=headers)
    assert listing.status_code == 200
    listed = listing.json()
    assert len(listed) == 3
    assert any(row["id"] == data["id"] and row["kind"] == "manual" for row in listed)


async def test_manual_reminder_state_conflicts_and_validation(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    other_firm, _, other_headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)

    # Draft request -> 409.
    draft = await create_request(api_client, headers, client_id=client.id, title="Draft")
    response = await api_client.post(f"/requests/{draft['id']}/reminders", headers=headers)
    assert response.status_code == 409
    assert response.json()["code"] == "conflict"

    # Complete and cancelled requests -> 409.
    closed = await create_request(api_client, headers, client_id=client.id, title="Closed")
    for closed_status in ("complete", "cancelled"):
        await db_session.execute(
            update(DocumentRequest)
            .where(DocumentRequest.id == UUID(closed["id"]))
            .values(status=closed_status)
        )
        await db_session.commit()
        response = await api_client.post(
            f"/requests/{closed['id']}/reminders", headers=headers
        )
        assert response.status_code == 409

    # Sent request with no outstanding items -> 409 with the contract message.
    for item_status in ("uploaded", "approved"):
        no_outstanding = DocumentRequest(
            firm_id=firm.id,
            client_id=client.id,
            title=f"No outstanding {item_status}",
            status="sent",
            sent_at=datetime.now(timezone.utc),
        )
        db_session.add(no_outstanding)
        await db_session.flush()
        db_session.add(
            RequestItem(
                request_id=no_outstanding.id,
                label="Done",
                position=0,
                required=True,
                status=item_status,
            )
        )
        await db_session.commit()

        response = await api_client.post(
            f"/requests/{no_outstanding.id}/reminders", headers=headers
        )
        assert response.status_code == 409, item_status
        assert response.json()["code"] == "conflict"
        assert response.json()["detail"] == "No outstanding items to remind about."
        assert (
            await db_session.scalar(
                select(Reminder).where(Reminder.request_id == no_outstanding.id)
            )
            is None
        )

    # A pending item counts as outstanding, so a sent request can be reminded.
    outstanding_request = await create_request(
        api_client, headers, client_id=client.id, title="Outstanding"
    )
    send = await api_client.post(f"/requests/{outstanding_request['id']}/send", headers=headers)
    assert send.status_code == 200
    ok = await api_client.post(
        f"/requests/{outstanding_request['id']}/reminders", headers=headers
    )
    assert ok.status_code == 201

    # Client without contact email -> 422 validation_error.
    no_email_client = await make_client(db_session, firm.id, contact_email=None)
    no_email_request = DocumentRequest(
        firm_id=firm.id,
        client_id=no_email_client.id,
        title="No email",
        status="sent",
        sent_at=datetime.now(timezone.utc),
    )
    db_session.add(no_email_request)
    await db_session.flush()
    db_session.add(
        RequestItem(
            request_id=no_email_request.id, label="Pending", position=0, required=True
        )
    )
    await db_session.commit()

    response = await api_client.post(
        f"/requests/{no_email_request.id}/reminders", headers=headers
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"
    assert response.json()["detail"] == "Client has no contact email."

    # Tenant isolation and auth.
    response = await api_client.post(
        f"/requests/{outstanding_request['id']}/reminders", headers=other_headers
    )
    assert response.status_code == 404
    response = await api_client.post(f"/requests/{uuid.uuid4()}/reminders", headers=headers)
    assert response.status_code == 404
    response = await api_client.post(f"/requests/{outstanding_request['id']}/reminders")
    assert response.status_code == 401

    # Failed attempts never audit reminder.sent.
    sent_audits = await get_audits(db_session, firm_id=firm.id, action="reminder.sent")
    assert len(sent_audits) == 1
    assert sent_audits[0].entity_id == UUID(outstanding_request["id"])


# ------------------------------------------------------------------- listing


async def test_list_reminders_ordering_and_tenant_isolation(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    other_firm, _, other_headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    other_client = await make_client(db_session, other_firm.id)

    request = DocumentRequest(
        firm_id=firm.id, client_id=client.id, title="With reminders", status="sent"
    )
    foreign = DocumentRequest(
        firm_id=other_firm.id, client_id=other_client.id, title="Foreign", status="sent"
    )
    db_session.add_all([request, foreign])
    await db_session.flush()

    base = datetime(2026, 12, 20, 9, 0, tzinfo=timezone.utc)
    r_b = Reminder(
        firm_id=firm.id, request_id=request.id, recipient_email="b@example.com",
        kind="overdue", scheduled_for=base + timedelta(days=1),
        status="cancelled", created_at=base - timedelta(hours=1),
    )
    r_c = Reminder(
        firm_id=firm.id, request_id=request.id, recipient_email="c@example.com",
        kind="manual", scheduled_for=base + timedelta(days=2),
        status="sent", sent_at=base + timedelta(days=2),
        created_at=base - timedelta(hours=4),
    )
    r_a = Reminder(
        firm_id=firm.id, request_id=request.id, recipient_email="a@example.com",
        kind="before_due", scheduled_for=base + timedelta(days=2),
        status="scheduled", created_at=base - timedelta(hours=2),
    )
    r_d = Reminder(
        firm_id=firm.id, request_id=request.id, recipient_email="d@example.com",
        kind="manual", scheduled_for=base + timedelta(days=3),
        status="sent", sent_at=base + timedelta(days=3),
        created_at=base - timedelta(hours=3),
    )
    foreign_reminder = Reminder(
        firm_id=other_firm.id, request_id=foreign.id, recipient_email="x@example.com",
        kind="before_due", scheduled_for=base, status="scheduled",
    )
    db_session.add_all([r_b, r_c, r_a, r_d, foreign_reminder])
    await db_session.commit()

    response = await api_client.get(f"/requests/{request.id}/reminders", headers=headers)
    assert response.status_code == 200
    rows = response.json()
    assert isinstance(rows, list)
    assert [row["id"] for row in rows] == [str(r.id) for r in (r_b, r_c, r_a, r_d)]
    assert [row["kind"] for row in rows] == ["overdue", "manual", "before_due", "manual"]
    assert [row["recipient_email"] for row in rows] == [
        "b@example.com",
        "c@example.com",
        "a@example.com",
        "d@example.com",
    ]
    for row in rows:
        assert set(row) == {
            "id",
            "request_id",
            "kind",
            "recipient_email",
            "scheduled_for",
            "status",
            "sent_at",
        }
        assert row["request_id"] == str(request.id)
    assert datetime.fromisoformat(rows[1]["sent_at"]) == base + timedelta(days=2)
    assert rows[2]["status"] == "scheduled"
    assert rows[2]["sent_at"] is None

    # A request with no reminders returns an empty array.
    empty = await create_request(
        api_client, headers, client_id=client.id, title="No reminders"
    )
    response = await api_client.get(f"/requests/{empty['id']}/reminders", headers=headers)
    assert response.status_code == 200
    assert response.json() == []

    # Tenant isolation and unknown ids -> 404.
    response = await api_client.get(
        f"/requests/{foreign.id}/reminders", headers=headers
    )
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"
    response = await api_client.get(
        f"/requests/{request.id}/reminders", headers=other_headers
    )
    assert response.status_code == 404
    response = await api_client.get(f"/requests/{uuid.uuid4()}/reminders", headers=headers)
    assert response.status_code == 404
    response = await api_client.get(f"/requests/{request.id}/reminders")
    assert response.status_code == 401
