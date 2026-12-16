import uuid
from datetime import date, datetime
from uuid import UUID

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import RequestItemStatus, RequestStatus
from app.models.mixins import CreatedAtMixin, TimestampMixin


class DocumentRequest(TimestampMixin, Base):
    __tablename__ = "document_requests"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    firm_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("firms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    client_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("clients.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    template_id: Mapped[UUID | None] = mapped_column(
        Uuid, ForeignKey("checklist_templates.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    period_label: Mapped[str | None] = mapped_column(String(100), nullable=True)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=RequestStatus.DRAFT.value
    )
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # lazy="raise": load explicitly, e.g.
    #   selectinload(DocumentRequest.client), selectinload(DocumentRequest.items)
    client: Mapped["Client"] = relationship(lazy="raise")
    firm: Mapped["Firm"] = relationship(lazy="raise")
    items: Mapped[list["RequestItem"]] = relationship(
        back_populates="request",
        order_by="RequestItem.position",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="raise",
    )


class RequestItem(Base):
    __tablename__ = "request_items"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    request_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("document_requests.id", ondelete="CASCADE"), nullable=False, index=True
    )
    label: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default=RequestItemStatus.PENDING.value
    )
    review_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    uploaded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    request: Mapped["DocumentRequest"] = relationship(back_populates="items", lazy="raise")
    uploads: Mapped[list["Upload"]] = relationship(
        back_populates="request_item",
        order_by="Upload.created_at",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="raise",
    )
