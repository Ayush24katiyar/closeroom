"""Requests API tests: CRUD, filters, send flow, item review and tenant isolation."""

import io
import uuid
from datetime import date, datetime, time, timedelta, timezone
from uuid import UUID

import pytest
from fastapi import UploadFile
from starlette.datastructures import Headers
from sqlalchemy import select, update

from app.core.config import settings
from app.core.errors import GoneError
from app.core.security import create_access_token
from app.models.audit import AuditLog
from app.models.client import Client
from app.models.email import EmailOutbox
from app.models.enums import RequestItemStatus
from app.models.firm import Firm
from app.models.reminder import Reminder
from app.models.request import DocumentRequest, RequestItem
from app.models.template import ChecklistTemplate, TemplateItem
from app.models.upload import Upload
from app.models.upload_token import UploadToken
from app.models.user import User
from app.services.storage_service import resolve_stored_path, store_upload
from app.services.token_service import hash_token
from app.services.upload_token_service import resolve_active_token

_AUTO = object()


# --------------------------------------------------------------------------- helpers


@pytest.fixture
def upload_root(tmp_path, monkeypatch):
    """Point settings.upload_dir at a temp directory for this test only."""
    root = tmp_path / "uploads"
    monkeypatch.setattr(settings, "upload_dir", str(root))
    return root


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


async def make_client(
    db_session,
    firm_id,
    *,
    contact_email=_AUTO,
    name=None,
    status="active",
):
    if contact_email is _AUTO:
        contact_email = f"client-{uuid.uuid4().hex[:10]}@example.com"
    client = Client(
        firm_id=firm_id,
        name=name or f"Client {uuid.uuid4().hex[:8]}",
        contact_email=contact_email,
        status=status,
    )
    db_session.add(client)
    await db_session.commit()
    return client


async def make_template(db_session, firm_id, items=None):
    if items is None:
        items = [
            ("Bank statements", "All pages, PDF", True),
            ("Payroll report", None, False),
        ]
    template = ChecklistTemplate(firm_id=firm_id, name=f"Template {uuid.uuid4().hex[:8]}")
    db_session.add(template)
    await db_session.flush()
    for position, (label, description, required) in enumerate(items):
        db_session.add(
            TemplateItem(
                template_id=template.id,
                label=label,
                description=description,
                position=position,
                required=required,
            )
        )
    await db_session.commit()
    return template


async def get_request_obj(db_session, request_id):
    return await db_session.scalar(
        select(DocumentRequest)
        .where(DocumentRequest.id == UUID(str(request_id)))
        .execution_options(populate_existing=True)
    )


async def get_items(db_session, request_id):
    return list(
        await db_session.scalars(
            select(RequestItem)
            .where(RequestItem.request_id == UUID(str(request_id)))
            .order_by(RequestItem.position.asc())
            .execution_options(populate_existing=True)
        )
    )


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


def future_due(days=10):
    return date.today() + timedelta(days=days)


def expected_schedule(due, *, now=None):
    now = now or datetime.now(timezone.utc)
    before = datetime.combine(
        due - timedelta(days=settings.reminder_days_before),
        time(9, 0),
        tzinfo=timezone.utc,
    )
    overdue = datetime.combine(
        due + timedelta(days=settings.reminder_days_overdue),
        time(9, 0),
        tzinfo=timezone.utc,
    )
    return [
        (kind, when)
        for kind, when in (("before_due", before), ("overdue", overdue))
        if when > now
    ]


async def post_request(
    api_client,
    headers,
    *,
    client_id,
    title="Monthly close",
    items=_AUTO,
    template_id=None,
    period_label=None,
    due_date=None,
    expected_status=201,
):
    body = {"client_id": str(client_id), "title": title}
    if template_id is not None:
        body["template_id"] = str(template_id)
    if items is _AUTO:
        if template_id is None:
            body["items"] = [{"label": "Bank statements"}]
    elif items is not None:
        body["items"] = items
    if period_label is not None:
        body["period_label"] = period_label
    if due_date is not None:
        body["due_date"] = due_date.isoformat() if isinstance(due_date, date) else due_date
    response = await api_client.post("/requests", json=body, headers=headers)
    assert response.status_code == expected_status, response.text
    return response.json()


async def mark_items_uploaded(db_session, request_id, *, status="in_progress"):
    now = datetime.now(timezone.utc)
    await db_session.execute(
        update(RequestItem)
        .where(RequestItem.request_id == UUID(str(request_id)))
        .values(status=RequestItemStatus.UPLOADED.value, uploaded_at=now)
    )
    if status is not None:
        await db_session.execute(
            update(DocumentRequest)
            .where(DocumentRequest.id == UUID(str(request_id)))
            .values(status=status)
        )
    await db_session.commit()


# ------------------------------------------------------------------------- creating


async def test_create_request_from_template(api_client, db_session):
    firm, user, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id, name="Dana Whitfield")
    template = await make_template(db_session, firm.id)
    due = future_due(10)

    data = await post_request(
        api_client,
        headers,
        client_id=client.id,
        title="November 2026 close",
        template_id=template.id,
        period_label="Nov 2026",
        due_date=due,
        items=None,
    )

    assert data["status"] == "draft"
    assert data["sent_at"] is None
    assert data["completed_at"] is None
    assert data["client_id"] == str(client.id)
    assert data["client_name"] == "Dana Whitfield"
    assert data["firm_id"] == str(firm.id)
    assert data["template_id"] == str(template.id)
    assert data["title"] == "November 2026 close"
    assert data["period_label"] == "Nov 2026"
    assert data["due_date"] == due.isoformat()

    assert [item["label"] for item in data["items"]] == ["Bank statements", "Payroll report"]
    assert [item["position"] for item in data["items"]] == [0, 1]
    assert [item["description"] for item in data["items"]] == ["All pages, PDF", None]
    assert [item["required"] for item in data["items"]] == [True, False]
    assert all(item["status"] == "pending" for item in data["items"])
    assert all(item["uploads"] == [] for item in data["items"])
    assert all(item["review_note"] is None for item in data["items"])
    assert data["progress"] == {
        "total": 2,
        "approved": 0,
        "uploaded": 0,
        "pending": 2,
        "changes_requested": 0,
    }

    audits = await get_audits(db_session, firm_id=firm.id, action="request.created")
    assert len(audits) == 1
    assert audits[0].entity_type == "document_request"
    assert audits[0].entity_id == UUID(data["id"])
    assert audits[0].actor_user_id == user.id
    assert audits[0].actor_type == "user"

    # The template copy is independent of the template itself.
    stored = await get_items(db_session, data["id"])
    assert len(stored) == 2
    assert all(item.status == "pending" for item in stored)


