"""HTTP tests for the public magic-link upload endpoints (/public)."""

import uuid
from datetime import date, datetime, timedelta, timezone

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.models.audit import AuditLog
from app.models.client import Client
from app.models.firm import Firm
from app.models.request import DocumentRequest, RequestItem
from app.models.upload import Upload
from app.models.upload_token import UploadToken
from app.services.upload_token_service import issue_upload_token


@pytest.fixture
def upload_root(tmp_path, monkeypatch):
    root = tmp_path / "uploads"
    monkeypatch.setattr(settings, "upload_dir", str(root))
    return root


async def _reload(session, model, row_id):
    return await session.scalar(
        select(model).where(model.id == row_id).execution_options(populate_existing=True)
    )


async def _seed(
    session,
    *,
    request_status="sent",
    item_specs=(("W-2", "pending"), ("Bank statements", "pending")),
):
    suffix = uuid.uuid4().hex[:8]
    firm = Firm(name=f"Firm {suffix}")
    session.add(firm)
    await session.flush()
    client = Client(firm_id=firm.id, name=f"Client {suffix}")
    session.add(client)
    await session.flush()
    request = DocumentRequest(
        firm_id=firm.id,
        client_id=client.id,
        title=f"Year-end {suffix}",
        period_label="FY 2026",
        due_date=date(2027, 1, 31),
        status=request_status,
    )
    session.add(request)
    await session.flush()
    items = []
    for index, spec in enumerate(item_specs):
        label, status = spec[0], spec[1]
        review_note = spec[2] if len(spec) > 2 else None
        item = RequestItem(
            request_id=request.id,
            label=label,
            description=f"Upload {label}",
            position=index,
            required=index == 0,
            status=status,
            review_note=review_note,
        )
        session.add(item)
        items.append(item)
    await session.flush()
    issued = await issue_upload_token(
        session, firm_id=firm.id, client_id=client.id, request_id=request.id
    )
    await session.commit()
    return {
        "firm": firm,
        "client": client,
        "request": request,
        "items": items,
        "issued": issued,
    }


