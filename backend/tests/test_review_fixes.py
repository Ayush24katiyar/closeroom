"""Regression tests for Phase-2 review fixes."""

import uuid
from datetime import date, datetime, timezone

import pytest
from sqlalchemy import func, select

from app.core.config import settings
from app.core.security import create_access_token
from app.models.audit import AuditLog
from app.models.client import Client
from app.models.firm import Firm
from app.models.request import DocumentRequest, RequestItem
from app.models.upload import Upload
from app.models.user import User
from app.services.upload_token_service import issue_upload_token


@pytest.fixture
def upload_root(tmp_path, monkeypatch):
    root = tmp_path / "uploads"
    monkeypatch.setattr(settings, "upload_dir", str(root))
    return root


async def make_firm_user(db_session):
    suffix = uuid.uuid4().hex[:8]
    firm = Firm(name=f"Firm {suffix}")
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


async def make_client(db_session, firm_id, *, contact_email=None):
    client = Client(
        firm_id=firm_id,
        name=f"Client {uuid.uuid4().hex[:8]}",
        contact_email=contact_email,
        status="active",
    )
    db_session.add(client)
    await db_session.commit()
    return client


# ----------------------------------------------------------------- ordering


async def test_request_and_public_responses_order_items_and_uploads(
    api_client, db_session, upload_root
):
    firm, _, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    request = DocumentRequest(
        firm_id=firm.id,
        client_id=client.id,
        title="Ordering",
        status="sent",
    )
    db_session.add(request)
    await db_session.flush()

    items = {}
    for position in (2, 0, 1):
        item = RequestItem(
            request_id=request.id,
            label=f"Item {position}",
            position=position,
            required=True,
            status="uploaded" if position == 0 else "pending",
        )
        db_session.add(item)
        items[position] = item
    await db_session.flush()

    newer = Upload(
        firm_id=firm.id,
        client_id=client.id,
        request_id=request.id,
        request_item_id=items[0].id,
        original_filename="newer.pdf",
        stored_name="newer.pdf",
        storage_path=f"{firm.id}/newer.pdf",
        content_type="application/pdf",
        size_bytes=2,
        sha256="b" * 64,
        created_at=datetime(2026, 12, 2, 10, 0, tzinfo=timezone.utc),
    )
    older = Upload(
        firm_id=firm.id,
        client_id=client.id,
        request_id=request.id,
        request_item_id=items[0].id,
        original_filename="older.pdf",
        stored_name="older.pdf",
        storage_path=f"{firm.id}/older.pdf",
        content_type="application/pdf",
        size_bytes=1,
        sha256="a" * 64,
        created_at=datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc),
    )
    db_session.add_all([newer, older])
    issued = await issue_upload_token(
        db_session, firm_id=firm.id, client_id=client.id, request_id=request.id
    )
    await db_session.commit()

    expected_items = [str(items[0].id), str(items[1].id), str(items[2].id)]
    expected_uploads = [str(older.id), str(newer.id)]

    response = await api_client.get(f"/requests/{request.id}", headers=headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert [item["position"] for item in body["items"]] == [0, 1, 2]
    assert [item["id"] for item in body["items"]] == expected_items
    assert [u["id"] for u in body["items"][0]["uploads"]] == expected_uploads

    public = await api_client.get(
        "/public/upload", headers={"X-Upload-Token": issued.raw_token}
    )
    assert public.status_code == 200, public.text
    public_body = public.json()
    assert [item["id"] for item in public_body["items"]] == expected_items
    assert [u["id"] for u in public_body["items"][0]["uploads"]] == expected_uploads


# ------------------------------------------------------------- registration


async def test_register_rejects_whitespace_only_firm_name(api_client):
    response = await api_client.post(
        "/auth/register",
        json={
            "firm_name": "   ",
            "full_name": "Dana Whitfield",
            "email": f"owner-{uuid.uuid4().hex[:10]}@example.com",
            "password": "correct-horse-battery",
        },
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"
    assert response.json()["detail"] == "Firm name must not be blank."


async def test_register_rejects_whitespace_only_full_name(api_client):
    response = await api_client.post(
        "/auth/register",
        json={
            "firm_name": "Bright Books",
            "full_name": "   \t  ",
            "email": f"owner-{uuid.uuid4().hex[:10]}@example.com",
            "password": "correct-horse-battery",
        },
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"
    assert response.json()["detail"] == "Full name must not be blank."


# ------------------------------------------------------------------- audit


async def test_noop_patch_writes_no_request_updated_audit(api_client, db_session):
    firm, _, headers = await make_firm_user(db_session)
    client = await make_client(db_session, firm.id)
    created = await api_client.post(
        "/requests",
        json={
            "client_id": str(client.id),
            "title": "Unchanged title",
            "due_date": date(2027, 1, 31).isoformat(),
            "items": [{"label": "Doc A"}],
        },
        headers=headers,
    )
    assert created.status_code == 201, created.text
    request_id = created.json()["id"]

    async def updated_audit_count() -> int:
        return int(
            await db_session.scalar(
                select(func.count())
                .select_from(AuditLog)
                .where(
                    AuditLog.firm_id == firm.id,
                    AuditLog.action == "request.updated",
                    AuditLog.entity_id == uuid.UUID(request_id),
                )
            )
            or 0
        )

    before = await updated_audit_count()
    response = await api_client.patch(
        f"/requests/{request_id}",
        json={"title": "Unchanged title", "due_date": "2027-01-31"},
        headers=headers,
    )
    assert response.status_code == 200
    assert response.json()["title"] == "Unchanged title"
    assert await updated_audit_count() == before


# ----------------------------------------------------------- token semantics


async def test_resend_revokes_old_link_but_manual_reminder_keeps_active_links(
    api_client, db_session, upload_root
):
    firm, _, headers = await make_firm_user(db_session)
    client = await make_client(
        db_session, firm.id, contact_email=f"client-{uuid.uuid4().hex[:8]}@example.com"
    )
    created = await api_client.post(
        "/requests",
        json={
            "client_id": str(client.id),
            "title": "Token semantics",
            "items": [{"label": "Doc A"}],
        },
        headers=headers,
    )
    assert created.status_code == 201, created.text
    request_id = created.json()["id"]

    sent = await api_client.post(f"/requests/{request_id}/send", headers=headers)
    assert sent.status_code == 200, sent.text
    raw_first = sent.json()["upload_url"].rsplit("#", 1)[-1]

    reminder = await api_client.post(f"/requests/{request_id}/reminders", headers=headers)
    assert reminder.status_code == 201, reminder.text
    page = await api_client.get(
        "/public/upload", headers={"X-Upload-Token": raw_first}
    )
    assert page.status_code == 200, page.text

    resent = await api_client.post(f"/requests/{request_id}/send", headers=headers)
    assert resent.status_code == 200, resent.text
    raw_resend = resent.json()["upload_url"].rsplit("#", 1)[-1]
    assert raw_resend != raw_first

    old = await api_client.get(
        "/public/upload", headers={"X-Upload-Token": raw_first}
    )
    assert old.status_code == 410
    assert old.json()["code"] == "gone"
    new = await api_client.get(
        "/public/upload", headers={"X-Upload-Token": raw_resend}
    )
    assert new.status_code == 200, new.text
