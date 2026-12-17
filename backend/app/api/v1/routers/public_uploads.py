"""Public (magic-link, unauthenticated) upload endpoints.

The raw upload token travels in the ``X-Upload-Token`` header so it never
appears in URL paths, access logs or ``Referer`` headers.
"""

from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Header, Request, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rate_limit import client_ip, enforce_rate_limit
from app.db.session import get_db
from app.schemas.upload import PublicUploadPageOut, UploadOut
from app.services import public_upload_service

router = APIRouter(prefix="/public", tags=["public-uploads"])


@router.get("/upload", response_model=PublicUploadPageOut)
async def get_public_upload_page(
    request: Request,
    x_upload_token: str | None = Header(default=None, alias="X-Upload-Token"),
    session: AsyncSession = Depends(get_db),
) -> PublicUploadPageOut:
    enforce_rate_limit(f"public:page:ip:{client_ip(request)}", 60, 600)
    return await public_upload_service.get_public_upload_page(
        session, (x_upload_token or "").strip()
    )


@router.post(
    "/upload/items/{item_id}/uploads",
    response_model=UploadOut,
    status_code=201,
)
async def create_public_upload(
    item_id: UUID,
    request: Request,
    x_upload_token: str | None = Header(default=None, alias="X-Upload-Token"),
    file: UploadFile = File(...),
    uploader_name: str | None = Form(None, max_length=200),
    session: AsyncSession = Depends(get_db),
) -> UploadOut:
    enforce_rate_limit(f"public:upload:ip:{client_ip(request)}", 20, 600)
    return await public_upload_service.create_public_upload(
        session,
        raw_token=(x_upload_token or "").strip(),
        item_id=item_id,
        file=file,
        uploader_name=uploader_name,
    )
