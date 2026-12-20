"""Data access for verification codes."""

import hashlib
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.verification import VerificationCode


async def lock_user_codes(session: AsyncSession, user_id: UUID) -> None:
    """Serialize all verification-code operations for one user via an advisory xact lock."""
    digest = hashlib.blake2b(
        f"verification-codes:{user_id}".encode(), digest_size=8
    ).digest()
    key = int.from_bytes(digest, "big", signed=True)
    await session.execute(select(func.pg_advisory_xact_lock(key)))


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
        await lock_user_codes(self.session, user_id)
        stmt = select(VerificationCode).where(
            VerificationCode.user_id == user_id,
            VerificationCode.purpose == purpose,
            VerificationCode.consumed_at.is_(None),
        )
        if email is not None:
            stmt = stmt.where(VerificationCode.email == email)
        stmt = (
            stmt.order_by(
                VerificationCode.created_at.desc(), VerificationCode.id.desc()
            )
            .limit(1)
            .with_for_update()
        )
        return await self.session.scalar(stmt)
