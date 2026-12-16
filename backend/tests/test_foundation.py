"""Foundation tests: health, security helpers, audit, reminder schedule, storage, tokens.

The test database is wiped after every test (``clean_database`` in conftest.py), so each
test starts empty and may assert exact totals.
"""

import hashlib
import io
import uuid
from datetime import date, datetime, timedelta, timezone
from unittest.mock import patch

import pytest
from sqlalchemy import func, select
from starlette.datastructures import Headers, UploadFile

from app.core.config import settings
from app.core.errors import (
    FileTooLargeError,
    GoneError,
    NotFoundError,
    UnsupportedFileTypeError,
)
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    normalize_email,
    verify_password,
)
from app.models.audit import AuditLog
from app.models.client import Client
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.request import DocumentRequest
from app.repositories.audit_repo import AuditRepository
from app.services.audit_service import record_audit
from app.services.email_service import send_magic_link_email, send_reminder_email
from app.services.reminder_service import compute_reminder_schedule
from app.services.storage_service import (
    delete_stored_file,
    resolve_stored_path,
    store_upload,
)
from app.services.token_service import build_upload_url, hash_token
from app.services.upload_token_service import issue_upload_token, resolve_active_token


# --------------------------------------------------------------------------- health


async def test_health_returns_ok(api_client):
    response = await api_client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


# ------------------------------------------------------------------------- security


def test_normalize_email_trims_and_lowercases():
    assert normalize_email("  Foo@Bar.COM ") == "foo@bar.com"


def test_password_hash_and_verify():
    raw = "correct horse battery staple"
    hashed = hash_password(raw)
    assert hashed != raw
    assert verify_password(raw, hashed)
    assert not verify_password("wrong password", hashed)
    assert not verify_password(raw, "not-a-valid-hash")


def test_access_token_round_trip():
    user_id, firm_id = uuid.uuid4(), uuid.uuid4()
    token = create_access_token(user_id, firm_id)
    payload = decode_access_token(token)
    assert payload is not None
    assert payload["sub"] == str(user_id)
    assert payload["firm"] == str(firm_id)
    assert payload["exp"] > payload["iat"]


def test_access_token_rejects_tampered_expired_and_garbage():
    token = create_access_token(uuid.uuid4(), uuid.uuid4())
    assert decode_access_token(token + "x") is None
    assert decode_access_token("not-a-token") is None
    assert decode_access_token("") is None
    expired = create_access_token(uuid.uuid4(), uuid.uuid4(), expires_minutes=-1)
    assert decode_access_token(expired) is None


# ---------------------------------------------------------------------------- audit


async def test_record_audit_persists_and_lists_by_firm(db_session):
    firm_id = uuid.uuid4()
    entity_id = uuid.uuid4()
    log = await record_audit(
        db_session,
        firm_id=firm_id,
        action="client.created",
        entity_type="client",
        entity_id=entity_id,
        details={"name": "Unique Audit Client"},
    )
    await db_session.commit()
    assert isinstance(log, AuditLog)
    assert log.id is not None
    assert log.actor_type == "user"
    assert log.actor_user_id is None

    repo = AuditRepository(db_session)
    items, total = await repo.list(firm_id=firm_id)
    assert total == 1
    assert [item.id for item in items] == [log.id]
    assert items[0].action == "client.created"
    assert items[0].details == {"name": "Unique Audit Client"}

    filtered, filtered_total = await repo.list(
        firm_id=firm_id, entity_type="client", entity_id=entity_id
    )
    assert filtered_total == 1
    assert filtered[0].id == log.id

    _, other_total = await repo.list(firm_id=uuid.uuid4())
    assert other_total == 0


# ---------------------------------------------------------------- reminder schedule


def test_compute_reminder_schedule_without_due_date():
    assert compute_reminder_schedule(None) == []