async def test_create_request_with_custom_items(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)

    custom = [
        {"label": "Q4 invoices", "description": "PDF export", "required": True},
        {"label": "Bank reconciliations", "description": None, "required": False},
        {"label": "Debt schedule", "required": False},
    ]
    data = await post_request(
        api_client, headers, client_id=client.id, title="Custom close", items=custom
    )
    assert data["template_id"] is None
    assert [item["label"] for item in data["items"]] == [
        "Q4 invoices",
        "Bank reconciliations",
        "Debt schedule",
    ]
    assert [item["required"] for item in data["items"]] == [True, False, False]
    assert data["items"][1]["description"] is None
    assert data["progress"]["total"] == 3
    assert data["progress"]["pending"] == 3

    # Non-empty custom items win over a template.
    template = await make_template(db_session, firm.id)
    data2 = await post_request(
        api_client,
        headers,
        client_id=client.id,
        title="Override close",
        template_id=template.id,
        items=[{"label": "Only custom"}],
    )
    assert [item["label"] for item in data2["items"]] == ["Only custom"]
    assert data2["template_id"] == str(template.id)

    # Explicit empty items with a template falls back to the template's items.
    data3 = await post_request(
        api_client,
        headers,
        client_id=client.id,
        title="Template fallback",
        template_id=template.id,
        items=[],
    )
    assert [item["label"] for item in data3["items"]] == ["Bank statements", "Payroll report"]


