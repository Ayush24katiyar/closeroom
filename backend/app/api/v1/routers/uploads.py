"""Authenticated upload endpoints (download, delete)."""

from urllib.parse import quote
from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthContext, get_current_auth
from app.db.session import get_db
from app.services import upload_service

router = APIRouter(prefix="/uploads", tags=["uploads"])


@router.get("/{upload_id}/download")
async def download_upload(
    upload_id: UUID,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> FileResponse:
    target = await upload_service.get_upload_download(
        session, upload_id=upload_id, firm_id=auth.firm.id
    )
    filename = (
        (target.upload.original_filename or "download")
        .replace("\r", "")
        .replace("\n", "")
    )
    quoted_filename = quote(filename)
    if quoted_filename != filename:
        disposition = f"attachment; filename*=utf-8''{quoted_filename}"
    else:
        disposition = f'attachment; filename="{filename.replace(chr(34), "")}"'
    return FileResponse(
        path=target.path,
        media_type=target.upload.content_type or "application/octet-stream",
        headers={
            "Content-Disposition": disposition,
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/{upload_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_upload(
    upload_id: UUID,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> Response:
    await upload_service.delete_upload(
        session,
        upload_id=upload_id,
        firm_id=auth.firm.id,
        actor_user_id=auth.user.id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
