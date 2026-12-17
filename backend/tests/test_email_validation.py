"""Deliverability checks run before creating an account or queueing an OTP."""

import uuid

import dns.asyncresolver
import dns.exception
import dns.rdata
import dns.rdataclass
import dns.rdatatype
import dns.resolver
import pytest
from sqlalchemy import func, select

from app.core.config import settings
from app.models.email import EmailOutbox
from app.models.firm import Firm
from app.models.user import User
from app.services import email_validation


def _payload(email: str) -> dict:
    return {
        "firm_name": f"Firm {uuid.uuid4().hex[:8]}",
        "full_name": "Dana Whitfield",
        "email": email,
        "password": "correct-horse-battery",
    }


def _mx(text: str):
    return dns.rdata.from_text(dns.rdataclass.IN, dns.rdatatype.MX, text)


def _install_stub(monkeypatch, result):
    async def _stub(domain: str):
        return result

    monkeypatch.setattr(email_validation, "_domain_accepts_mail", _stub)


class _FakeResolver:
    def __init__(self, responses):
        self.responses = responses
        self.lifetime = None
        self.timeout = None

    async def resolve(self, domain, rdtype):
        outcome = self.responses.get(rdtype)
        if outcome is None:
            raise dns.resolver.NoAnswer()
        if isinstance(outcome, Exception):
            raise outcome
        return outcome


def _fake_resolver(monkeypatch, responses):
    monkeypatch.setattr(
        dns.asyncresolver,
        "Resolver",
        lambda: _FakeResolver(responses),
    )


# ------------------------------------------------------------------- pure helpers


def test_is_disposable_domain_checks_domain_and_parents():
    assert email_validation.is_disposable_domain("mailinator.com") is True
    assert email_validation.is_disposable_domain("sub.mailinator.com") is True
    assert email_validation.is_disposable_domain("MAILINATOR.COM") is True
    assert email_validation.is_disposable_domain("gmail.com") is False
    assert email_validation.is_disposable_domain("example.com") is False


@pytest.mark.parametrize(
    ("domain", "expected"),
    [
        ("gmai.com", "gmail.com"),
        ("gmail.con", "gmail.com"),
        ("yaho.com", "yahoo.com"),
        ("outlok.com", "outlook.com"),
        ("gmail.com", None),
        ("example.com", None),
    ],
)
def test_suggest_domain(domain, expected):
    assert email_validation.suggest_domain(domain) == expected


# --------------------------------------------------------------- DNS verdict parser


async def test_domain_accepts_mail_mx_present(monkeypatch):
    _fake_resolver(monkeypatch, {"MX": [_mx("10 mx.gmail.com.")]})
    assert await email_validation._domain_accepts_mail("gmail.com") is True


async def test_domain_accepts_mail_null_mx_is_false(monkeypatch):
    _fake_resolver(monkeypatch, {"MX": [_mx("0 .")]})
    assert await email_validation._domain_accepts_mail("example.com") is False


async def test_domain_accepts_mail_nxdomain_is_false(monkeypatch):
    _fake_resolver(monkeypatch, {"MX": dns.resolver.NXDOMAIN()})
    assert await email_validation._domain_accepts_mail("nope.invalid") is False


async def test_domain_accepts_mail_falls_back_to_a_record(monkeypatch):
    _fake_resolver(monkeypatch, {"A": ["192.0.2.1"]})
    assert await email_validation._domain_accepts_mail("example.com") is True


async def test_domain_accepts_mail_no_mx_and_no_addresses_is_false(monkeypatch):
    _fake_resolver(monkeypatch, {})
    assert await email_validation._domain_accepts_mail("example.com") is False


async def test_domain_accepts_mail_timeout_is_none(monkeypatch):
    _fake_resolver(monkeypatch, {"MX": dns.exception.Timeout()})
    assert await email_validation._domain_accepts_mail("example.com") is None


# --------------------------------------------------------------------- API wiring


async def test_register_rejects_disposable_domain_without_creating_rows(
    api_client, db_session, monkeypatch
):
    monkeypatch.setattr(settings, "email_dns_validation", True)

    response = await api_client.post(
        "/auth/register",
        json=_payload(f"owner-{uuid.uuid4().hex[:8]}@mailinator.com"),
    )

    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "invalid_email"
    assert body["detail"] == (
        "Disposable email addresses aren't supported. Use a permanent inbox."
    )
    for model in (User, Firm, EmailOutbox):
        count = await db_session.scalar(select(func.count()).select_from(model))
        assert count == 0


async def test_register_suggests_gmail_for_typo(
    api_client, db_session, monkeypatch
):
    monkeypatch.setattr(settings, "email_dns_validation", True)
    _install_stub(monkeypatch, False)

    response = await api_client.post(
        "/auth/register",
        json=_payload(f"owner-{uuid.uuid4().hex[:8]}@gmai.com"),
    )

    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "invalid_email"
    assert "@gmail.com" in body["detail"]
    assert body["errors"]["suggested_domain"] == "gmail.com"
    assert await db_session.scalar(select(func.count()).select_from(User)) == 0


async def test_register_allows_typo_like_domain_when_dns_accepts_mail(
    api_client, monkeypatch
):
    monkeypatch.setattr(settings, "email_dns_validation", True)
    _install_stub(monkeypatch, True)

    response = await api_client.post(
        "/auth/register",
        json=_payload(f"owner-{uuid.uuid4().hex[:8]}@gmail.co"),
    )

    assert response.status_code == 201, response.text
    assert response.json()["user"]["email"].endswith("@gmail.co")


async def test_register_rejects_domain_without_mail_records(
    api_client, db_session, monkeypatch
):
    monkeypatch.setattr(settings, "email_dns_validation", True)
    _install_stub(monkeypatch, False)

    response = await api_client.post(
        "/auth/register",
        json=_payload(f"owner-{uuid.uuid4().hex[:8]}@example.com"),
    )

    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "invalid_email"
    assert body["detail"] == (
        "That email domain can't receive mail. Check the address for typos and try again."
    )
    assert await db_session.scalar(select(func.count()).select_from(User)) == 0


async def test_register_allows_domain_when_dns_is_inconclusive(
    api_client, monkeypatch
):
    monkeypatch.setattr(settings, "email_dns_validation", True)
    _install_stub(monkeypatch, None)

    response = await api_client.post(
        "/auth/register",
        json=_payload(f"owner-{uuid.uuid4().hex[:8]}@example.com"),
    )

    assert response.status_code == 201
    assert response.json()["user"]["email_verified"] is False


async def test_register_allows_gmail_when_dns_confirms_mail(api_client, monkeypatch):
    monkeypatch.setattr(settings, "email_dns_validation", True)
    _install_stub(monkeypatch, True)

    response = await api_client.post(
        "/auth/register",
        json=_payload(f"owner-{uuid.uuid4().hex[:8]}@gmail.com"),
    )

    assert response.status_code == 201
    assert response.json()["user"]["email"] == response.json()["user"]["email"].lower()
