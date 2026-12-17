"""Local-disk storage for uploaded client documents.

Files live under ``settings.upload_root / <firm_id> / <uuid4 hex><ext>``.
The database stores ``storage_path`` as a POSIX-style path relative to the upload root.
"""

import hashlib
import io
import logging
import uuid
import zipfile
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

from fastapi import UploadFile
from fastapi.concurrency import run_in_threadpool

from app.core.config import settings
from app.core.errors import FileTooLargeError, InvalidFileTypeError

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


_XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
_DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def _sniff_ooxml(data: bytes) -> tuple[str, frozenset[str]] | None:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            names = archive.namelist()
    except (zipfile.BadZipFile, OSError):
        return None
    if "[Content_Types].xml" not in names:
        return None
    if any(name.startswith("xl/") for name in names):
        return _XLSX_MIME, frozenset({"xlsx"})
    if any(name.startswith("word/") for name in names):
        return _DOCX_MIME, frozenset({"docx"})
    return None


def _looks_like_text(data: bytes) -> bool:
    if not data or b"\x00" in data:
        return False
    try:
        decoded = data.decode("utf-8")
    except UnicodeDecodeError:
        return False
    return all(char in "\t\n\r" or ord(char) >= 32 for char in decoded)


def _sniff_content_type(data: bytes) -> tuple[str, frozenset[str]] | None:
    """Detect the real file type from its bytes, never from client metadata."""
    if data.startswith(b"%PDF-"):
        return "application/pdf", frozenset({"pdf"})
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", frozenset({"png"})
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", frozenset({"jpg", "jpeg"})
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif", frozenset({"gif"})
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp", frozenset({"webp"})
    if data.startswith((b"PK\x03\x04", b"PK\x05\x06")):
        return _sniff_ooxml(data)
    if _looks_like_text(data):
        return "text/plain", frozenset({"txt", "csv"})
    return None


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
    Raises InvalidFileTypeError / FileTooLargeError before anything is written.
    """
    del request_id, item_id  # not part of the on-disk layout
    original_filename = Path((file.filename or "").replace("\\", "/")).name.strip()
    extension = Path(original_filename).suffix.lower().lstrip(".")
    if not extension or extension not in _allowed_extensions():
        raise InvalidFileTypeError(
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

    sniffed = _sniff_content_type(data)
    if sniffed is None:
        raise InvalidFileTypeError(
            "The file contents could not be verified as a supported file type."
        )
    detected_mime, matching_extensions = sniffed
    if extension not in matching_extensions:
        raise InvalidFileTypeError(
            "The file contents do not match the filename extension."
        )
    if detected_mime == "text/plain" and extension == "csv":
        detected_mime = "text/csv"

    stored_name = f"{uuid.uuid4().hex}.{extension}"
    storage_path = f"{firm_id}/{stored_name}"
    target = resolve_stored_path(storage_path)
    await run_in_threadpool(target.parent.mkdir, parents=True, exist_ok=True)
    await run_in_threadpool(target.write_bytes, data)

    return StoredFile(
        original_filename=original_filename[:500],
        stored_name=stored_name,
        storage_path=storage_path,
        content_type=detected_mime,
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
