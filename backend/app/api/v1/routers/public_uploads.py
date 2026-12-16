"""Public (magic-link, unauthenticated) upload endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.upload import PublicUploadPageOut, UploadOut
from app.services import public_upload_service

router = APIRouter(prefix="/public", tags=["public-uploads"])


@router.get("/{token}", response_model=PublicUploadPageOut)
async def get_public_upload_page(
    token: str,
    session: AsyncSession = Depends(get_db),
) -> PublicUploadPageOut:
    return await public_upload_service.get_public_upload_page(session, token)


@router.post(
    "/{token}/items/{item_id}/uploads",
    response_model=UploadOut,
    status_code=201,
)
async def create_public_upload(
    token: str,
    item_id: UUID,
    file: UploadFile = File(...),
    uploader_name: str | None = Form(None, max_length=200),
    session: AsyncSession = Depends(get_db),
) -> UploadOut:
    return await public_upload_service.create_public_upload(
        session,
        raw_token=token,
        item_id=item_id,
        file=file,
        uploader_name=uploader_name,
    )
