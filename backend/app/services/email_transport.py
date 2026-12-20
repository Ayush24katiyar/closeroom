"""Email delivery over SMTP or Brevo's HTTPS API.

SMTP is used when ``SMTP_HOST``, ``SMTP_USERNAME`` and ``SMTP_PASSWORD`` are all set;
otherwise the Brevo API is used when ``BREVO_API_KEY`` is set. When no transport is
configured the sender is a no-op dev stub (logs recipient and subject only, never the
body) and is treated as delivered.
"""

import asyncio
import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

_BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email"


class EmailTransportError(Exception):
    """Raised when the provider rejects or cannot receive a message."""


def is_configured() -> bool:
    has_sender = bool(settings.email_from_email)
    has_smtp = bool(
        settings.smtp_host and settings.smtp_username and settings.smtp_password
    )
    return has_sender and (has_smtp or bool(settings.brevo_api_key))


def _smtp_configured() -> bool:
    return bool(
        settings.smtp_host and settings.smtp_username and settings.smtp_password
    )


def _send_via_smtp(*, to_email: str, subject: str, body: str) -> None:
    message = EmailMessage()
    message["From"] = formataddr(
        (settings.email_from_name, settings.email_from_email)
    )
    message["To"] = to_email
    message["Subject"] = subject
    message.set_content(body)
    try:
        if settings.smtp_port == 465:
            with smtplib.SMTP_SSL(
                settings.smtp_host,
                settings.smtp_port,
                timeout=15,
                context=ssl.create_default_context(),
            ) as client:
                client.login(settings.smtp_username, settings.smtp_password)
                client.send_message(message)
        else:
            with smtplib.SMTP(
                settings.smtp_host, settings.smtp_port, timeout=15
            ) as client:
                client.ehlo()
                client.starttls(context=ssl.create_default_context())
                client.ehlo()
                client.login(settings.smtp_username, settings.smtp_password)
                client.send_message(message)
    except (smtplib.SMTPException, OSError) as exc:
        # Error text from smtplib does not include credentials, but wrap generically.
        raise EmailTransportError(f"SMTP send failed: {exc}") from exc


async def send_email(*, to_email: str, subject: str, body: str) -> None:
    if _smtp_configured():
        await asyncio.to_thread(
            _send_via_smtp, to_email=to_email, subject=subject, body=body
        )
        return

    if not settings.brevo_api_key:
        logger.warning(
            "email transport not configured; skipping send to=%s subject=%s",
            to_email,
            subject,
        )
        return

    payload = {
        "sender": {
            "name": settings.email_from_name,
            "email": settings.email_from_email,
        },
        "to": [{"email": to_email}],
        "subject": subject,
        "textContent": body,
    }
    headers = {
        "api-key": settings.brevo_api_key,
        "accept": "application/json",
        "content-type": "application/json",
    }
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.post(_BREVO_SEND_URL, headers=headers, json=payload)
    except httpx.HTTPError as exc:
        raise EmailTransportError(f"Email transport request failed: {exc}") from exc
    if not 200 <= response.status_code < 300:
        raise EmailTransportError(f"Email transport returned {response.status_code}")
