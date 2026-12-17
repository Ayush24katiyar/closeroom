"""Outbound email: messages are queued in ``email_outbox`` (no real transport yet).

Bodies are plain text so any future transport (SMTP, provider API) can send them as-is.
"""

import logging
from collections.abc import Awaitable, Callable
from datetime import date, datetime, timezone
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.email import EmailOutbox
from app.repositories.email_outbox_repo import EmailOutboxRepository
from app.services import email_transport

logger = logging.getLogger(__name__)

EMAIL_KIND_MAGIC_LINK = "magic_link"

_VERIFICATION_COPY: dict[str, tuple[str, str]] = {
    "verify_email": (
        "Verify your CloseRoom email",
        "Verify your email address",
    ),
    "change_email": (
        "Confirm your new CloseRoom email",
        "Confirm your new email address",
    ),
    "reset_password": (
        "Reset your CloseRoom password",
        "Reset your password",
    ),
    "reauth": (
        "Confirm it's you - CloseRoom",
        "Confirm it's you",
    ),
}


async def queue_email(
    session: AsyncSession,
    *,
    to_email: str,
    subject: str,
    body: str,
    kind: str,
    firm_id: UUID | None = None,
    related_type: str | None = None,
    related_id: UUID | None = None,
) -> EmailOutbox:
    """Add an outbox row and flush (caller commits)."""
    safe_to_email = to_email.replace("\r", " ").replace("\n", " ")
    safe_subject = subject.replace("\r", " ").replace("\n", " ")
    email = EmailOutbox(
        firm_id=firm_id,
        to_email=safe_to_email,
        subject=safe_subject[:300],
        body=body,
        kind=kind[:40],
        related_type=related_type,
        related_id=related_id,
    )
    session.add(email)
    await session.flush()
    logger.info(
        "email queued kind=%s to=%s subject=%s", kind, safe_to_email, email.subject
    )
    return email


def _format_date(value: date | None) -> str | None:
    return value.strftime("%B %d, %Y") if value is not None else None


def _request_lines(
    *,
    request_title: str,
    period_label: str | None,
    due_date: date | None,
    outstanding_count: int,
) -> list[str]:
    lines: list[str] = []
    period = f" (period: {period_label})" if period_label else ""
    lines.append(f"Request: {request_title}{period}")
    due = _format_date(due_date)
    lines.append(f"Due date: {due}" if due else "Due date: not set")
    lines.append(f"Outstanding documents to upload: {outstanding_count}")
    return lines


def _format_expiry(expires_at: datetime) -> str:
    if expires_at.tzinfo is None:
        return expires_at.strftime("%B %d, %Y at %H:%M UTC")
    return expires_at.astimezone(timezone.utc).strftime("%B %d, %Y at %H:%M UTC")


def _upload_instructions() -> str:
    allowed = ", ".join(ext.upper() for ext in settings.allowed_upload_extensions)
    max_mb = settings.max_upload_bytes // (1024 * 1024)
    return f"Accepted file types: {allowed}. Maximum size per file: {max_mb} MB."


async def send_verification_code_email(
    session: AsyncSession,
    *,
    to_email: str,
    full_name: str,
    code: str,
    purpose: str,
    firm_id: UUID | None = None,
) -> EmailOutbox:
    subject, action = _VERIFICATION_COPY.get(
        purpose, ("Your CloseRoom code", "Verify your email address")
    )
    intro = (
        f"Use this code to reset your CloseRoom password: {code}"
        if purpose == "reset_password"
        else f"Use this code to {action.lower()}: {code}"
    )
    closing = (
        "If you did not ask to reset your password, you can ignore this email."
        if purpose == "reset_password"
        else "If this wasn't you, you can ignore this email."
    )
    body = "\n".join(
        [
            f"Hi {full_name},",
            "",
            intro,
            "",
            "This code expires in 10 minutes.",
            closing,
            "",
            "Thank you,",
            "CloseRoom",
        ]
    )
    return await queue_email(
        session,
        to_email=to_email,
        subject=subject,
        body=body,
        kind=purpose,
        firm_id=firm_id,
    )


