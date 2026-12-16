from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.upload import UploadOut


class RequestItemIn(BaseModel):
    label: str = Field(min_length=1, max_length=200)
    description: str | None = None
    required: bool = True


class RequestCreate(BaseModel):
    client_id: UUID
    template_id: UUID | None = None
    title: str = Field(min_length=1, max_length=200)
    period_label: str | None = Field(default=None, max_length=100)
    due_date: date | None = None
    items: list[RequestItemIn] | None = None


class RequestUpdate(BaseModel):
    """Partial update: only fields present in the payload are applied."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    period_label: str | None = Field(default=None, max_length=100)
    due_date: date | None = None


class RequestItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    label: str
    description: str | None
    position: int
    required: bool
    status: str
    review_note: str | None
    uploaded_at: datetime | None
    approved_at: datetime | None
    uploads: list[UploadOut] = Field(default_factory=list)


class RequestProgress(BaseModel):
    total: int
    approved: int
    uploaded: int
    pending: int
    changes_requested: int


class RequestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    firm_id: UUID
    client_id: UUID
    client_name: str
    template_id: UUID | None
    title: str
    period_label: str | None
    due_date: date | None
    status: str
    sent_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime
    items: list[RequestItemOut]
    progress: RequestProgress


class RequestList(BaseModel):
    items: list[RequestOut]
    total: int


class SendRequestResponse(BaseModel):
    request: RequestOut
    upload_url: str
    expires_at: datetime


class RequestChangesRequest(BaseModel):
    note: str | None = None
