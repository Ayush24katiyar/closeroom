"""HTTP tests for firm-side upload endpoints (download, delete)."""

import hashlib
import uuid
from datetime import datetime, timezone
from urllib.parse import unquote

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.core.security import create_access_token
from app.models.audit import AuditLog
from app.models.client import Client
from app.models.firm import Firm
from app.models.request import DocumentRequest, RequestItem
from app.models.upload import Upload
from app.models.user import User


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
    upload_root,
    *,
    request_status="sent",
    item_status="uploaded",
    upload_count=1,
    data=b"%PDF-1.4 statement bytes",
    filename="Statement.pdf",
    content_type="application/pdf",
):
    suffix = uuid.uuid4().hex[:8]
    firm = Firm(name=f"Firm {suffix}")
    session.add(firm)
    await session.flush()
    user = User(
        firm_id=firm.id,
        email=f"owner-{suffix}@example.com",
        password_hash="unused-in-tests",
        full_name="Firm Owner",
        email_verified_at=datetime.now(timezone.utc),
    )
    client = Client(firm_id=firm.id, name=f"Client {suffix}")
    session.add_all([user, client])
    await session.flush()
    request = DocumentRequest(
        firm_id=firm.id,
        client_id=client.id,
        title=f"Request {suffix}",
        status=request_status,
    )
    session.add(request)
    await session.flush()
    item = RequestItem(
        request_id=request.id,
        label="Bank statements",
        position=0,
        required=True,
        status=item_status,
        uploaded_at=(
            datetime.now(timezone.utc) if item_status in {"uploaded", "approved"} else None
        ),
    )
    session.add(item)
    await session.flush()

    uploads = []
    for index in range(upload_count):
        stored_name = f"{uuid.uuid4().hex}.pdf"
        storage_path = f"{firm.id}/{stored_name}"
        file_bytes = data if upload_count == 1 else data + f" #{index}".encode()
        target = upload_root / str(firm.id) / stored_name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(file_bytes)
        upload = Upload(
            firm_id=firm.id,
            client_id=client.id,
            request_id=request.id,
            request_item_id=item.id,
            original_filename=filename if upload_count == 1 else f"{index}-{filename}",
            stored_name=stored_name,
            storage_path=storage_path,
            content_type=content_type,
            size_bytes=len(file_bytes),
            sha256=hashlib.sha256(file_bytes).hexdigest(),
        )
        session.add(upload)
        uploads.append(upload)
    await session.commit()

    headers = {"Authorization": f"Bearer {create_access_token(user.id, firm.id)}"}
    return {
        "firm": firm,
        "user": user,
        "client": client,
        "request": request,
        "item": item,
        "uploads": uploads,
        "headers": headers,
    }


async def test_download_returns_file_with_attachment_and_nosniff(
    api_client, db_session, upload_root
):
    seeded = await _seed(
        db_session,
        upload_root,
        filename="W-2 2026.pdf",
        data=b"%PDF-1.4 download bytes",
        content_type="application/pdf",
    )
    upload = seeded["uploads"][0]

    response = await api_client.get(
        f"/uploads/{upload.id}/download", headers=seeded["headers"]
    )

    assert response.status_code == 200
    assert response.content == b"%PDF-1.4 download bytes"
    assert response.headers["content-type"].startswith("application/pdf")
    assert response.headers["x-content-type-options"] == "nosniff"
    disposition = response.headers["content-disposition"]
    assert disposition.startswith("attachment")
    assert "filename" in disposition
    assert "W-2 2026.pdf" in unquote(disposition)
    assert (upload_root / upload.storage_path).is_file()


