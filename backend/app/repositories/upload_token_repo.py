"""Data access for upload_tokens."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.upload_token import UploadToken


class UploadTokenRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, token: UploadToken) -> UploadToken:
        self.session.add(token)
        await self.session.flush()
        return token

    async def get_by_hash(self, token_hash: str) -> UploadToken | None:
        return await self.session.scalar(
            select(UploadToken).where(UploadToken.token_hash == token_hash)
        )

    async def revoke_for_request(self, request_id: UUID, now: datetime) -> int:
        """Revoke every still-active token for a request. Returns how many were revoked."""
        result = await self.session.execute(
            update(UploadToken)
            .where(UploadToken.request_id == request_id, UploadToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        return int(result.rowcount or 0)

    async def get_active_for_request(
        self, request_id: UUID, *, now: datetime | None = None
    ) -> UploadToken | None:
        """Newest token for a request that is neither revoked nor expired."""
        now = now or datetime.now(timezone.utc)
        return await self.session.scalar(
            select(UploadToken)
            .where(
                UploadToken.request_id == request_id,
                UploadToken.revoked_at.is_(None),
                UploadToken.expires_at > now,
            )
            .order_by(UploadToken.created_at.desc())
            .limit(1)
        )
