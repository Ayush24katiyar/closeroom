"""Immediate OTP email delivery tests using a fake SMTP transport."""

import re
import uuid

from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.user import User
from app.services import email_transport


class _FakeSMTP:
    instances: list["_FakeSMTP"] = []

    def __init__(self, host, port, timeout=None, **kwargs):
        self.host = host
        self.port = port
        self.messages: list = []
        _FakeSMTP.instances.append(self)

    def __enter__(self):
        return self

    def __exit__(self, *exc_info):
        return False

    def ehlo(self):
        pass

    def starttls(self, context=None):
        pass

    def login(self, username, password):
        pass

    def send_message(self, message):
        self.messages.append(message)


def _configure_smtp(monkeypatch):
    _FakeSMTP.instances = []
    monkeypatch.setattr(settings, "smtp_host", "smtp-relay.brevo.com")
    monkeypatch.setattr(settings, "smtp_port", 587)
    monkeypatch.setattr(settings, "smtp_username", "user@example.com")
    monkeypatch.setattr(settings, "smtp_password", "smtp-secret")
    monkeypatch.setattr(settings, "email_from_email", "noreply@closeroom.test")
    monkeypatch.setattr(settings, "email_from_name", "CloseRoom")
    monkeypatch.setattr(settings, "brevo_api_key", "")
    monkeypatch.setattr(email_transport.smtplib, "SMTP", _FakeSMTP)


def _sent_messages() -> list:
    return [msg for client in _FakeSMTP.instances for msg in client.messages]


def _extract_code(message) -> str:
    match = re.search(r"\b(\d{6})\b", message.get_content())
    assert match is not None, message.get_content()
    return match.group(1)


def _register_payload(email: str | None = None) -> dict:
    return {
        "firm_name": f"Firm {uuid.uuid4().hex[:8]}",
        "full_name": "Dana Whitfield",
        "email": email or f"owner-{uuid.uuid4().hex[:10]}@example.com",
        "password": "correct-horse-battery",
    }


async def _register(api_client) -> dict:
    payload = _register_payload()
    response = await api_client.post("/auth/register", json=payload)
    assert response.status_code == 201, response.text
    return payload


async def test_register_sends_verification_code_immediately_when_smtp_configured(
    api_client, test_database, monkeypatch
):
    _configure_smtp(monkeypatch)

    payload = await _register(api_client)

    messages = _sent_messages()
    assert len(messages) == 1
    message = messages[0]
    assert message["To"] == payload["email"].lower()
    assert "Verify" in message["Subject"]
    code = _extract_code(message)

    async with test_database.sessionmaker() as fresh:
        row = await fresh.scalar(
            select(EmailOutbox).where(EmailOutbox.kind == "verify_email")
        )
        assert row is not None
        assert row.sent_at is not None
        assert row.body == "[redacted after sending]"

    confirm = await api_client.post(
        "/auth/email/verify/confirm", json={"code": code}
    )
    assert confirm.status_code == 200
    assert confirm.json()["user"]["email_verified"] is True


async def test_register_keeps_outbox_body_when_transport_unconfigured(
    api_client, test_database, monkeypatch
):
    monkeypatch.setattr(settings, "smtp_host", "")
    monkeypatch.setattr(settings, "smtp_username", "")
    monkeypatch.setattr(settings, "smtp_password", "")
    monkeypatch.setattr(settings, "email_from_email", "")
    monkeypatch.setattr(settings, "brevo_api_key", "")

    def _boom(*args, **kwargs):
        raise AssertionError("SMTP must not be called when unconfigured")

    monkeypatch.setattr(email_transport.smtplib, "SMTP", _boom)
    monkeypatch.setattr(email_transport.smtplib, "SMTP_SSL", _boom)

    payload = await _register(api_client)

    async with test_database.sessionmaker() as fresh:
        row = await fresh.scalar(
            select(EmailOutbox).where(EmailOutbox.kind == "verify_email")
        )
        assert row is not None
        assert row.to_email == payload["email"].lower()
        assert row.sent_at is None
        assert row.attempts == 0
        assert re.search(r"\b(\d{6})\b", row.body) is not None


async def test_forgot_password_sends_reset_code_immediately_when_smtp_configured(
    api_client, db_session, test_database, monkeypatch
):
    _configure_smtp(monkeypatch)
    email = f"seed-{uuid.uuid4().hex[:10]}@example.com"
    firm = Firm(name=f"Seed Firm {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=email,
        password_hash=hash_password("seed-password-1"),
        full_name="Seed User",
        role="owner",
    )
    db_session.add(user)
    await db_session.commit()

    response = await api_client.post(
        "/auth/password/forgot", json={"email": email}
    )

    assert response.status_code == 204
    messages = _sent_messages()
    assert len(messages) == 1
    message = messages[0]
    assert message["To"] == email
    assert message["Subject"] == "Reset your CloseRoom password"
    code = _extract_code(message)

    async with test_database.sessionmaker() as fresh:
        row = await fresh.scalar(
            select(EmailOutbox).where(EmailOutbox.kind == "reset_password")
        )
        assert row is not None
        assert row.sent_at is not None
        assert row.body == "[redacted after sending]"

    reset = await api_client.post(
        "/auth/password/reset",
        json={"email": email, "code": code, "new_password": "reset-password-1"},
    )
    assert reset.status_code == 204