async def test_download_without_content_type_uses_octet_stream(
    api_client, db_session, upload_root
):
    seeded = await _seed(db_session, upload_root, content_type=None)
    upload = seeded["uploads"][0]

    response = await api_client.get(
        f"/uploads/{upload.id}/download", headers=seeded["headers"]
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/octet-stream")


async def test_download_cross_firm_returns_404(api_client, db_session, upload_root):
    owner = await _seed(db_session, upload_root)
    other = await _seed(db_session, upload_root)

    response = await api_client.get(
        f"/uploads/{owner['uploads'][0].id}/download", headers=other["headers"]
    )

    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


async def test_download_missing_file_returns_404(api_client, db_session, upload_root):
    seeded = await _seed(db_session, upload_root)
    upload = seeded["uploads"][0]
    (upload_root / upload.storage_path).unlink()

    response = await api_client.get(
        f"/uploads/{upload.id}/download", headers=seeded["headers"]
    )

    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


async def test_delete_last_upload_resets_item_and_audits(
    api_client, db_session, upload_root
):
    seeded = await _seed(
        db_session,
        upload_root,
        request_status="sent",
        item_status="uploaded",
        filename="Statement.pdf",
    )
    upload = seeded["uploads"][0]
    item = seeded["item"]
    request = seeded["request"]
    target = upload_root / upload.storage_path
    assert target.is_file()

    response = await api_client.delete(
        f"/uploads/{upload.id}", headers=seeded["headers"]
    )

    assert response.status_code == 204
    assert response.content == b""
    assert await _reload(db_session, Upload, upload.id) is None
    assert not target.exists()

    item_row = await _reload(db_session, RequestItem, item.id)
    assert item_row.status == "pending"
    assert item_row.uploaded_at is None

    request_row = await _reload(db_session, DocumentRequest, request.id)
    assert request_row.status == "sent"

    logs = list(
        await db_session.scalars(
            select(AuditLog).where(AuditLog.action == "upload.deleted")
        )
    )
    assert len(logs) == 1
    log = logs[0]
    assert log.firm_id == seeded["firm"].id
    assert log.actor_type == "user"
    assert log.actor_user_id == seeded["user"].id
    assert log.entity_type == "upload"
    assert log.entity_id == upload.id
    assert log.details == {
        "request_id": str(request.id),
        "request_item_id": str(item.id),
        "original_filename": "Statement.pdf",
    }


async def test_delete_with_remaining_upload_keeps_item_uploaded(
    api_client, db_session, upload_root
):
    seeded = await _seed(
        db_session,
        upload_root,
        request_status="in_progress",
        item_status="uploaded",
        upload_count=2,
    )
    first, second = seeded["uploads"]

    response = await api_client.delete(
        f"/uploads/{first.id}", headers=seeded["headers"]
    )
    assert response.status_code == 204

    assert await _reload(db_session, Upload, first.id) is None
    assert not (upload_root / first.storage_path).exists()
    assert await _reload(db_session, Upload, second.id) is not None
    assert (upload_root / second.storage_path).is_file()

    item_row = await _reload(db_session, RequestItem, seeded["item"].id)
    assert item_row.status == "uploaded"
    assert item_row.uploaded_at is not None


async def test_delete_last_upload_on_changes_requested_item_keeps_status(
    api_client, db_session, upload_root
):
    seeded = await _seed(
        db_session,
        upload_root,
        request_status="in_progress",
        item_status="changes_requested",
        upload_count=1,
    )
    upload = seeded["uploads"][0]

    response = await api_client.delete(
        f"/uploads/{upload.id}", headers=seeded["headers"]
    )
    assert response.status_code == 204

    item_row = await _reload(db_session, RequestItem, seeded["item"].id)
    assert item_row.status == "changes_requested"
    assert item_row.uploaded_at is None


async def test_delete_approved_item_returns_409(api_client, db_session, upload_root):
    seeded = await _seed(
        db_session, upload_root, request_status="in_progress", item_status="approved"
    )
    upload = seeded["uploads"][0]
    target = upload_root / upload.storage_path
    assert target.is_file()

    response = await api_client.delete(
        f"/uploads/{upload.id}", headers=seeded["headers"]
    )

    assert response.status_code == 409
    assert response.json()["code"] == "conflict"
    assert await _reload(db_session, Upload, upload.id) is not None
    assert target.is_file()
    assert (
        await db_session.scalar(
            select(AuditLog).where(AuditLog.action == "upload.deleted")
        )
        is None
    )


@pytest.mark.parametrize("request_status", ["complete", "cancelled", "draft"])
async def test_delete_non_open_request_returns_409(
    api_client, db_session, upload_root, request_status
):
    seeded = await _seed(
        db_session,
        upload_root,
        request_status=request_status,
        item_status="uploaded",
    )
    upload = seeded["uploads"][0]
    target = upload_root / upload.storage_path

    response = await api_client.delete(
        f"/uploads/{upload.id}", headers=seeded["headers"]
    )

    assert response.status_code == 409
    assert response.json()["code"] == "conflict"
    assert await _reload(db_session, Upload, upload.id) is not None
    assert target.is_file()


async def test_delete_cross_firm_returns_404(api_client, db_session, upload_root):
    owner = await _seed(db_session, upload_root)
    other = await _seed(db_session, upload_root)
    upload = owner["uploads"][0]
    target = upload_root / upload.storage_path

    response = await api_client.delete(
        f"/uploads/{upload.id}", headers=other["headers"]
    )

    assert response.status_code == 404
    assert response.json()["code"] == "not_found"
    assert await _reload(db_session, Upload, upload.id) is not None
    assert target.is_file()
