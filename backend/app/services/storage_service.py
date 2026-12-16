"""Local-disk storage for uploaded client documents.

Files live under ``settings.upload_root / <firm_id> / <uuid4 hex><ext>``.
The database stores ``storage_path`` as a POSIX-style path relative to the upload root.
"""

import hashlib
import logging
import uuid
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

from fastapi import UploadFile
from fastapi.concurrency import run_in_threadpool

from app.core.config import settings
from app.core.errors import FileTooLargeError, UnsupportedFileTypeError

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class StoredFile:
    original_filename: str
    stored_name: str
    storage_path: str
    content_type: str
    size_bytes: int
    sha256: str


def resolve_stored_path(storage_path: str) -> Path:
    """Resolve a stored relative path to an absolute path inside the upload root.

    Raises ValueError when the path is empty/blank or would escape the upload root
    (path traversal).
    """
    if not storage_path or not storage_path.strip():
        raise ValueError("Storage path must not be empty.")
    root = settings.upload_root
    candidate = (root / storage_path).resolve()
    if candidate != root and root not in candidate.parents:
        raise ValueError("Storage path escapes the upload root.")
    return candidate


def _allowed_extensions() -> set[str]:
    return {ext.lower().lstrip(".") for ext in settings.allowed_upload_extensions}


async def store_upload(
    file: UploadFile,
    *,
    firm_id: UUID,
    request_id: UUID,
    item_id: UUID,
) -> StoredFile:
    """Validate and persist an uploaded file.

    ``request_id`` and ``item_id`` are part of the call signature for caller context
    and future storage layouts; the on-disk layout is keyed by firm only.
    Raises UnsupportedFileTypeError / FileTooLargeError before anything is written.
    """
    del request_id, item_id  # not part of the on-disk layout
    original_filename = Path((file.filename or "").replace("\\", "/")).name.strip()
    extension = Path(original_filename).suffix.lower().lstrip(".")
    if not extension or extension not in _allowed_extensions():
        raise UnsupportedFileTypeError(
            f"Files of type '.{extension or 'unknown'}' are not allowed."
        )
    sanitized_name = (
        original_filename.replace('"', "").replace("\r", "").replace("\n", "").strip()
    )
    original_filename = sanitized_name or f"upload.{extension}"

    data = await file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise FileTooLargeError(
            f"File exceeds the maximum allowed size of {settings.max_upload_bytes} bytes."
        )

    stored_name = f"{uuid.uuid4().hex}.{extension}"
    storage_path = f"{firm_id}/{stored_name}"
    target = resolve_stored_path(storage_path)
    await run_in_threadpool(target.parent.mkdir, parents=True, exist_ok=True)
    await run_in_threadpool(target.write_bytes, data)

    return StoredFile(
        original_filename=original_filename[:500],
        stored_name=stored_name,
        storage_path=storage_path,
        content_type=(file.content_type or "").strip()[:150] or "application/octet-stream",
        size_bytes=len(data),
        sha256=hashlib.sha256(data).hexdigest(),
    )


async def delete_stored_file(storage_path: str) -> None:
    """Remove a stored file; a missing file is not an error."""
    try:
        target = resolve_stored_path(storage_path)
    except ValueError:
        logger.warning("Refusing to delete unsafe storage path: %r", storage_path)
        return
    try:
        await run_in_threadpool(target.unlink)
    except FileNotFoundError:
        pass
