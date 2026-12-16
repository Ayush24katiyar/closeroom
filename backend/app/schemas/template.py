from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class TemplateItemIn(BaseModel):
    label: str = Field(min_length=1, max_length=200)
    description: str | None = None
    required: bool = True


class TemplateCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str | None = None
    items: list[TemplateItemIn] = Field(min_length=1)


class TemplateUpdate(BaseModel):
    """Partial update: only fields present in the payload are applied.

    When ``items`` is provided it replaces the template's item set (order = position).
    """

    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    items: list[TemplateItemIn] | None = None


class TemplateItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    label: str
    description: str | None
    position: int
    required: bool


class TemplateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    firm_id: UUID
    name: str
    description: str | None
    is_archived: bool
    items: list[TemplateItemOut]
    created_at: datetime
    updated_at: datetime


class TemplateList(BaseModel):
    items: list[TemplateOut]
    total: int