async def test_public_get_returns_page_mapping_and_updates_last_used_at(
    api_client, db_session, upload_root
):
    suffix = uuid.uuid4().hex[:8]
    firm = Firm(name=f"Firm {suffix}")
    db_session.add(firm)
    await db_session.flush()
    client = Client(firm_id=firm.id, name=f"Client {suffix}")
    db_session.add(client)
    await db_session.flush()
    request = DocumentRequest(
        firm_id=firm.id,
        client_id=client.id,
        title=f"Year-end {suffix}",
        period_label="Q4 2026",
        due_date=date(2027, 1, 31),
        status="sent",
    )
    db_session.add(request)
    await db_session.flush()

    second = RequestItem(
        request_id=request.id,
        label="Bank statements",
        description="All business accounts",
        position=1,
        required=False,
        status="pending",
    )
    first = RequestItem(
        request_id=request.id,
        label="W-2",
        description="Your W-2 form",
        position=0,
        required=True,
        status="uploaded",
        review_note="Looks good",
    )
    db_session.add_all([second, first])
    await db_session.flush()

    older = Upload(
        firm_id=firm.id,
        client_id=client.id,
        request_id=request.id,
        request_item_id=first.id,
        original_filename="first.pdf",
        stored_name="first.pdf",
        storage_path=f"{firm.id}/first.pdf",
        content_type="application/pdf",
        size_bytes=10,
        sha256="a" * 64,
        uploader_name="Jane",
        created_at=datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc),
    )
    newer = Upload(
        firm_id=firm.id,
        client_id=client.id,
        request_id=request.id,
        request_item_id=first.id,
        original_filename="second.pdf",
        stored_name="second.pdf",
        storage_path=f"{firm.id}/second.pdf",
        content_type="application/pdf",
        size_bytes=20,
        sha256="b" * 64,
        uploader_name=None,
        created_at=datetime(2026, 12, 2, 10, 0, tzinfo=timezone.utc),
    )
    db_session.add_all([newer, older])
    issued = await issue_upload_token(
        db_session, firm_id=firm.id, client_id=client.id, request_id=request.id
    )
    await db_session.commit()
    assert issued.token.last_used_at is None

    response = await api_client.get(f"/public/{issued.raw_token}")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["firm_name"] == firm.name
    assert body["client_name"] == client.name
    assert body["request_title"] == request.title
    assert body["period_label"] == "Q4 2026"
    assert body["due_date"] == "2027-01-31"
    assert datetime.fromisoformat(body["expires_at"]) == issued.expires_at
    assert body["is_expired"] is False
    assert body["can_upload"] is True
    assert body["request_status"] == "sent"

    assert [item["id"] for item in body["items"]] == [str(first.id), str(second.id)]
    first_out, second_out = body["items"]
    assert first_out["label"] == "W-2"
    assert first_out["description"] == "Your W-2 form"
    assert first_out["required"] is True
    assert first_out["status"] == "uploaded"
    assert first_out["review_note"] == "Looks good"
    assert [u["id"] for u in first_out["uploads"]] == [str(older.id), str(newer.id)]
    first_upload = first_out["uploads"][0]
    assert {key: value for key, value in first_upload.items() if key != "created_at"} == {
        "id": str(older.id),
        "request_item_id": str(first.id),
        "request_id": str(request.id),
        "original_filename": "first.pdf",
        "content_type": "application/pdf",
        "size_bytes": 10,
        "uploader_name": "Jane",
    }
    assert (
        datetime.fromisoformat(first_upload["created_at"].replace("Z", "+00:00"))
        == older.created_at
    )
    assert first_out["uploads"][1]["uploader_name"] is None
    assert second_out["label"] == "Bank statements"
    assert second_out["required"] is False
    assert second_out["uploads"] == []

    token_row = await _reload(db_session, UploadToken, issued.token.id)
    assert token_row.last_used_at is not None

    # Closed requests are viewable but not uploadable.
    request_row = await _reload(db_session, DocumentRequest, request.id)
    request_row.status = "complete"
    await db_session.commit()
    closed = await api_client.get(f"/public/{issued.raw_token}")
    assert closed.status_code == 200
    assert closed.json()["can_upload"] is False
    assert closed.json()["request_status"] == "complete"