def test_compute_reminder_schedule_returns_future_reminders_at_9utc():
    now = datetime(2027, 3, 1, 12, 0, tzinfo=timezone.utc)
    schedule = compute_reminder_schedule(date(2027, 3, 10), now=now)
    assert schedule == [
        ("before_due", datetime(2027, 3, 8, 9, 0, tzinfo=timezone.utc)),
        ("overdue", datetime(2027, 3, 11, 9, 0, tzinfo=timezone.utc)),
    ]


def test_compute_reminder_schedule_drops_past_entries_and_honours_offsets():
    due = date(2027, 3, 10)
    after_before_due = datetime(2027, 3, 9, 0, 0, tzinfo=timezone.utc)
    assert compute_reminder_schedule(due, now=after_before_due) == [
        ("overdue", datetime(2027, 3, 11, 9, 0, tzinfo=timezone.utc)),
    ]

    after_both = datetime(2027, 3, 12, 0, 0, tzinfo=timezone.utc)
    assert compute_reminder_schedule(due, now=after_both) == []

    early = datetime(2027, 3, 1, 0, 0, tzinfo=timezone.utc)
    assert compute_reminder_schedule(due, now=early, days_before=5, days_overdue=3) == [
        ("before_due", datetime(2027, 3, 5, 9, 0, tzinfo=timezone.utc)),
        ("overdue", datetime(2027, 3, 13, 9, 0, tzinfo=timezone.utc)),
    ]


# -------------------------------------------------------------------------- storage


@pytest.fixture
def upload_root(tmp_path, monkeypatch):
    """Point settings.upload_dir at a temp directory for this test only."""
    root = tmp_path / "uploads"
    monkeypatch.setattr(settings, "upload_dir", str(root))
    return root


def _make_upload(filename: str, data: bytes, content_type: str = "application/pdf") -> UploadFile:
    return UploadFile(
        file=io.BytesIO(data),
        filename=filename,
        headers=Headers({"content-type": content_type}),
    )


async def test_store_upload_rejects_unsupported_extension(upload_root):
    upload = _make_upload("malware.exe", b"MZ-not-allowed")
    with pytest.raises(UnsupportedFileTypeError) as exc_info:
        await store_upload(
            upload, firm_id=uuid.uuid4(), request_id=uuid.uuid4(), item_id=uuid.uuid4()
        )
    assert exc_info.value.status_code == 415
    assert exc_info.value.code == "unsupported_file_type"
    assert not upload_root.exists()


async def test_store_upload_rejects_oversized_file(upload_root, monkeypatch):
    monkeypatch.setattr(settings, "max_upload_bytes", 8)
    upload = _make_upload("too-big.pdf", b"x" * 9)
    with pytest.raises(FileTooLargeError) as exc_info:
        await store_upload(
            upload, firm_id=uuid.uuid4(), request_id=uuid.uuid4(), item_id=uuid.uuid4()
        )
    assert exc_info.value.status_code == 413
    assert exc_info.value.code == "file_too_large"
    assert not upload_root.exists()


async def test_store_upload_writes_file_and_delete_removes_it(upload_root):
    firm_id = uuid.uuid4()
    data = b"%PDF-1.4 fake pdf bytes for the foundation test"
    upload = _make_upload("W-2 2026.pdf", data, content_type="")

    stored = await store_upload(
        upload, firm_id=firm_id, request_id=uuid.uuid4(), item_id=uuid.uuid4()
    )

    assert stored.original_filename == "W-2 2026.pdf"
    assert stored.stored_name.endswith(".pdf")
    assert stored.storage_path == f"{firm_id}/{stored.stored_name}"
    assert stored.size_bytes == len(data)
    assert stored.sha256 == hashlib.sha256(data).hexdigest()
    assert stored.content_type == "application/octet-stream"

    target = resolve_stored_path(stored.storage_path)
    assert target.parent == (upload_root / str(firm_id)).resolve()
    assert target.read_bytes() == data
    assert upload_root.resolve() in target.parents

    await delete_stored_file(stored.storage_path)
    assert not target.exists()
    await delete_stored_file(stored.storage_path)  # missing file is not an error


