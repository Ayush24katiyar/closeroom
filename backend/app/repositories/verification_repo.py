"""Data access for verification codes."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.verification import VerificationCode


class VerificationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add(self, code: VerificationCode) -> VerificationCode:
        self.session.add(code)
        await self.session.flush()
        return code

    async def list_active(self, user_id: UUID, purpose: str) -> list[VerificationCode]:
        """Unconsumed codes for a user/purpose, newest first."""
        return list(
            await self.session.scalars(
                select(VerificationCode)
                .where(
                    VerificationCode.user_id == user_id,
                    VerificationCode.purpose == purpose,
                    VerificationCode.consumed_at.is_(None),
                )
                .order_by(VerificationCode.created_at.desc(), VerificationCode.id.desc())
            )
        )

    async def get_latest_active(
        self,
        user_id: UUID,
        purpose: str,
        *,
        email: str | None = None,
    ) -> VerificationCode | None:
        stmt = select(VerificationCode).where(
            VerificationCode.user_id == user_id,
            VerificationCode.purpose == purpose,
            VerificationCode.consumed_at.is_(None),
        )
        if email is not None:
            stmt = stmt.where(VerificationCode.email == email)
        stmt = stmt.order_by(
            VerificationCode.created_at.desc(), VerificationCode.id.desc()
        ).limit(1)
        return await self.session.scalar(stmt)
