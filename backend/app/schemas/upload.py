from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class UploadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    request_item_id: UUID
    request_id: UUID
    original_filename: str
    content_type: str | None
    size_bytes: int
    uploader_name: str | None
    created_at: datetime


class PublicUploadItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    label: str
    description: str | None
    required: bool
    status: str
    review_note: str | None
    uploads: list[UploadOut] = []


class PublicUploadPageOut(BaseModel):
    firm_name: str
    client_name: str
    request_title: str
    period_label: str | None
    due_date: date | None
    expires_at: datetime
    is_expired: bool
    can_upload: bool
    request_status: str
    items: list[PublicUploadItemOut]