async def test_public_get_unknown_token_returns_404(api_client, db_session, upload_root):
    response = await api_client.get("/public/definitely-not-a-real-token")
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"
    assert response.json()["detail"]

    post = await api_client.post(
        f"/public/definitely-not-a-real-token/items/{uuid.uuid4()}/uploads",
        files={"file": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert post.status_code == 404
    assert post.json()["code"] == "not_found"


async def test_public_expired_token_returns_410(api_client, db_session, upload_root):
    seeded = await _seed(db_session)
    seeded["issued"].token.expires_at = datetime.now(timezone.utc) - timedelta(hours=1)
    await db_session.commit()

    response = await api_client.get(f"/public/{seeded['issued'].raw_token}")
    assert response.status_code == 410
    assert response.json()["code"] == "gone"
    assert response.json()["detail"]

    post = await api_client.post(
        f"/public/{seeded['issued'].raw_token}/items/{seeded['items'][0].id}/uploads",
        files={"file": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert post.status_code == 410
    assert post.json()["code"] == "gone"


async def test_public_revoked_token_returns_410(api_client, db_session, upload_root):
    seeded = await _seed(db_session)
    seeded["issued"].token.revoked_at = datetime.now(timezone.utc)
    await db_session.commit()

    response = await api_client.get(f"/public/{seeded['issued'].raw_token}")
    assert response.status_code == 410
    assert response.json()["code"] == "gone"


async def test_public_upload_success_updates_state_and_audits(
    api_client, db_session, upload_root
):
    seeded = await _seed(db_session, request_status="sent", item_specs=(("W-2", "pending"),))
    item = seeded["items"][0]
    request_id = seeded["request"].id
    data = b"%PDF-1.4 hello upload"

    response = await api_client.post(
        f"/public/{seeded['issued'].raw_token}/items/{item.id}/uploads",
        files={"file": ("W-2 2026.pdf", data, "application/pdf")},
        data={"uploader_name": "  Jane Doe  "},
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["request_item_id"] == str(item.id)
    assert body["request_id"] == str(request_id)
    assert body["original_filename"] == "W-2 2026.pdf"
    assert body["content_type"] == "application/pdf"
    assert body["size_bytes"] == len(data)
    assert body["uploader_name"] == "Jane Doe"
    assert body["created_at"]
    upload_id = uuid.UUID(body["id"])

    upload = await _reload(db_session, Upload, upload_id)
    assert upload is not None
    assert upload.firm_id == seeded["firm"].id
    assert upload.client_id == seeded["client"].id
    assert upload.request_id == request_id
    assert upload.request_item_id == item.id
    assert upload.storage_path == f"{seeded['firm'].id}/{upload.stored_name}"
    target = upload_root / upload.storage_path
    assert target.is_file()
    assert target.read_bytes() == data

    item_row = await _reload(db_session, RequestItem, item.id)
    assert item_row.status == "uploaded"
    assert item_row.uploaded_at is not None
    assert item_row.approved_at is None

    request_row = await _reload(db_session, DocumentRequest, request_id)
    assert request_row.status == "in_progress"

    token_row = await _reload(db_session, UploadToken, seeded["issued"].token.id)
    assert token_row.last_used_at is not None

    logs = list(
        await db_session.scalars(
            select(AuditLog).where(AuditLog.action == "upload.created")
        )
    )
    assert len(logs) == 1
    log = logs[0]
    assert log.firm_id == seeded["firm"].id
    assert log.actor_type == "client"
    assert log.actor_user_id is None
    assert log.entity_type == "upload"
    assert log.entity_id == upload_id
    assert log.details == {
        "request_id": str(request_id),
        "request_item_id": str(item.id),
        "original_filename": "W-2 2026.pdf",
        "size_bytes": len(data),
        "uploader_name": "Jane Doe",
    }


async def test_public_second_upload_is_append_only_and_blanks_uploader_name(
    api_client, db_session, upload_root
):
    seeded = await _seed(db_session, request_status="in_progress", item_specs=(("W-2", "pending"),))
    item = seeded["items"][0]
    url = f"/public/{seeded['issued'].raw_token}/items/{item.id}/uploads"

    first = await api_client.post(
        url,
        files={"file": ("first.pdf", b"%PDF-1.4 one", "application/pdf")},
        data={"uploader_name": "  Sam  "},
    )
    assert first.status_code == 201, first.text
    assert first.json()["uploader_name"] == "Sam"

    second = await api_client.post(
        url,
        files={"file": ("second.pdf", b"%PDF-1.4 two", "application/pdf")},
        data={"uploader_name": "   "},
    )
    assert second.status_code == 201, second.text
    assert second.json()["uploader_name"] is None

    rows = list(
        await db_session.scalars(
            select(Upload)
            .where(Upload.request_item_id == item.id)
            .execution_options(populate_existing=True)
        )
    )
    assert {row.id for row in rows} == {
        uuid.UUID(first.json()["id"]),
        uuid.UUID(second.json()["id"]),
    }

    page = await api_client.get(f"/public/{seeded['issued'].raw_token}")
    assert page.status_code == 200
    uploads = page.json()["items"][0]["uploads"]
    assert {u["id"] for u in uploads} == {
        first.json()["id"],
        second.json()["id"],
    }
    assert page.json()["request_status"] == "in_progress"
    assert page.json()["items"][0]["status"] == "uploaded"


async def test_public_upload_on_changes_requested_item_marks_uploaded_and_keeps_note(
    api_client, db_session, upload_root
):
    seeded = await _seed(
        db_session,
        request_status="in_progress",
        item_specs=(("Bank statements", "changes_requested", "Please send clearer copies."),),
    )
    item = seeded["items"][0]

    response = await api_client.post(
        f"/public/{seeded['issued'].raw_token}/items/{item.id}/uploads",
        files={"file": ("clearer.pdf", b"%PDF-1.4 clearer", "application/pdf")},
    )
    assert response.status_code == 201, response.text

    item_row = await _reload(db_session, RequestItem, item.id)
    assert item_row.status == "uploaded"
    assert item_row.uploaded_at is not None
    assert item_row.approved_at is None
    assert item_row.review_note == "Please send clearer copies."


async def test_public_upload_on_approved_item_returns_409(
    api_client, db_session, upload_root
):
    seeded = await _seed(db_session, request_status="sent", item_specs=(("W-2", "approved"),))
    item = seeded["items"][0]

    response = await api_client.post(
        f"/public/{seeded['issued'].raw_token}/items/{item.id}/uploads",
        files={"file": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert response.status_code == 409
    assert response.json()["code"] == "conflict"
    assert await _reload(db_session, RequestItem, item.id) is not None
    assert (
        await db_session.scalar(
            select(Upload).where(Upload.request_item_id == item.id)
        )
        is None
    )
    assert not upload_root.exists()


@pytest.mark.parametrize("request_status", ["draft", "complete", "cancelled"])
async def test_public_upload_on_non_open_request_returns_409(
    api_client, db_session, upload_root, request_status
):
    seeded = await _seed(
        db_session, request_status=request_status, item_specs=(("W-2", "pending"),)
    )
    item = seeded["items"][0]

    response = await api_client.post(
        f"/public/{seeded['issued'].raw_token}/items/{item.id}/uploads",
        files={"file": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert response.status_code == 409
    assert response.json()["code"] == "conflict"
    assert (
        await db_session.scalar(
            select(Upload).where(Upload.request_item_id == item.id)
        )
        is None
    )
    assert not upload_root.exists()


async def test_public_upload_item_from_another_request_returns_404(
    api_client, db_session, upload_root
):
    first = await _seed(db_session, request_status="sent", item_specs=(("W-2", "pending"),))
    other = await _seed(db_session, request_status="sent", item_specs=(("Other item", "pending"),))

    response = await api_client.post(
        f"/public/{first['issued'].raw_token}/items/{other['items'][0].id}/uploads",
        files={"file": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"
    assert not upload_root.exists()


async def test_public_upload_rejects_bad_extension_without_writing(
    api_client, db_session, upload_root
):
    seeded = await _seed(db_session, request_status="sent", item_specs=(("W-2", "pending"),))
    item = seeded["items"][0]

    response = await api_client.post(
        f"/public/{seeded['issued'].raw_token}/items/{item.id}/uploads",
        files={"file": ("malware.exe", b"MZ-not-allowed", "application/octet-stream")},
    )
    assert response.status_code == 415
    assert response.json()["code"] == "unsupported_file_type"
    assert not upload_root.exists()
    assert (
        await db_session.scalar(
            select(Upload).where(Upload.request_item_id == item.id)
        )
        is None
    )
    item_row = await _reload(db_session, RequestItem, item.id)
    assert item_row.status == "pending"


async def test_public_upload_rejects_oversized_file_without_writing(
    api_client, db_session, upload_root, monkeypatch
):
    monkeypatch.setattr(settings, "max_upload_bytes", 8)
    seeded = await _seed(db_session, request_status="sent", item_specs=(("W-2", "pending"),))
    item = seeded["items"][0]

    response = await api_client.post(
        f"/public/{seeded['issued'].raw_token}/items/{item.id}/uploads",
        files={"file": ("big.pdf", b"x" * 9, "application/pdf")},
    )
    assert response.status_code == 413
    assert response.json()["code"] == "file_too_large"
    assert not upload_root.exists()
    assert (
        await db_session.scalar(
            select(Upload).where(Upload.request_item_id == item.id)
        )
        is None
    )


async def test_public_upload_rejects_too_long_uploader_name(
    api_client, db_session, upload_root
):
    seeded = await _seed(db_session, request_status="sent", item_specs=(("W-2", "pending"),))
    item = seeded["items"][0]

    response = await api_client.post(
        f"/public/{seeded['issued'].raw_token}/items/{item.id}/uploads",
        files={"file": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
        data={"uploader_name": "x" * 201},
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"
    assert not upload_root.exists()
    assert (
        await db_session.scalar(
            select(Upload).where(Upload.request_item_id == item.id)
        )
        is None
    )
