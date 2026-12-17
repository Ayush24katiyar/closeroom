"""Trusted-proxy client IP resolution and X-Forwarded-For rate-limit hardening."""

import uuid

from starlette.requests import Request

from app.core.config import settings
from app.core.rate_limit import client_ip, reset_rate_limits


def _request(peer: str, xff: str | None = None) -> Request:
    headers = []
    if xff is not None:
        headers.append((b"x-forwarded-for", xff.encode("latin-1")))
    scope = {
        "type": "http",
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": "/",
        "raw_path": b"/",
        "query_string": b"",
        "headers": headers,
        "client": (peer, 12345),
        "server": ("testserver", 80),
    }
    return Request(scope)


def test_xff_ignored_from_untrusted_peer(monkeypatch):
    monkeypatch.setattr(settings, "trusted_proxy_ips", "")
    assert client_ip(_request("127.0.0.1", "8.8.8.8")) == "127.0.0.1"


def test_xff_trusted_peer_single_ip(monkeypatch):
    monkeypatch.setattr(settings, "trusted_proxy_ips", "127.0.0.1")
    assert client_ip(_request("127.0.0.1", "8.8.8.8")) == "8.8.8.8"


def test_xff_trusted_peer_cidr_walks_right_to_left(monkeypatch):
    monkeypatch.setattr(settings, "trusted_proxy_ips", "10.0.0.0/8")
    request = _request("10.0.0.5", "9.9.9.9, 8.8.8.8")
    assert client_ip(request) == "8.8.8.8"


def test_xff_skips_chain_of_trusted_proxies(monkeypatch):
    monkeypatch.setattr(
        settings, "trusted_proxy_ips", "10.0.0.0/8, 192.168.1.1"
    )
    request = _request("10.0.0.5", "203.0.113.7, 10.1.2.3, 192.168.1.1")
    assert client_ip(request) == "203.0.113.7"


def test_xff_invalid_or_blank_falls_back_to_peer(monkeypatch):
    monkeypatch.setattr(settings, "trusted_proxy_ips", "10.0.0.1")
    assert client_ip(_request("10.0.0.1", "not-an-ip")) == "10.0.0.1"
    assert client_ip(_request("10.0.0.1", "  ,  ")) == "10.0.0.1"
    assert client_ip(_request("10.0.0.1")) == "10.0.0.1"


def test_xff_handles_ports_and_ipv6(monkeypatch):
    monkeypatch.setattr(settings, "trusted_proxy_ips", "::1")
    request = _request("::1", "[2001:db8::1]:443, 8.8.4.4:8080")
    assert client_ip(request) == "8.8.4.4"
    assert client_ip(_request("::1", "[2001:db8::1]:443")) == "2001:db8::1"


def test_wildcard_trusted_proxy_ips_trusts_nobody(monkeypatch):
    monkeypatch.setattr(settings, "trusted_proxy_ips", "*")
    assert client_ip(_request("127.0.0.1", "8.8.8.8")) == "127.0.0.1"


async def test_rotating_xff_does_not_reset_login_rate_limit(api_client, monkeypatch):
    monkeypatch.setattr(settings, "rate_limit_enabled", True)
    monkeypatch.setattr(settings, "trusted_proxy_ips", "")
    reset_rate_limits()
    email = f"xff-{uuid.uuid4().hex[:10]}@example.com"

    for i in range(10):
        response = await api_client.post(
            "/auth/login",
            json={"email": email, "password": "wrong-password"},
            headers={"X-Forwarded-For": f"203.0.113.{i + 1}"},
        )
        assert response.status_code == 401

    blocked = await api_client.post(
        "/auth/login",
        json={"email": email, "password": "wrong-password"},
        headers={"X-Forwarded-For": "203.0.113.200"},
    )
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "rate_limited"


async def test_email_change_request_rate_limit_blocks_sixth(api_client, monkeypatch):
    monkeypatch.setattr(settings, "rate_limit_enabled", True)
    monkeypatch.setattr(settings, "trusted_proxy_ips", "")
    payload = {
        "firm_name": f"Proxy Firm {uuid.uuid4().hex[:8]}",
        "full_name": "Proxy Owner",
        "email": f"owner-{uuid.uuid4().hex[:10]}@example.com",
        "password": "correct-horse-battery",
    }
    registered = await api_client.post("/auth/register", json=payload)
    assert registered.status_code == 201, registered.text
    reset_rate_limits()

    new_email = f"new-{uuid.uuid4().hex[:10]}@example.com"
    for _ in range(5):
        response = await api_client.post(
            "/auth/email/request",
            json={"new_email": new_email, "current_password": "wrong-password"},
        )
        assert response.status_code == 400

    blocked = await api_client.post(
        "/auth/email/request",
        json={"new_email": new_email, "current_password": "wrong-password"},
    )
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "rate_limited"