async def send_magic_link_email(
    session: AsyncSession,
    *,
    to_email: str,
    firm_name: str,
    client_name: str,
    request_title: str,
    period_label: str | None,
    due_date: date | None,
    upload_url: str,
    expires_at: datetime,
    outstanding_count: int,
    firm_id: UUID,
    related_type: str = "document_request",
    related_id: UUID,
) -> EmailOutbox:
    subject = f"{firm_name} requested documents: {request_title}"
    body = "\n".join(
        [
            f"Hi {client_name},",
            "",
            f'{firm_name} has requested documents from you for "{request_title}".',
            *_request_lines(
                request_title=request_title,
                period_label=period_label,
                due_date=due_date,
                outstanding_count=outstanding_count,
            ),
            "",
            "Open your secure upload page to see the checklist and upload files:",
            upload_url,
            "",
            f"This link expires on {_format_expiry(expires_at)}.",
            _upload_instructions(),
            "",
            "If you were not expecting this request, you can ignore this email.",
            "",
            "Thank you,",
            f"{firm_name} (sent via CloseRoom)",
        ]
    )
    return await queue_email(
        session,
        to_email=to_email,
        subject=subject,
        body=body,
        kind=EMAIL_KIND_MAGIC_LINK,
        firm_id=firm_id,
        related_type=related_type,
        related_id=related_id,
    )


_REMINDER_INTROS: dict[str, str] = {
    "before_due": "This is a friendly reminder that your documents are due soon.",
    "overdue": "This is a reminder that your documents are now overdue.",
    "manual": "This is a reminder that your documents are still outstanding.",
}


async def send_reminder_email(
    session: AsyncSession,
    *,
    to_email: str,
    firm_name: str,
    client_name: str,
    request_title: str,
    period_label: str | None,
    due_date: date | None,
    upload_url: str,
    kind: str,
    outstanding_count: int,
    firm_id: UUID,
    related_type: str = "document_request",
    related_id: UUID,
) -> EmailOutbox:
    intro = _REMINDER_INTROS.get(kind, "This is a reminder that your documents are still outstanding.")
    subject_prefix = "Overdue" if kind == "overdue" else "Reminder"
    subject = f"{subject_prefix}: {request_title} — {firm_name}"
    body = "\n".join(
        [
            f"Hi {client_name},",
            "",
            f"{intro} ({firm_name})",
            "",
            *_request_lines(
                request_title=request_title,
                period_label=period_label,
                due_date=due_date,
                outstanding_count=outstanding_count,
            ),
            "",
            "Upload the outstanding documents here:",
            upload_url,
            "",
            _upload_instructions(),
            "",
            "If you have already sent these documents, please ignore this email.",
            "",
            "Thank you,",
            f"{firm_name} (sent via CloseRoom)",
        ]
    )
    return await queue_email(
        session,
        to_email=to_email,
        subject=subject,
        body=body,
        kind=str(kind),
        firm_id=firm_id,
        related_type=related_type,
        related_id=related_id,
    )


EmailSender = Callable[..., Awaitable[None]]


async def process_pending_emails(
    session: AsyncSession,
    *,
    sender: EmailSender | None = None,
    limit: int = 50,
) -> dict[str, int]:
    """Send up to ``limit`` unsent outbox rows, recording attempts and errors.

    Only flushes — the caller (CLI job / request dependency) commits.
    Returns ``{"sent": n, "failed": m}``.
    """
    now = datetime.now(timezone.utc)
    send = sender or email_transport.send_email
    pending = await EmailOutboxRepository(session).list_pending(limit=limit)
    sent = 0
    failed = 0
    for email in pending:
        try:
            await send(to_email=email.to_email, subject=email.subject, body=email.body)
        except Exception as exc:
            email.attempts += 1
            email.last_error = str(exc)[:500]
            failed += 1
        else:
            email.sent_at = now
            email.body = "[redacted after sending]"
            sent += 1
    await session.flush()
    return {"sent": sent, "failed": failed}