async def test_create_request_requires_item_source(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)

    body = {"client_id": str(client.id), "title": "Nothing to collect"}
    response = await api_client.post("/requests", json=body, headers=headers)
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"

    response = await api_client.post(
        "/requests", json={**body, "items": []}, headers=headers
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"

    requests = list(await db_session.scalars(select(DocumentRequest)))
    assert requests == []
    assert await get_audits(db_session, firm_id=firm.id, action="request.created") == []


async def test_create_request_cross_firm_references_404(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    other_firm, _, other_headers = await make_firm_user(db_session)
    own_client = await make_client(db_session, firm.id)
    other_client = await make_client(db_session, other_firm.id)
    other_template = await make_template(db_session, other_firm.id)

    r1 = await api_client.post(
        "/requests",
        json={
            "client_id": str(other_client.id),
            "title": "Foreign client",
            "items": [{"label": "Doc"}],
        },
        headers=headers,
    )
    assert r1.status_code == 404
    assert r1.json()["code"] == "not_found"

    r2 = await api_client.post(
        "/requests",
        json={
            "client_id": str(own_client.id),
            "template_id": str(other_template.id),
            "title": "Foreign template",
        },
        headers=headers,
    )
    assert r2.status_code == 404
    assert r2.json()["code"] == "not_found"

    r3 = await api_client.post(
        "/requests",
        json={
            "client_id": str(uuid.uuid4()),
            "title": "Missing client",
            "items": [{"label": "Doc"}],
        },
        headers=headers,
    )
    assert r3.status_code == 404

    r4 = await api_client.post(
        "/requests",
        json={
            "client_id": str(own_client.id),
            "template_id": str(uuid.uuid4()),
            "title": "Missing template",
        },
        headers=headers,
    )
    assert r4.status_code == 404

    # The other firm's own client cannot be used through the first firm's headers.
    assert await db_session.scalar(select(DocumentRequest)) is None
    own_ok = await post_request(api_client, other_headers, client_id=other_client.id)
    assert own_ok["status"] == "draft"


# ----------------------------------------------------------------- listing/getting


async def test_list_requests_ordering_filters_and_pagination(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    other_firm, _, other_headers = await make_firm_user(db_session)
    c1 = await make_client(db_session, firm.id, name="Alpha Co")
    c2 = await make_client(db_session, firm.id, name="Beta Co")
    oc = await make_client(db_session, other_firm.id)

    now = datetime.now(timezone.utc)
    t1 = now - timedelta(days=3)
    t2 = now - timedelta(days=2)
    t3 = now - timedelta(days=1)

    r1 = DocumentRequest(
        firm_id=firm.id, client_id=c1.id, title="Draft one",
        status="draft", created_at=t1,
    )
    r2 = DocumentRequest(
        firm_id=firm.id, client_id=c1.id, title="Sent one",
        status="sent", created_at=t2,
    )
    r3 = DocumentRequest(
        firm_id=firm.id, client_id=c2.id, title="Sent two",
        status="sent", created_at=t3,
    )
    r4 = DocumentRequest(
        firm_id=firm.id, client_id=c2.id, title="Complete two",
        status="complete", created_at=t3,
    )
    foreign = DocumentRequest(
        firm_id=other_firm.id, client_id=oc.id, title="Foreign",
        status="sent", created_at=now,
    )
    db_session.add_all([r1, r2, r3, r4, foreign])
    await db_session.flush()

    item = RequestItem(
        request_id=r2.id, label="Bank statements", position=0, required=True,
        status="uploaded", uploaded_at=now,
    )
    db_session.add(item)
    await db_session.flush()
    db_session.add(
        Upload(
            firm_id=firm.id,
            client_id=c1.id,
            request_id=r2.id,
            request_item_id=item.id,
            original_filename="statements.pdf",
            stored_name="stored.pdf",
            storage_path=f"{firm.id}/stored.pdf",
            content_type="application/pdf",
            size_bytes=1234,
            sha256="0" * 64,
            uploader_name="Dana",
        )
    )
    await db_session.commit()

    response = await api_client.get("/requests", headers=headers)
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 4

    expected = sorted(
        [r1, r2, r3, r4],
        key=lambda row: (row.created_at, str(row.id)),
        reverse=True,
    )
    assert [item["id"] for item in body["items"]] == [str(row.id) for row in expected]

    sent_one = next(item for item in body["items"] if item["id"] == str(r2.id))
    assert sent_one["client_name"] == "Alpha Co"
    assert sent_one["items"][0]["uploads"][0]["original_filename"] == "statements.pdf"
    assert sent_one["progress"] == {
        "total": 1,
        "approved": 0,
        "uploaded": 1,
        "pending": 0,
        "changes_requested": 0,
    }

    # Filter by client.
    response = await api_client.get(
        "/requests", params={"client_id": str(c1.id)}, headers=headers
    )
    assert response.status_code == 200
    assert response.json()["total"] == 2
    assert {item["id"] for item in response.json()["items"]} == {str(r1.id), str(r2.id)}

    # Filter by status.
    response = await api_client.get(
        "/requests", params={"status": "sent"}, headers=headers
    )
    assert response.status_code == 200
    sent_ids = [item["id"] for item in response.json()["items"]]
    assert set(sent_ids) == {str(r2.id), str(r3.id)}
    # r3 is newer than r2.
    assert sent_ids == [str(r3.id), str(r2.id)]

    # Both filters AND together.
    response = await api_client.get(
        "/requests",
        params={"client_id": str(c2.id), "status": "sent"},
        headers=headers,
    )
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["id"] == str(r3.id)

    # Pagination keeps total.
    all_ids = [item["id"] for item in body["items"]]
    response = await api_client.get(
        "/requests", params={"limit": 2, "offset": 0}, headers=headers
    )
    assert response.json()["total"] == 4
    assert [item["id"] for item in response.json()["items"]] == all_ids[:2]
    response = await api_client.get(
        "/requests", params={"limit": 2, "offset": 2}, headers=headers
    )
    assert response.json()["total"] == 4
    assert [item["id"] for item in response.json()["items"]] == all_ids[2:]
    response = await api_client.get(
        "/requests", params={"limit": 1, "offset": 50}, headers=headers
    )
    assert response.json()["total"] == 4
    assert response.json()["items"] == []

    # Validation.
    for params in (
        {"limit": 0},
        {"limit": 201},
        {"offset": -1},
        {"status": "bogus"},
        {"client_id": "not-a-uuid"},
    ):
        bad = await api_client.get("/requests", params=params, headers=headers)
        assert bad.status_code == 422, params
    bad_status = await api_client.get(
        "/requests", params={"status": "bogus"}, headers=headers
    )
    assert bad_status.json()["code"] == "validation_error"

    # Tenant isolation: the other firm only sees its own request.
    response = await api_client.get("/requests", headers=other_headers)
    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["id"] == str(foreign.id)


async def test_get_request_and_tenant_isolation(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    other_firm, _, other_headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    created = await post_request(api_client, headers, client_id=client.id, title="Own request")

    response = await api_client.get(f"/requests/{created['id']}", headers=headers)
    assert response.status_code == 200
    assert response.json()["id"] == created["id"]
    assert response.json()["title"] == "Own request"

    response = await api_client.get(f"/requests/{created['id']}", headers=other_headers)
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"

    response = await api_client.get(f"/requests/{uuid.uuid4()}", headers=headers)
    assert response.status_code == 404

    response = await api_client.get("/requests")
    assert response.status_code == 401

    # Invalid UUID is a validation error, not a 404.
    response = await api_client.get("/requests/not-a-uuid", headers=headers)
    assert response.status_code == 422


# ------------------------------------------------------------------------- patching


async def test_patch_request_fields_clear_and_closed_conflict(api_client, db_session):
    firm, user, headers = await make_firm_user(db_session)
    _, _, other_headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    due = future_due(10)
    created = await post_request(
        api_client,
        headers,
        client_id=client.id,
        title="Original",
        period_label="Nov 2026",
        due_date=due,
    )
    request_id = created["id"]

    response = await api_client.patch(
        f"/requests/{request_id}", json={"title": "Renamed"}, headers=headers
    )
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Renamed"
    assert data["period_label"] == "Nov 2026"
    assert data["due_date"] == due.isoformat()
    assert data["status"] == "draft"
    updates = await get_audits(db_session, firm_id=firm.id, action="request.updated")
    assert len(updates) == 1
    assert updates[0].entity_id == UUID(request_id)
    assert updates[0].actor_user_id == user.id

    # Draft due-date edits never schedule reminders.
    assert await get_reminders(db_session, request_id) == []

    # null clears nullable fields.
    response = await api_client.patch(
        f"/requests/{request_id}",
        json={"period_label": None, "due_date": None},
        headers=headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Renamed"
    assert data["period_label"] is None
    assert data["due_date"] is None

    # Cross-firm patch is a 404.
    response = await api_client.patch(
        f"/requests/{request_id}", json={"title": "Hijacked"}, headers=other_headers
    )
    assert response.status_code == 404

    # Closed requests cannot be edited.
    for closed_status in ("complete", "cancelled"):
        await db_session.execute(
            update(DocumentRequest)
            .where(DocumentRequest.id == UUID(request_id))
            .values(status=closed_status)
        )
        await db_session.commit()
        response = await api_client.patch(
            f"/requests/{request_id}", json={"title": "Nope"}, headers=headers
        )
        assert response.status_code == 409
        assert response.json()["code"] == "conflict"


async def test_patch_due_date_reschedules_reminders_for_open_request(api_client, db_session):
    firm, user, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    due1 = future_due(10)
    due2 = future_due(20)
    created = await post_request(
        api_client, headers, client_id=client.id, title="Open request", due_date=due1
    )
    request_id = created["id"]

    send = await api_client.post(f"/requests/{request_id}/send", headers=headers)
    assert send.status_code == 200

    initial = await get_reminders(db_session, request_id)
    assert len(initial) == 2
    assert [r.status for r in initial] == ["scheduled", "scheduled"]
    assert [(r.kind, r.scheduled_for) for r in initial] == expected_schedule(due1)
    initial_ids = {r.id for r in initial}

    # Changing the due date cancels the old scheduled reminders and creates new ones.
    response = await api_client.patch(
        f"/requests/{request_id}",
        json={"due_date": due2.isoformat()},
        headers=headers,
    )
    assert response.status_code == 200
    assert response.json()["due_date"] == due2.isoformat()

    reminders = await get_reminders(db_session, request_id)
    assert len(reminders) == 4
    old = [r for r in reminders if r.id in initial_ids]
    new = [r for r in reminders if r.id not in initial_ids]
    assert all(r.status == "cancelled" for r in old)
    assert all(r.status == "scheduled" for r in new)
    assert [(r.kind, r.scheduled_for) for r in new] == expected_schedule(due2)

    # Patching the same due date does not reschedule.
    new_ids = {r.id for r in new}
    response = await api_client.patch(
        f"/requests/{request_id}",
        json={"due_date": due2.isoformat()},
        headers=headers,
    )
    assert response.status_code == 200
    reminders = await get_reminders(db_session, request_id)
    assert len(reminders) == 4
    assert {r.id for r in reminders if r.status == "scheduled"} == new_ids

    # Clearing the due date cancels scheduled reminders and schedules none.
    response = await api_client.patch(
        f"/requests/{request_id}", json={"due_date": None}, headers=headers
    )
    assert response.status_code == 200
    assert response.json()["due_date"] is None
    reminders = await get_reminders(db_session, request_id)
    assert all(r.status == "cancelled" for r in reminders)
    assert len(reminders) == 4

    # Setting a due date again reschedules from the new date.
    due3 = future_due(15)
    response = await api_client.patch(
        f"/requests/{request_id}",
        json={"due_date": due3.isoformat()},
        headers=headers,
    )
    assert response.status_code == 200
    reminders = await get_reminders(db_session, request_id)
    scheduled = [r for r in reminders if r.status == "scheduled"]
    assert [(r.kind, r.scheduled_for) for r in scheduled] == expected_schedule(due3)


async def test_patch_due_date_does_not_schedule_without_client_email(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id, contact_email=None)
    request = DocumentRequest(
        firm_id=firm.id, client_id=client.id, title="No email request",
        status="sent", due_date=future_due(10),
        sent_at=datetime.now(timezone.utc),
    )
    db_session.add(request)
    await db_session.commit()

    response = await api_client.patch(
        f"/requests/{request.id}",
        json={"due_date": future_due(25).isoformat()},
        headers=headers,
    )
    assert response.status_code == 200
    assert await get_reminders(db_session, request.id) == []


# ------------------------------------------------------------------------ deleting


async def test_delete_draft_only_and_removes_files_and_children(
    api_client, db_session, upload_root
):
    firm, user, headers = await make_firm_user(db_session)
    _, _, other_headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    created = await post_request(
        api_client, headers, client_id=client.id, title="Draft to delete"
    )
    request_id = created["id"]
    item_id = created["items"][0]["id"]

    upload_file = UploadFile(
        file=io.BytesIO(b"%PDF-1.4 fake content"),
        filename="bank-statement.pdf",
        headers=Headers({"content-type": "application/pdf"}),
    )
    stored = await store_upload(
        upload_file,
        firm_id=firm.id,
        request_id=UUID(request_id),
        item_id=UUID(item_id),
    )
    stored_file = resolve_stored_path(stored.storage_path)
    assert stored_file.exists()
    upload = Upload(
        firm_id=firm.id,
        client_id=client.id,
        request_id=UUID(request_id),
        request_item_id=UUID(item_id),
        original_filename=stored.original_filename,
        stored_name=stored.stored_name,
        storage_path=stored.storage_path,
        content_type=stored.content_type,
        size_bytes=stored.size_bytes,
        sha256=stored.sha256,
        uploader_name="Dana",
    )
    token = UploadToken(
        firm_id=firm.id,
        client_id=client.id,
        request_id=UUID(request_id),
        token_hash=hash_token(f"raw-{uuid.uuid4().hex}"),
        expires_at=datetime.now(timezone.utc) + timedelta(days=1),
    )
    reminder = Reminder(
        firm_id=firm.id,
        request_id=UUID(request_id),
        recipient_email=client.contact_email,
        kind="before_due",
        scheduled_for=datetime.now(timezone.utc) + timedelta(days=2),
        status="scheduled",
    )
    db_session.add_all([upload, token, reminder])
    await db_session.commit()

    # Tenant isolation: another firm cannot delete it.
    response = await api_client.delete(f"/requests/{request_id}", headers=other_headers)
    assert response.status_code == 404

    response = await api_client.delete(f"/requests/{request_id}", headers=headers)
    assert response.status_code == 204
    assert response.content == b""

    assert await get_request_obj(db_session, request_id) is None
    assert (
        await db_session.scalar(
            select(Upload).where(Upload.request_id == UUID(request_id))
        )
        is None
    )
    assert (
        await db_session.scalar(
            select(UploadToken).where(UploadToken.request_id == UUID(request_id))
        )
        is None
    )
    assert (
        await db_session.scalar(
            select(Reminder).where(Reminder.request_id == UUID(request_id))
        )
        is None
    )
    assert not stored_file.exists()

    audits = await get_audits(db_session, firm_id=firm.id, action="request.deleted")
    assert len(audits) == 1
    assert audits[0].entity_type == "document_request"
    assert audits[0].entity_id == UUID(request_id)
    assert audits[0].actor_user_id == user.id
    assert audits[0].details == {"title": "Draft to delete"}

    # Non-draft requests cannot be deleted.
    sent = await post_request(api_client, headers, client_id=client.id, title="Sent request")
    response = await api_client.post(f"/requests/{sent['id']}/send", headers=headers)
    assert response.status_code == 200
    response = await api_client.delete(f"/requests/{sent['id']}", headers=headers)
    assert response.status_code == 409
    assert response.json()["code"] == "conflict"
    assert await get_request_obj(db_session, sent["id"]) is not None

    cancelled = await post_request(
        api_client, headers, client_id=client.id, title="Cancelled request"
    )
    await db_session.execute(
        update(DocumentRequest)
        .where(DocumentRequest.id == UUID(cancelled["id"]))
        .values(status="cancelled")
    )
    await db_session.commit()
    response = await api_client.delete(f"/requests/{cancelled['id']}", headers=headers)
    assert response.status_code == 409


# --------------------------------------------------------------------- send flow


async def test_send_request_flow(api_client, db_session):
    firm, user, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id, name="Dana Whitfield")
    due = future_due(10)
    items = [
        {"label": "Bank statements", "required": True},
        {"label": "Payroll report", "required": False},
    ]
    created = await post_request(
        api_client,
        headers,
        client_id=client.id,
        title="November 2026 close",
        period_label="Nov 2026",
        due_date=due,
        items=items,
    )
    request_id = created["id"]

    assert await get_tokens(db_session, request_id) == []
    assert await get_reminders(db_session, request_id) == []

    response = await api_client.post(f"/requests/{request_id}/send", headers=headers)
    assert response.status_code == 200, response.text
    body = response.json()

    assert body["request"]["id"] == request_id
    assert body["request"]["status"] == "sent"
    assert body["request"]["sent_at"] is not None
    assert body["request"]["completed_at"] is None
    assert len(body["request"]["items"]) == 2
    assert body["request"]["progress"]["pending"] == 2

    upload_url = body["upload_url"]
    assert upload_url.startswith(settings.frontend_url.rstrip("/") + "/upload#")
    raw_token = upload_url.rsplit("#", 1)[-1]
    assert len(raw_token) > 20
    expires_at = datetime.fromisoformat(body["expires_at"])

    # Token row stores only the hash and is active.
    tokens = await get_tokens(db_session, request_id)
    assert len(tokens) == 1
    token = tokens[0]
    assert token.token_hash == hash_token(raw_token)
    assert token.token_hash != raw_token
    assert token.firm_id == firm.id
    assert token.client_id == client.id
    assert token.revoked_at is None
    assert token.expires_at == expires_at
    assert expires_at > datetime.now(timezone.utc)
    resolved = await resolve_active_token(db_session, raw_token)
    assert resolved.id == token.id

    # Magic-link email queued in the outbox.
    emails = await get_emails(db_session, request_id)
    assert len(emails) == 1
    email = emails[0]
    assert email.kind == "magic_link"
    assert email.to_email == client.contact_email
    assert email.firm_id == firm.id
    assert email.related_type == "document_request"
    assert email.related_id == UUID(request_id)
    assert email.sent_at is None
    assert "November 2026 close" in email.subject
    assert upload_url in email.body
    assert "/upload#" in email.body
    assert f"/upload/{raw_token}" not in email.body
    assert "Outstanding documents to upload: 2" in email.body

    # Reminders scheduled in the future from the due date.
    reminders = await get_reminders(db_session, request_id)
    assert [(r.kind, r.status, r.scheduled_for) for r in reminders] == [
        (kind, "scheduled", when) for kind, when in expected_schedule(due)
    ]
    assert all(r.recipient_email == client.contact_email for r in reminders)
    assert all(r.scheduled_for > datetime.now(timezone.utc) for r in reminders)

    audits = await get_audits(db_session, firm_id=firm.id, action="request.sent")
    assert len(audits) == 1
    assert audits[0].entity_type == "document_request"
    assert audits[0].entity_id == UUID(request_id)
    assert audits[0].actor_user_id == user.id
    assert audits[0].actor_type == "user"
    assert audits[0].details == {"resend": False}


async def test_send_request_validation_and_closed_conflicts(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    no_email_client = await make_client(db_session, firm.id, contact_email=None)

    created = await post_request(
        api_client, headers, client_id=no_email_client.id, title="No email"
    )
    response = await api_client.post(f"/requests/{created['id']}/send", headers=headers)
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"
    assert response.json()["detail"] == "Client has no contact email."
    assert (await get_request_obj(db_session, created["id"])).status == "draft"
    assert await get_tokens(db_session, created["id"]) == []
    assert await get_emails(db_session, created["id"]) == []

    # A request with no items (only reachable by direct insert) cannot be sent.
    email_client = await make_client(db_session, firm.id)
    empty_request = DocumentRequest(
        firm_id=firm.id, client_id=email_client.id, title="No items", status="draft"
    )
    db_session.add(empty_request)
    await db_session.commit()
    response = await api_client.post(f"/requests/{empty_request.id}/send", headers=headers)
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"
    assert (await get_request_obj(db_session, empty_request.id)).status == "draft"

    # Closed requests return 409.
    for closed_status in ("complete", "cancelled"):
        created = await post_request(
            api_client, headers, client_id=email_client.id, title=f"Closed {closed_status}"
        )
        await db_session.execute(
            update(DocumentRequest)
            .where(DocumentRequest.id == UUID(created["id"]))
            .values(status=closed_status)
        )
        await db_session.commit()
        response = await api_client.post(f"/requests/{created['id']}/send", headers=headers)
        assert response.status_code == 409
        assert response.json()["code"] == "conflict"

    # Cross-firm / unknown request is a 404.
    _, _, other_headers = await make_firm_user(db_session)
    created = await post_request(
        api_client, headers, client_id=email_client.id, title="Own"
    )
    response = await api_client.post(f"/requests/{created['id']}/send", headers=other_headers)
    assert response.status_code == 404
    response = await api_client.post(f"/requests/{uuid.uuid4()}/send", headers=headers)
    assert response.status_code == 404


async def test_resend_revokes_old_token_keeps_sent_at_and_audits(api_client, db_session):
    firm, user, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    due = future_due(10)
    created = await post_request(
        api_client, headers, client_id=client.id, title="Resend me", due_date=due
    )
    request_id = created["id"]

    first = await api_client.post(f"/requests/{request_id}/send", headers=headers)
    assert first.status_code == 200
    first_body = first.json()
    first_sent_at = first_body["request"]["sent_at"]
    raw1 = first_body["upload_url"].rsplit("#", 1)[-1]

    second = await api_client.post(f"/requests/{request_id}/send", headers=headers)
    assert second.status_code == 200
    second_body = second.json()
    assert second_body["request"]["status"] == "sent"
    assert second_body["request"]["sent_at"] == first_sent_at
    raw2 = second_body["upload_url"].rsplit("#", 1)[-1]
    assert raw2 != raw1

    tokens = await get_tokens(db_session, request_id)
    assert len(tokens) == 2
    old_token, new_token = tokens
    assert old_token.token_hash == hash_token(raw1)
    assert old_token.revoked_at is not None
    assert new_token.token_hash == hash_token(raw2)
    assert new_token.revoked_at is None

    with pytest.raises(GoneError):
        await resolve_active_token(db_session, raw1)
    assert (await resolve_active_token(db_session, raw2)).id == new_token.id

    emails = await get_emails(db_session, request_id)
    assert len(emails) == 2
    assert [e.kind for e in emails] == ["magic_link", "magic_link"]
    assert second_body["upload_url"] in emails[-1].body

    # Old scheduled reminders are cancelled; fresh ones are scheduled.
    reminders = await get_reminders(db_session, request_id)
    assert len(reminders) == 4
    cancelled = [r for r in reminders if r.status == "cancelled"]
    scheduled = [r for r in reminders if r.status == "scheduled"]
    assert len(cancelled) == 2
    assert len(scheduled) == 2
    assert [(r.kind, r.scheduled_for) for r in scheduled] == expected_schedule(due)

    audits = await get_audits(db_session, firm_id=firm.id, action="request.sent")
    assert len(audits) == 2
    assert sorted(a.details["resend"] for a in audits) == [False, True]

    # Re-sending an in-progress request keeps its status and original sent_at.
    await db_session.execute(
        update(DocumentRequest)
        .where(DocumentRequest.id == UUID(request_id))
        .values(status="in_progress")
    )
    await db_session.commit()
    third = await api_client.post(f"/requests/{request_id}/send", headers=headers)
    assert third.status_code == 200
    third_body = third.json()
    assert third_body["request"]["status"] == "in_progress"
    assert third_body["request"]["sent_at"] == first_sent_at
    raw3 = third_body["upload_url"].rsplit("#", 1)[-1]
    assert len({raw1, raw2, raw3}) == 3

    tokens = await get_tokens(db_session, request_id)
    assert len(tokens) == 3
    assert [t.revoked_at is None for t in tokens] == [False, False, True]
    with pytest.raises(GoneError):
        await resolve_active_token(db_session, raw2)
    assert (await resolve_active_token(db_session, raw3)).id == tokens[2].id

    audits = await get_audits(db_session, firm_id=firm.id, action="request.sent")
    assert len(audits) == 3
    assert [a.details["resend"] for a in audits].count(True) == 2
    assert all(a.actor_user_id == user.id for a in audits)


# ----------------------------------------------------------------- item approval


async def test_approve_item_and_complete_request(api_client, db_session):
    firm, user, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    due = future_due(10)
    created = await post_request(
        api_client,
        headers,
        client_id=client.id,
        title="Approve me",
        due_date=due,
        items=[{"label": "Doc A"}, {"label": "Doc B"}],
    )
    request_id = created["id"]
    item_a = created["items"][0]["id"]
    item_b = created["items"][1]["id"]

    send = await api_client.post(f"/requests/{request_id}/send", headers=headers)
    assert send.status_code == 200

    await mark_items_uploaded(db_session, request_id)
    await db_session.execute(
        update(RequestItem)
        .where(RequestItem.id == UUID(item_a))
        .values(review_note="Looks good")
    )
    await db_session.commit()

    response = await api_client.post(
        f"/requests/{request_id}/items/{item_a}/approve", headers=headers
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "in_progress"
    assert data["completed_at"] is None
    assert data["progress"] == {
        "total": 2,
        "approved": 1,
        "uploaded": 1,
        "pending": 0,
        "changes_requested": 0,
    }
    first = next(i for i in data["items"] if i["id"] == item_a)
    assert first["status"] == "approved"
    assert first["approved_at"] is not None
    assert first["review_note"] == "Looks good"
    second = next(i for i in data["items"] if i["id"] == item_b)
    assert second["status"] == "uploaded"

    item_audits = await get_audits(
        db_session, firm_id=firm.id, action="request_item.approved"
    )
    assert len(item_audits) == 1
    assert item_audits[0].entity_type == "request_item"
    assert item_audits[0].entity_id == UUID(item_a)
    assert item_audits[0].actor_user_id == user.id
    assert item_audits[0].details == {"request_id": request_id}
    assert (
        await get_audits(db_session, firm_id=firm.id, action="request.completed") == []
    )
    # Not complete yet: reminders stay scheduled.
    reminders = await get_reminders(db_session, request_id)
    assert [r.status for r in reminders] == ["scheduled", "scheduled"]

    response = await api_client.post(
        f"/requests/{request_id}/items/{item_b}/approve", headers=headers
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "complete"
    assert data["completed_at"] is not None
    assert data["progress"]["approved"] == 2
    assert data["progress"]["total"] == 2
    assert all(i["status"] == "approved" for i in data["items"])

    # Still-scheduled reminders are cancelled on completion.
    reminders = await get_reminders(db_session, request_id)
    assert len(reminders) == 2
    assert all(r.status == "cancelled" for r in reminders)

    all_approved = await get_audits(
        db_session, firm_id=firm.id, action="request_item.approved"
    )
    assert {a.entity_id for a in all_approved} == {UUID(item_a), UUID(item_b)}
    completed = await get_audits(
        db_session, firm_id=firm.id, action="request.completed"
    )
    assert len(completed) == 1
    assert completed[0].entity_type == "document_request"
    assert completed[0].entity_id == UUID(request_id)
    assert completed[0].actor_user_id == user.id

    # Approving an already approved item conflicts.
    response = await api_client.post(
        f"/requests/{request_id}/items/{item_b}/approve", headers=headers
    )
    assert response.status_code == 409
    assert response.json()["code"] == "conflict"


async def test_approve_invalid_transitions_and_lookup(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    other_firm, _, other_headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    other_client = await make_client(db_session, other_firm.id)

    # Draft request -> 409 even when the item is uploaded.
    draft = await post_request(
        api_client, headers, client_id=client.id, title="Draft",
        items=[{"label": "Doc"}],
    )
    draft_item = draft["items"][0]["id"]
    await mark_items_uploaded(db_session, draft["id"], status=None)
    response = await api_client.post(
        f"/requests/{draft['id']}/items/{draft_item}/approve", headers=headers
    )
    assert response.status_code == 409

    # Sent request with items in various statuses.
    request = await post_request(
        api_client,
        headers,
        client_id=client.id,
        title="Mixed",
        items=[{"label": "Pending"}, {"label": "Uploaded"}, {"label": "Approved"}, {"label": "Changes"}],
    )
    request_id = request["id"]
    ids = [item["id"] for item in request["items"]]
    now = datetime.now(timezone.utc)
    await db_session.execute(
        update(DocumentRequest)
        .where(DocumentRequest.id == UUID(request_id))
        .values(status="sent")
    )
    for item_id, status in zip(
        ids, ["pending", "uploaded", "approved", "changes_requested"]
    ):
        await db_session.execute(
            update(RequestItem)
            .where(RequestItem.id == UUID(item_id))
            .values(
                status=status,
                approved_at=now if status == "approved" else None,
                uploaded_at=now if status in ("uploaded", "approved") else None,
            )
        )
    await db_session.commit()

    for invalid_id in (ids[0], ids[2], ids[3]):
        response = await api_client.post(
            f"/requests/{request_id}/items/{invalid_id}/approve", headers=headers
        )
        assert response.status_code == 409, invalid_id

    # Cancelled request -> 409 even for an uploaded item.
    await db_session.execute(
        update(DocumentRequest)
        .where(DocumentRequest.id == UUID(request_id))
        .values(status="cancelled")
    )
    await db_session.commit()
    response = await api_client.post(
        f"/requests/{request_id}/items/{ids[1]}/approve", headers=headers
    )
    assert response.status_code == 409

    # Item must belong to the request in the path.
    other_request = await post_request(
        api_client, headers, client_id=client.id, title="Other"
    )
    response = await api_client.post(
        f"/requests/{request_id}/items/{other_request['items'][0]['id']}/approve",
        headers=headers,
    )
    assert response.status_code == 404
    response = await api_client.post(
        f"/requests/{request_id}/items/{uuid.uuid4()}/approve", headers=headers
    )
    assert response.status_code == 404
    response = await api_client.post(
        f"/requests/{request_id}/items/{ids[1]}/approve", headers=other_headers
    )
    assert response.status_code == 404

    # Another firm's request is not found even with valid-looking ids.
    foreign = await post_request(
        api_client, other_headers, client_id=other_client.id, title="Foreign"
    )
    response = await api_client.post(
        f"/requests/{foreign['id']}/items/{foreign['items'][0]['id']}/approve",
        headers=headers,
    )
    assert response.status_code == 404


# --------------------------------------------------------------- request changes


async def test_request_changes_from_uploaded_and_approved(api_client, db_session):
    firm, user, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    due = future_due(10)
    created = await post_request(
        api_client,
        headers,
        client_id=client.id,
        title="Changes please",
        due_date=due,
        items=[{"label": "Doc A"}, {"label": "Doc B"}],
    )
    request_id = created["id"]
    item_a = created["items"][0]["id"]
    item_b = created["items"][1]["id"]
    send = await api_client.post(f"/requests/{request_id}/send", headers=headers)
    assert send.status_code == 200
    initial_reminders = {r.id for r in await get_reminders(db_session, request_id)}

    await mark_items_uploaded(db_session, request_id, status="sent")

    response = await api_client.post(
        f"/requests/{request_id}/items/{item_a}/request-changes",
        json={"note": "Please re-upload page 2"},
        headers=headers,
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "in_progress"
    assert data["completed_at"] is None
    item_a_out = next(i for i in data["items"] if i["id"] == item_a)
    assert item_a_out["status"] == "changes_requested"
    assert item_a_out["review_note"] == "Please re-upload page 2"
    assert item_a_out["approved_at"] is None
    assert data["progress"]["changes_requested"] == 1
    assert data["progress"]["uploaded"] == 1

    audits = await get_audits(
        db_session, firm_id=firm.id, action="request_item.changes_requested"
    )
    assert len(audits) == 1
    assert audits[0].entity_type == "request_item"
    assert audits[0].entity_id == UUID(item_a)
    assert audits[0].actor_user_id == user.id
    assert audits[0].details == {
        "request_id": request_id,
        "note": "Please re-upload page 2",
    }

    # Due date + client email -> reminders are rescheduled.
    reminders = await get_reminders(db_session, request_id)
    assert len(reminders) == 4
    old = [r for r in reminders if r.id in initial_reminders]
    new = [r for r in reminders if r.id not in initial_reminders]
    assert all(r.status == "cancelled" for r in old)
    assert [(r.kind, r.scheduled_for) for r in new if r.status == "scheduled"] == (
        expected_schedule(due)
    )

    # Approve item B (uploaded), then request changes on the approved item with no body.
    approve = await api_client.post(
        f"/requests/{request_id}/items/{item_b}/approve", headers=headers
    )
    assert approve.status_code == 200
    response = await api_client.post(
        f"/requests/{request_id}/items/{item_b}/request-changes", headers=headers
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "in_progress"
    item_b_out = next(i for i in data["items"] if i["id"] == item_b)
    assert item_b_out["status"] == "changes_requested"
    assert item_b_out["review_note"] is None
    assert item_b_out["approved_at"] is None

    audits = await get_audits(
        db_session, firm_id=firm.id, action="request_item.changes_requested"
    )
    assert len(audits) == 2
    assert audits[-1].entity_id == UUID(item_b)
    assert audits[-1].details == {"request_id": request_id, "note": None}


async def test_request_changes_reopens_complete_and_reschedules(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    due = future_due(10)
    created = await post_request(
        api_client,
        headers,
        client_id=client.id,
        title="Reopen me",
        due_date=due,
        items=[{"label": "Only doc"}],
    )
    request_id = created["id"]
    item_id = created["items"][0]["id"]
    await api_client.post(f"/requests/{request_id}/send", headers=headers)
    await mark_items_uploaded(db_session, request_id)

    response = await api_client.post(
        f"/requests/{request_id}/items/{item_id}/approve", headers=headers
    )
    assert response.status_code == 200
    assert response.json()["status"] == "complete"
    assert response.json()["completed_at"] is not None
    assert all(r.status == "cancelled" for r in await get_reminders(db_session, request_id))

    response = await api_client.post(
        f"/requests/{request_id}/items/{item_id}/request-changes",
        json={"note": "Wrong year on the statement"},
        headers=headers,
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "in_progress"
    assert data["completed_at"] is None
    assert data["items"][0]["status"] == "changes_requested"
    assert data["items"][0]["review_note"] == "Wrong year on the statement"
    assert data["items"][0]["approved_at"] is None

    reminders = await get_reminders(db_session, request_id)
    assert len(reminders) == 4
    cancelled = [r for r in reminders if r.status == "cancelled"]
    scheduled = [r for r in reminders if r.status == "scheduled"]
    assert len(cancelled) == 2
    assert len(scheduled) == 2
    assert [(r.kind, r.scheduled_for) for r in scheduled] == expected_schedule(due)

    audits = await get_audits(
        db_session, firm_id=firm.id, action="request_item.changes_requested"
    )
    assert len(audits) == 1
    assert audits[0].details == {
        "request_id": request_id,
        "note": "Wrong year on the statement",
    }

    # The item is now changes_requested and cannot be changed again.
    response = await api_client.post(
        f"/requests/{request_id}/items/{item_id}/request-changes",
        json={"note": "Again"},
        headers=headers,
    )
    assert response.status_code == 409

    # Reopening a complete request without a due date schedules nothing.
    no_due = await post_request(
        api_client, headers, client_id=client.id, title="No due", items=[{"label": "Doc"}]
    )
    nd_id = no_due["id"]
    nd_item = no_due["items"][0]["id"]
    await api_client.post(f"/requests/{nd_id}/send", headers=headers)
    await mark_items_uploaded(db_session, nd_id)
    approved = await api_client.post(
        f"/requests/{nd_id}/items/{nd_item}/approve", headers=headers
    )
    assert approved.json()["status"] == "complete"
    reopened = await api_client.post(
        f"/requests/{nd_id}/items/{nd_item}/request-changes", headers=headers
    )
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "in_progress"
    assert reopened.json()["completed_at"] is None
    assert await get_reminders(db_session, nd_id) == []


async def test_request_changes_invalid_transitions_and_lookup(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    other_firm, _, other_headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    other_client = await make_client(db_session, other_firm.id)

    # Draft request -> 409 even for an uploaded item.
    draft = await post_request(
        api_client, headers, client_id=client.id, title="Draft", items=[{"label": "Doc"}]
    )
    draft_item = draft["items"][0]["id"]
    await mark_items_uploaded(db_session, draft["id"], status=None)
    response = await api_client.post(
        f"/requests/{draft['id']}/items/{draft_item}/request-changes", headers=headers
    )
    assert response.status_code == 409

    # Sent request with pending / changes_requested items -> 409.
    request = await post_request(
        api_client,
        headers,
        client_id=client.id,
        title="Sent",
        items=[{"label": "Pending"}, {"label": "Changes"}],
    )
    request_id = request["id"]
    pending_id, changes_id = [item["id"] for item in request["items"]]
    await db_session.execute(
        update(DocumentRequest)
        .where(DocumentRequest.id == UUID(request_id))
        .values(status="sent")
    )
    await db_session.execute(
        update(RequestItem)
        .where(RequestItem.id == UUID(changes_id))
        .values(status="changes_requested")
    )
    await db_session.commit()

    for invalid_id in (pending_id, changes_id):
        response = await api_client.post(
            f"/requests/{request_id}/items/{invalid_id}/request-changes",
            headers=headers,
        )
        assert response.status_code == 409, invalid_id

    # Cancelled request -> 409 even for an approved item.
    await db_session.execute(
        update(DocumentRequest)
        .where(DocumentRequest.id == UUID(request_id))
        .values(status="cancelled")
    )
    await db_session.execute(
        update(RequestItem)
        .where(RequestItem.id == UUID(changes_id))
        .values(status="approved", approved_at=datetime.now(timezone.utc))
    )
    await db_session.commit()
    response = await api_client.post(
        f"/requests/{request_id}/items/{changes_id}/request-changes", headers=headers
    )
    assert response.status_code == 409

    # Item must belong to the request; item from another request -> 404.
    other_request = await post_request(
        api_client, headers, client_id=client.id, title="Other"
    )
    response = await api_client.post(
        f"/requests/{request_id}/items/{other_request['items'][0]['id']}/request-changes",
        headers=headers,
    )
    assert response.status_code == 404
    response = await api_client.post(
        f"/requests/{request_id}/items/{uuid.uuid4()}/request-changes", headers=headers
    )
    assert response.status_code == 404
    response = await api_client.post(
        f"/requests/{request_id}/items/{changes_id}/request-changes",
        headers=other_headers,
    )
    assert response.status_code == 404

    foreign = await post_request(
        api_client, other_headers, client_id=other_client.id, title="Foreign"
    )
    response = await api_client.post(
        f"/requests/{foreign['id']}/items/{foreign['items'][0]['id']}/request-changes",
        headers=headers,
    )
    assert response.status_code == 404
