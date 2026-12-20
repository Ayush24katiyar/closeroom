"""Email transport tests: SMTP delivery, failure wrapping, and dev stub."""

import smtplib

import pytest

from app.core.config import settings
from app.services import email_transport
from app.services.email_transport import EmailTransportError, is_configured, send_email


class _FakeSMTP:
    instances: list["_FakeSMTP"] = []

    def __init__(self, host, port, timeout=None, **kwargs):
        self.host = host
        self.port = port
        self.timeout = timeout
        self.calls: list[object] = []
        self.messages: list = []
        _FakeSMTP.instances.append(self)

    def __enter__(self):
        return self

    def __exit__(self, *exc_info):
        return False

    def ehlo(self):
        self.calls.append("ehlo")

    def starttls(self, context=None):
        self.calls.append("starttls")

    def login(self, username, password):
        self.calls.append(("login", username, password))

    def send_message(self, message):
        self.calls.append("send_message")
        self.messages.append(message)


@pytest.fixture()
def smtp_settings(monkeypatch):
    _FakeSMTP.instances = []
    monkeypatch.setattr(settings, "smtp_host", "smtp-relay.brevo.com")
    monkeypatch.setattr(settings, "smtp_port", 587)
    monkeypatch.setattr(settings, "smtp_username", "user@example.com")
    monkeypatch.setattr(settings, "smtp_password", "smtp-secret")
    monkeypatch.setattr(settings, "email_from_email", "noreply@closeroom.test")
    monkeypatch.setattr(settings, "email_from_name", "CloseRoom")
    monkeypatch.setattr(settings, "brevo_api_key", "")
    monkeypatch.setattr(email_transport.smtplib, "SMTP", _FakeSMTP)
    return _FakeSMTP


async def test_send_email_uses_smtp_when_configured(smtp_settings):
    await send_email(
        to_email="client@example.com",
        subject="Your code",
        body="Use code 123456 to verify.",
    )

    assert is_configured() is True
    assert len(smtp_settings.instances) == 1
    client = smtp_settings.instances[0]
    assert client.host == "smtp-relay.brevo.com"
    assert client.port == 587
    assert client.timeout == 15
    assert client.calls == [
        "ehlo",
        "starttls",
        "ehlo",
        ("login", "user@example.com", "smtp-secret"),
        "send_message",
    ]
    assert len(client.messages) == 1
    message = client.messages[0]
    assert message["From"] == "CloseRoom <noreply@closeroom.test>"
    assert message["To"] == "client@example.com"
    assert message["Subject"] == "Your code"
    assert message.get_content().strip() == "Use code 123456 to verify."
    assert message.get_content_type() == "text/plain"


async def test_send_email_wraps_smtp_failure_in_transport_error(
    monkeypatch, smtp_settings
):
    class _FailingSMTP(_FakeSMTP):
        def login(self, username, password):
            raise smtplib.SMTPAuthenticationError(535, b"bad credentials")

    monkeypatch.setattr(email_transport.smtplib, "SMTP", _FailingSMTP)

    with pytest.raises(EmailTransportError) as exc_info:
        await send_email(
            to_email="client@example.com",
            subject="Your code",
            body="Use code 123456 to verify.",
        )

    assert "smtp-secret" not in str(exc_info.value)
    assert exc_info.value.__cause__ is not None


async def test_send_email_is_stub_when_unconfigured(monkeypatch, caplog):
    monkeypatch.setattr(settings, "smtp_host", "")
    monkeypatch.setattr(settings, "smtp_port", 587)
    monkeypatch.setattr(settings, "smtp_username", "")
    monkeypatch.setattr(settings, "smtp_password", "")
    monkeypatch.setattr(settings, "email_from_email", "")
    monkeypatch.setattr(settings, "brevo_api_key", "")

    def _boom(*args, **kwargs):
        raise AssertionError("SMTP must not be called when unconfigured")

    monkeypatch.setattr(email_transport.smtplib, "SMTP", _boom)
    monkeypatch.setattr(email_transport.smtplib, "SMTP_SSL", _boom)

    assert is_configured() is False
    with caplog.at_level("WARNING", logger=email_transport.__name__):
        await send_email(
            to_email="client@example.com",
            subject="Your code",
            body="Use code 123456 to verify.",
        )

    assert any("client@example.com" in rec.message for rec in caplog.records)
    assert all("123456" not in rec.message for rec in caplog.records)
