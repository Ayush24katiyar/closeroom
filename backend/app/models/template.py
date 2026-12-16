import uuid
from uuid import UUID

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import TimestampMixin


class ChecklistTemplate(TimestampMixin, Base):
    __tablename__ = "checklist_templates"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    firm_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("firms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    # lazy="raise": load explicitly (selectinload) — async sessions cannot lazy-load.
    items: Mapped[list["TemplateItem"]] = relationship(
        back_populates="template",
        order_by="TemplateItem.position",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="raise",
    )


class TemplateItem(Base):
    __tablename__ = "template_items"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    template_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("checklist_templates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    label: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    template: Mapped["ChecklistTemplate"] = relationship(
        back_populates="items", lazy="raise"
    )
