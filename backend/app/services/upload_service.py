"""Firm-side upload helpers: download resolution and deletion."""

from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError, NotFoundError
from app.models.enums import OPEN_REQUEST_STATUSES, RequestItemStatus
from app.models.upload import Upload
from app.repositories.upload_repo import UploadRepository
from app.services.audit_service import record_audit
from app.services.storage_service import delete_stored_file, resolve_stored_path


@dataclass(frozen=True)
class UploadDownload:
    upload: Upload
    path: Path


async def get_upload_download(
    session: AsyncSession, *, upload_id: UUID, firm_id: UUID
) -> UploadDownload:
    upload = await UploadRepository(session).get_for_firm(upload_id, firm_id)
    if upload is None:
        raise NotFoundError("Upload not found.")
    try:
        path = resolve_stored_path(upload.storage_path)
    except ValueError:
        raise NotFoundError("Upload file not found.") from None
    if not path.is_file():
        raise NotFoundError("Upload file not found.")
    return UploadDownload(upload=upload, path=path)


async def delete_upload(
    session: AsyncSession, *, upload_id: UUID, firm_id: UUID, actor_user_id: UUID
) -> None:
    repo = UploadRepository(session)
    upload = await repo.get_with_parents(upload_id, firm_id)
    if upload is None:
        raise NotFoundError("Upload not found.")

    item = upload.request_item
    request = item.request
    if (
        request.status not in OPEN_REQUEST_STATUSES
        or item.status == RequestItemStatus.APPROVED.value
    ):
        raise ConflictError("This upload can no longer be deleted.")

    request_id = request.id
    item_id = item.id
    original_filename = upload.original_filename
    storage_path = upload.storage_path

    await repo.delete(upload)
    await delete_stored_file(storage_path)

    if (
        await repo.count_for_item(item_id) == 0
        and item.status == RequestItemStatus.UPLOADED.value
    ):
        item.status = RequestItemStatus.PENDING.value
        item.uploaded_at = None

    await record_audit(
        session,
        firm_id=firm_id,
        action="upload.deleted",
        entity_type="upload",
        entity_id=upload_id,
        actor_type="user",
        actor_user_id=actor_user_id,
        details={
            "request_id": str(request_id),
            "request_item_id": str(item_id),
            "original_filename": original_filename,
        },
    )
    await session.flush()
