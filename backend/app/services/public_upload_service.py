"""Public (magic-link) upload flow: page data and client file uploads."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError, NotFoundError
from app.core.rate_limit import enforce_rate_limit
from app.models.enums import OPEN_REQUEST_STATUSES, RequestItemStatus, RequestStatus
from app.models.request import DocumentRequest, RequestItem
from app.models.upload import Upload
from app.models.upload_token import UploadToken
from app.repositories.upload_repo import UploadRepository
from app.schemas.upload import PublicUploadItemOut, PublicUploadPageOut, UploadOut
from app.services.audit_service import record_audit
from app.services.request_serializer import order_items, order_uploads
from app.services.storage_service import delete_stored_file, store_upload
from app.services.upload_token_service import ensure_token_active, resolve_token


def _serialize_public_item(item: RequestItem) -> PublicUploadItemOut:
    return PublicUploadItemOut(
        id=item.id,
        label=item.label,
        description=item.description,
        required=item.required,
        status=item.status,
        review_note=item.review_note,
        uploads=[UploadOut.model_validate(upload) for upload in order_uploads(item.uploads)],
    )


async def _resolve_open_token(
    session: AsyncSession,
    raw_token: str,
    *,
    now: datetime,
    scope: str,
    token_limit: int,
) -> tuple[UploadToken, DocumentRequest]:
    """Resolve a public link and its request; closed requests behave like unknown links.

    The closed-request check runs before revoked/expired checks so links for
    completed or cancelled requests always return 404 rather than leaking that
    the link once existed.
    """
    token = await resolve_token(session, raw_token)
    enforce_rate_limit(f"public:{scope}:token:{token.id}", token_limit, 600)
    request = await UploadRepository(session).get_request_with_public_data(token.request_id)
    if request is None or request.status not in OPEN_REQUEST_STATUSES:
        raise NotFoundError("Upload link is invalid.")
    ensure_token_active(token, now=now)
    return token, request


async def get_public_upload_page(
    session: AsyncSession, raw_token: str
) -> PublicUploadPageOut:
    now = datetime.now(timezone.utc)
    token, request = await _resolve_open_token(
        session, raw_token, now=now, scope="page", token_limit=120
    )

    token.last_used_at = now
    await session.flush()

    return PublicUploadPageOut(
        firm_name=request.firm.name,
        client_name=request.client.name,
        request_title=request.title,
        period_label=request.period_label,
        due_date=request.due_date,
        expires_at=token.expires_at,
        is_expired=False,
        can_upload=request.status in OPEN_REQUEST_STATUSES,
        request_status=request.status,
        items=[_serialize_public_item(item) for item in order_items(request.items)],
    )


async def create_public_upload(
    session: AsyncSession,
    *,
    raw_token: str,
    item_id: UUID,
    file: UploadFile,
    uploader_name: str | None = None,
) -> UploadOut:
    now = datetime.now(timezone.utc)
    token, request = await _resolve_open_token(
        session, raw_token, now=now, scope="upload", token_limit=30
    )
    repo = UploadRepository(session)

    item = next((candidate for candidate in request.items if candidate.id == item_id), None)
    if item is None:
        raise NotFoundError("Checklist item not found.")
    if item.status == RequestItemStatus.APPROVED.value:
        raise ConflictError("This item has already been approved.")

    stored = await store_upload(
        file, firm_id=request.firm_id, request_id=request.id, item_id=item.id
    )
    trimmed_uploader = (uploader_name or "").strip() or None

    try:
        upload = Upload(
            firm_id=request.firm_id,
            client_id=request.client_id,
            request_id=request.id,
            request_item_id=item.id,
            original_filename=stored.original_filename,
            stored_name=stored.stored_name,
            storage_path=stored.storage_path,
            content_type=stored.content_type,
            size_bytes=stored.size_bytes,
            sha256=stored.sha256,
            uploader_name=trimmed_uploader,
        )
        await repo.add(upload)

        item.status = RequestItemStatus.UPLOADED.value
        item.uploaded_at = now
        item.approved_at = None
        if request.status == RequestStatus.SENT.value:
            request.status = RequestStatus.IN_PROGRESS.value
        token.last_used_at = now

        await record_audit(
            session,
            firm_id=request.firm_id,
            action="upload.created",
            entity_type="upload",
            entity_id=upload.id,
            actor_type="client",
            actor_user_id=None,
            details={
                "request_id": str(request.id),
                "request_item_id": str(item.id),
                "original_filename": upload.original_filename,
                "size_bytes": upload.size_bytes,
                "uploader_name": upload.uploader_name,
            },
        )
        await session.flush()
    except Exception:
        await delete_stored_file(stored.storage_path)
        raise

    return UploadOut.model_validate(upload)
