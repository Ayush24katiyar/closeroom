import uuid
from uuid import UUID

from sqlalchemy import BigInteger, ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import CreatedAtMixin


class Upload(CreatedAtMixin, Base):
    __tablename__ = "uploads"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    firm_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("firms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    client_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("clients.id", ondelete="CASCADE"), nullable=False, index=True
    )
    request_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("document_requests.id", ondelete="CASCADE"), nullable=False, index=True
    )
    request_item_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("request_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    original_filename: Mapped[str] = mapped_column(String(500), nullable=False)
    stored_name: Mapped[str] = mapped_column(String(200), nullable=False)
    # POSIX-style path relative to settings.upload_root.
    storage_path: Mapped[str] = mapped_column(String(1000), nullable=False)
    content_type: Mapped[str | None] = mapped_column(String(150), nullable=True)
    size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    uploader_name: Mapped[str | None] = mapped_column(String(200), nullable=True)

    request_item: Mapped["RequestItem"] = relationship(back_populates="uploads", lazy="raise")