def test_resolve_stored_path_rejects_traversal(upload_root):
    with pytest.raises(ValueError):
        resolve_stored_path("../outside.txt")
    with pytest.raises(ValueError):
        resolve_stored_path(str(upload_root.parent / "outside.txt"))
    with pytest.raises(ValueError):
        resolve_stored_path("")
    with pytest.raises(ValueError):
        resolve_stored_path("   ")


@patch("app.services.storage_service.logger.warning")
async def test_delete_stored_file_logs_warning_on_unsafe_path(mock_warning, upload_root):
    await delete_stored_file("../outside.txt")
    mock_warning.assert_called_once()


# --------------------------------------------------------------------- upload tokens


async def test_upload_token_issue_resolve_and_error_mapping(db_session):
    firm = Firm(name=f"Token Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()  # PK defaults (uuid4) are assigned at flush time
    client = Client(firm_id=firm.id, name=f"Token Client {uuid.uuid4().hex[:8]}")
    db_session.add(client)
    await db_session.flush()
    request = DocumentRequest(
        firm_id=firm.id, client_id=client.id, title="Bookkeeping 2026"
    )
    db_session.add(request)
    await db_session.flush()

    issued = await issue_upload_token(
        db_session, firm_id=firm.id, client_id=client.id, request_id=request.id
    )
    await db_session.commit()

    assert issued.raw_token
    assert issued.raw_token != issued.token.token_hash
    assert issued.token.token_hash == hash_token(issued.raw_token)
    assert issued.upload_url == build_upload_url(issued.raw_token)
    assert issued.upload_url.endswith(f"/upload/{issued.raw_token}")
    assert issued.token.expires_at == issued.expires_at

    resolved = await resolve_active_token(db_session, issued.raw_token)
    assert resolved.id == issued.token.id
    assert resolved.request_id == request.id

    with pytest.raises(NotFoundError) as not_found:
        await resolve_active_token(db_session, "definitely-not-a-real-token")
    assert not_found.value.status_code == 404
    assert not_found.value.code == "not_found"

    with pytest.raises(GoneError) as expired:
        await resolve_active_token(
            db_session, issued.raw_token, now=issued.expires_at + timedelta(seconds=1)
        )
    assert expired.value.status_code == 410
    assert expired.value.code == "gone"

    resolved.revoked_at = datetime.now(timezone.utc)
    await db_session.commit()
    with pytest.raises(GoneError):
        await resolve_active_token(db_session, issued.raw_token)


# --------------------------------------------------------------------------- emails


async def test_email_helpers_attach_firm_and_related_info(db_session):
    firm = Firm(name=f"Mail Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    request_id = uuid.uuid4()
    common = dict(
        to_email="client@example.com",
        firm_name=firm.name,
        client_name="Client",
        request_title="Bookkeeping 2026",
        period_label=None,
        due_date=None,
        upload_url="http://localhost:3000/upload/token",
        outstanding_count=2,
        firm_id=firm.id,
        related_id=request_id,
    )
    magic = await send_magic_link_email(
        db_session, expires_at=datetime.now(timezone.utc) + timedelta(days=1), **common
    )
    reminder = await send_reminder_email(db_session, kind="manual", **common)
    await db_session.flush()

    for email in (magic, reminder):
        assert isinstance(email, EmailOutbox)
        assert email.firm_id == firm.id
        assert email.related_type == "document_request"
        assert email.related_id == request_id


# ------------------------------------------------------------------------ isolation


async def test_isolation_a_committed_row_is_present(db_session):
    db_session.add(Firm(name="Isolation Probe Firm"))
    await db_session.commit()
    total = await db_session.scalar(select(func.count()).select_from(Firm))
    assert total == 1


async def test_isolation_b_committed_row_was_wiped(db_session):
    total = await db_session.scalar(select(func.count()).select_from(Firm))
    assert total == 0
