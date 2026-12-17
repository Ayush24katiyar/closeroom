"""Email delivery over Brevo's HTTPS API.

When ``BREVO_API_KEY`` is empty the sender is a no-op dev stub (logs recipient and
subject only, never the body) and is treated as delivered.
"""

import logging

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

_BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email"


class EmailTransportError(Exception):
    """Raised when the provider rejects or cannot receive a message."""


async def send_email(*, to_email: str, subject: str, body: str) -> None:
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
