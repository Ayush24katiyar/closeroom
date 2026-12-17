"""Internal job trigger: runs reminder processing and outbox email delivery."""

import secrets

from fastapi import APIRouter, Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import UnauthorizedError
from app.db.session import get_db
from app.services.email_service import process_pending_emails
from app.services.reminder_service import process_due_reminders

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.post("/run")
async def run_jobs(
    x_jobs_token: str | None = Header(default=None, alias="X-Jobs-Token"),
    session: AsyncSession = Depends(get_db),
) -> dict[str, dict[str, int]]:
    expected = settings.jobs_token
    if not expected or not x_jobs_token or not secrets.compare_digest(x_jobs_token, expected):
        raise UnauthorizedError("Invalid jobs token.")
    reminders = await process_due_reminders(session)
    emails = await process_pending_emails(session)
    return {"reminders": reminders, "emails": emails}
