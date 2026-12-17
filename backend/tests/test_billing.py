"""Billing paywall: signed Stripe webhook entitlements and server-side gating."""

import hashlib
import hmac
import json
import time
import uuid
from datetime import datetime, timedelta, timezone
from uuid import UUID

import pytest
from sqlalchemy import func, select, update

from app.core.config import Settings, settings
from app.core.errors import ConflictError
from app.core.security import create_access_token
from app.models.billing import BillingCustomer, StripeEvent, Subscription
from app.models.firm import Firm
from app.models.user import User
from app.services import billing_service

SECRET = "whsec_test_secret"
FUTURE_PERIOD_END = 4102444800  # 2100-01-01T00:00:00Z


def _enable_billing(monkeypatch) -> None:
    monkeypatch.setattr(settings, "billing_enabled", True)
    monkeypatch.setattr(settings, "stripe_webhook_secret", SECRET)
    monkeypatch.setattr(
        settings, "stripe_price_plan_map", "price_pro:pro,price_team:team"
    )
    monkeypatch.setattr(settings, "billing_past_due_grace_days", 3)
    monkeypatch.setattr(settings, "stripe_webhook_tolerance_seconds", 300)


async def _make_firm_user(db_session, *, name: str = "Billing Firm"):
    firm = Firm(name=f"{name} {uuid.uuid4().hex[:8]}")
    db_session.add(firm)
    await db_session.flush()
    user = User(
        firm_id=firm.id,
        email=f"owner-{uuid.uuid4().hex[:10]}@example.com",
        password_hash=None,
        full_name="Billing Owner",
        role="owner",
        email_verified_at=datetime.now(timezone.utc),
    )
    db_session.add(user)
    await db_session.commit()
    token = create_access_token(user.id, firm.id)
    return firm, user, {"Authorization": f"Bearer {token}"}


async def _bind_customer(db_session, firm_id: UUID, customer_id: str) -> None:
    await billing_service.record_customer(
        db_session, firm_id=firm_id, stripe_customer_id=customer_id
    )
    await db_session.commit()


def _sub_event(
    event_id: str = "evt_1",
    event_type: str = "customer.subscription.created",
    *,
    created: int = 1000,
    sub_id: str = "sub_1",
    customer: str = "cus_1",
    status: str = "active",
    price: str = "price_pro",
    firm_id: UUID | None = None,
    metadata: dict | None = None,
    include_items: bool = True,
    current_period_end: int | None = FUTURE_PERIOD_END,
) -> dict:
    obj: dict = {
        "id": sub_id,
        "customer": customer,
        "status": status,
        "current_period_end": current_period_end,
    }
    if metadata is not None:
        obj["metadata"] = metadata
    elif firm_id is not None:
        obj["metadata"] = {"firm_id": str(firm_id)}
    if include_items:
        obj["items"] = {"data": [{"price": {"id": price}}]}
    return {
        "id": event_id,
        "type": event_type,
        "created": created,
        "data": {"object": obj},
    }


def _sign(payload: bytes, *, secret: str = SECRET, timestamp: int | None = None):
    t = int(time.time()) if timestamp is None else timestamp
    sig = hmac.new(secret.encode(), f"{t}.".encode() + payload, hashlib.sha256).hexdigest()
    return f"t={t},v1={sig}"


async def _post_webhook(
    api_client,
    event: dict,
    *,
    secret: str = SECRET,
    timestamp: int | None = None,
    body_override: bytes | None = None,
    header_override: str | None = None,
    omit_header: bool = False,
):
    body = body_override if body_override is not None else json.dumps(event).encode()
    headers = {"Content-Type": "application/json"}
    if not omit_header:
        headers["Stripe-Signature"] = (
            header_override
            if header_override is not None
            else _sign(body, secret=secret, timestamp=timestamp)
        )
    return await api_client.post("/billing/webhook", content=body, headers=headers)


async def _subscription(test_database, firm_id: UUID) -> Subscription | None:
    async with test_database.sessionmaker() as session:
        return await session.scalar(
            select(Subscription).where(Subscription.firm_id == firm_id)
        )


async def _counts(test_database) -> tuple[int, int]:
    async with test_database.sessionmaker() as session:
        subs = await session.scalar(select(func.count()).select_from(Subscription))
        events = await session.scalar(select(func.count()).select_from(StripeEvent))
    return int(subs or 0), int(events or 0)


# ------------------------------------------------------------------ config


def test_price_plan_map_parsing_skips_malformed_and_duplicates():
    cfg = Settings(
        _env_file=None,
        secret_key="a" * 40,
        stripe_price_plan_map=(
            " price_a : pro , malformed, :noplan, price_b:, ,price_c:team,"
            "price_a:other,price_d: team "
        ),
    )
    assert cfg.price_plan_map == {
        "price_a": "pro",
        "price_c": "team",
        "price_d": "team",
    }


def test_parse_and_verify_signature_edge_cases():
    payload = b'{"id":"evt"}'
    ts = int(time.time())
    assert billing_service.parse_and_verify_signature(
        payload, "", secret=SECRET, tolerance_seconds=300, now_ts=ts
    ) is False
    assert billing_service.parse_and_verify_signature(
        payload, _sign(payload, timestamp=ts), secret="", tolerance_seconds=300, now_ts=ts
    ) is False
    assert billing_service.parse_and_verify_signature(
        payload, f"t={ts}", secret=SECRET, tolerance_seconds=300, now_ts=ts
    ) is False
    assert billing_service.parse_and_verify_signature(
        payload,
        f"t={ts},v1=deadbeef,{_sign(payload, timestamp=ts)}",
        secret=SECRET,
        tolerance_seconds=300,
        now_ts=ts,
    ) is True


# --------------------------------------------------------- disabled / no subs


async def test_billing_disabled_is_a_noop(api_client, db_session):
    _firm, _user, headers = await _make_firm_user(db_session)

    clients = await api_client.get("/clients", headers=headers)
    assert clients.status_code == 200

    entitlement = await api_client.get("/billing/entitlement", headers=headers)
    assert entitlement.status_code == 200
    body = entitlement.json()
    assert body["billing_enabled"] is False
    assert body["entitled"] is True
    assert body["status"] is None
    assert body["plan"] is None

    event = _sub_event(firm_id=uuid.uuid4())
    hook = await _post_webhook(api_client, event)
    assert hook.status_code == 404


async def test_billing_enabled_without_subscription_denies_business_routes(
    api_client, db_session, monkeypatch
):
    _enable_billing(monkeypatch)
    _firm, _user, headers = await _make_firm_user(db_session)

    for path in ("/clients", "/dashboard/summary", "/audit"):
        response = await api_client.get(path, headers=headers)
        assert response.status_code == 402, path
        assert response.json()["code"] == "entitlement_required"

    me = await api_client.get("/auth/me", headers=headers)
    assert me.status_code == 200

    entitlement = await api_client.get("/billing/entitlement", headers=headers)
    assert entitlement.status_code == 200
    assert entitlement.json()["billing_enabled"] is True
    assert entitlement.json()["entitled"] is False


# --------------------------------------------------------- active / trialing


async def test_active_and_trialing_subscription_grants_access(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm, _user, headers = await _make_firm_user(db_session)
    await _bind_customer(db_session, firm.id, "cus_1")

    created = await _post_webhook(
        api_client, _sub_event(firm_id=firm.id, status="active")
    )
    assert created.status_code == 200
    assert created.json() == {"received": True, "status": "processed"}

    clients = await api_client.get("/clients", headers=headers)
    assert clients.status_code == 200

    entitlement = await api_client.get("/billing/entitlement", headers=headers)
    body = entitlement.json()
    assert body["entitled"] is True
    assert body["status"] == "active"
    assert body["plan"] == "pro"

    trialing = await _post_webhook(
        api_client,
        _sub_event(
            "evt_2",
            "customer.subscription.updated",
            created=2000,
            firm_id=firm.id,
            status="trialing",
            price="price_team",
        ),
    )
    assert trialing.json()["status"] == "processed"
    assert (await api_client.get("/clients", headers=headers)).status_code == 200
    entitlement = await api_client.get("/billing/entitlement", headers=headers)
    assert entitlement.json()["status"] == "trialing"
    assert entitlement.json()["plan"] == "team"

    sub = await _subscription(test_database, firm.id)
    assert sub is not None
    assert sub.stripe_subscription_id == "sub_1"
    assert sub.current_period_end == datetime.fromtimestamp(
        FUTURE_PERIOD_END, tz=timezone.utc
    )


# ---------------------------------------------------------------- past_due


async def test_past_due_allows_during_grace_and_revokes_after_expiry(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm, _user, headers = await _make_firm_user(db_session)
    await _bind_customer(db_session, firm.id, "cus_1")

    await _post_webhook(api_client, _sub_event(firm_id=firm.id, status="active"))
    assert (await api_client.get("/clients", headers=headers)).status_code == 200

    past_due = await _post_webhook(
        api_client,
        _sub_event(
            "evt_2",
            "customer.subscription.updated",
            created=1500,
            firm_id=firm.id,
            status="past_due",
        ),
    )
    assert past_due.json()["status"] == "processed"
    assert (await api_client.get("/clients", headers=headers)).status_code == 200

    sub = await _subscription(test_database, firm.id)
    assert sub is not None and sub.grace_until is not None
    first_grace = sub.grace_until
    assert first_grace > datetime.now(timezone.utc) + timedelta(days=2)

    repeated = await _post_webhook(
        api_client,
        _sub_event(
            "evt_3",
            "customer.subscription.updated",
            created=2000,
            firm_id=firm.id,
            status="past_due",
        ),
    )
    assert repeated.json()["status"] == "processed"
    sub = await _subscription(test_database, firm.id)
    assert sub is not None and sub.grace_until == first_grace

    async with test_database.sessionmaker() as session:
        await session.execute(
            update(Subscription)
            .where(Subscription.firm_id == firm.id)
            .values(grace_until=datetime.now(timezone.utc) - timedelta(seconds=1))
        )
        await session.commit()

    denied = await api_client.get("/clients", headers=headers)
    assert denied.status_code == 402
    assert denied.json()["code"] == "entitlement_required"


# ------------------------------------------------------- revoking statuses


@pytest.mark.parametrize("status", ["canceled", "unpaid", "incomplete_expired"])
async def test_revoking_statuses_deny_access(
    api_client, db_session, test_database, monkeypatch, status
):
    _enable_billing(monkeypatch)
    firm, _user, headers = await _make_firm_user(db_session)
    await _bind_customer(db_session, firm.id, "cus_1")

    await _post_webhook(api_client, _sub_event(firm_id=firm.id, status="active"))
    assert (await api_client.get("/clients", headers=headers)).status_code == 200

    revoked = await _post_webhook(
        api_client,
        _sub_event(
            "evt_2",
            "customer.subscription.updated",
            created=2000,
            firm_id=firm.id,
            status=status,
        ),
    )
    assert revoked.json()["status"] == "processed"
    response = await api_client.get("/clients", headers=headers)
    assert response.status_code == 402
    assert response.json()["code"] == "entitlement_required"
    sub = await _subscription(test_database, firm.id)
    assert sub is not None and sub.status == status and sub.grace_until is None


async def test_deleted_event_revokes_even_without_price_or_items(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm, _user, headers = await _make_firm_user(db_session)
    await _bind_customer(db_session, firm.id, "cus_1")

    await _post_webhook(api_client, _sub_event(firm_id=firm.id, status="active"))
    assert (await api_client.get("/clients", headers=headers)).status_code == 200

    deleted = await _post_webhook(
        api_client,
        _sub_event(
            "evt_2",
            "customer.subscription.deleted",
            created=2000,
            firm_id=firm.id,
            status="active",
            include_items=False,
        ),
    )
    assert deleted.status_code == 200
    assert deleted.json()["status"] == "processed"
    assert (await api_client.get("/clients", headers=headers)).status_code == 402
    sub = await _subscription(test_database, firm.id)
    assert sub is not None and sub.status == "canceled" and sub.grace_until is None


# ------------------------------------------------------- forged signatures


async def test_forged_or_stale_signatures_rejected_without_state_change(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm, _user, headers = await _make_firm_user(db_session)
    await _bind_customer(db_session, firm.id, "cus_1")
    event = _sub_event(firm_id=firm.id, status="active")

    wrong_secret = await _post_webhook(api_client, event, secret="whsec_wrong")
    assert wrong_secret.status_code == 400
    assert wrong_secret.json()["code"] == "invalid_signature"

    body = json.dumps(event).encode()
    good_header = _sign(body)
    tampered = await _post_webhook(
        api_client,
        event,
        body_override=body.replace(b"active", b"cancel"),
        header_override=good_header,
    )
    assert tampered.status_code == 400
    assert tampered.json()["code"] == "invalid_signature"

    missing = await _post_webhook(api_client, event, omit_header=True)
    assert missing.status_code == 400
    assert missing.json()["code"] == "invalid_signature"

    stale = await _post_webhook(
        api_client, event, timestamp=int(time.time()) - 1000
    )
    assert stale.status_code == 400
    assert stale.json()["code"] == "invalid_signature"

    assert await _counts(test_database) == (0, 0)
    assert (await api_client.get("/clients", headers=headers)).status_code == 402


# ------------------------------------------------------------ replay/dedupe


async def test_replayed_event_id_is_duplicate_noop(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm, _user, headers = await _make_firm_user(db_session)
    await _bind_customer(db_session, firm.id, "cus_1")

    event = _sub_event("evt_1", firm_id=firm.id, status="active", created=1000)
    first = await _post_webhook(api_client, event)
    assert first.json() == {"received": True, "status": "processed"}

    replay = _sub_event("evt_1", firm_id=firm.id, status="canceled", created=9000)
    second = await _post_webhook(api_client, replay)
    assert second.status_code == 200
    assert second.json() == {"received": True, "status": "duplicate"}

    sub = await _subscription(test_database, firm.id)
    assert sub is not None
    assert sub.status == "active" and sub.plan == "pro"
    assert (await api_client.get("/clients", headers=headers)).status_code == 200
    assert await _counts(test_database) == (1, 1)


# -------------------------------------------------------------- cross-tenant


async def test_cross_tenant_and_unbound_customer_events_ignored(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm_a, _ua, headers_a = await _make_firm_user(db_session, name="Firm A")
    firm_b, _ub, headers_b = await _make_firm_user(db_session, name="Firm B")
    await _bind_customer(db_session, firm_a.id, "cus_a")
    await _bind_customer(db_session, firm_b.id, "cus_b")

    mismatch = await _post_webhook(
        api_client,
        _sub_event(
            "evt_1",
            customer="cus_a",
            firm_id=firm_b.id,
            status="active",
        ),
    )
    assert mismatch.status_code == 200
    assert mismatch.json()["status"] == "ignored"

    unbound = await _post_webhook(
        api_client,
        _sub_event(
            "evt_2", customer="cus_unknown", firm_id=firm_a.id, status="active"
        ),
    )
    assert unbound.status_code == 200
    assert unbound.json()["status"] == "ignored"

    assert (await api_client.get("/clients", headers=headers_a)).status_code == 402
    assert (await api_client.get("/clients", headers=headers_b)).status_code == 402
    # Ignored events are not recorded in stripe_events, so retries can succeed later.
    assert await _counts(test_database) == (0, 0)

    # Firm A subscribes; Firm B cannot reuse Firm A's subscription id.
    ok = await _post_webhook(
        api_client, _sub_event("evt_3", customer="cus_a", firm_id=firm_a.id)
    )
    assert ok.json()["status"] == "processed"
    hijack = await _post_webhook(
        api_client,
        _sub_event(
            "evt_4",
            customer="cus_b",
            sub_id="sub_1",
            firm_id=firm_b.id,
            status="active",
        ),
    )
    assert hijack.json()["status"] == "ignored"
    assert await _counts(test_database) == (1, 1)
    async with test_database.sessionmaker() as session:
        recorded = set(await session.scalars(select(StripeEvent.event_id)))
    assert recorded == {"evt_3"}
    assert (await api_client.get("/clients", headers=headers_a)).status_code == 200
    assert (await api_client.get("/clients", headers=headers_b)).status_code == 402


async def test_ignored_event_can_be_retried_after_customer_binding(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm, _user, headers = await _make_firm_user(db_session)

    event = _sub_event("evt_retry", customer="cus_later", firm_id=firm.id, status="active")
    first = await _post_webhook(api_client, event)
    assert first.status_code == 200
    assert first.json()["status"] == "ignored"

    async with test_database.sessionmaker() as session:
        assert (
            await session.scalar(
                select(StripeEvent).where(StripeEvent.event_id == "evt_retry")
            )
            is None
        )

    await _bind_customer(db_session, firm.id, "cus_later")
    retry = await _post_webhook(api_client, event)
    assert retry.status_code == 200
    assert retry.json()["status"] == "processed"
    assert (await api_client.get("/clients", headers=headers)).status_code == 200


async def test_has_entitlement_is_deny_by_default_for_unknown_features(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm, _user, _headers = await _make_firm_user(db_session)
    await _bind_customer(db_session, firm.id, "cus_1")
    created = await _post_webhook(
        api_client, _sub_event(firm_id=firm.id, status="active")
    )
    assert created.json()["status"] == "processed"

    async with test_database.sessionmaker() as session:
        assert await billing_service.has_entitlement(session, firm.id) is True
        assert await billing_service.has_entitlement(session, firm.id, "core") is True
        assert await billing_service.has_entitlement(session, firm.id, "pro") is False


async def test_active_subscription_with_expired_period_end_denies_until_refreshed(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm, _user, headers = await _make_firm_user(db_session)
    await _bind_customer(db_session, firm.id, "cus_1")

    past_period_end = int((datetime.now(timezone.utc) - timedelta(days=1)).timestamp())
    expired = await _post_webhook(
        api_client,
        _sub_event(
            "evt_1",
            firm_id=firm.id,
            status="active",
            current_period_end=past_period_end,
        ),
    )
    assert expired.status_code == 200
    assert expired.json()["status"] == "processed"

    denied = await api_client.get("/clients", headers=headers)
    assert denied.status_code == 402
    assert denied.json()["code"] == "entitlement_required"
    entitlement = await api_client.get("/billing/entitlement", headers=headers)
    assert entitlement.json()["entitled"] is False
    assert entitlement.json()["status"] == "active"

    refreshed = await _post_webhook(
        api_client,
        _sub_event(
            "evt_2",
            "customer.subscription.updated",
            created=2000,
            firm_id=firm.id,
            status="active",
            current_period_end=FUTURE_PERIOD_END,
        ),
    )
    assert refreshed.status_code == 200
    assert refreshed.json()["status"] == "processed"
    assert (await api_client.get("/clients", headers=headers)).status_code == 200
    entitlement = await api_client.get("/billing/entitlement", headers=headers)
    assert entitlement.json()["entitled"] is True


# ----------------------------------------------------------- price tampering


async def test_unknown_price_is_unrecognized_and_denies_access(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm, _user, headers = await _make_firm_user(db_session)
    await _bind_customer(db_session, firm.id, "cus_1")

    event = _sub_event(
        firm_id=firm.id,
        status="active",
        price="price_evil",
        metadata={"firm_id": str(firm.id), "plan": "pro", "price_id": "price_pro"},
    )
    response = await _post_webhook(api_client, event)
    assert response.status_code == 200
    assert response.json()["status"] == "processed"
    assert (await api_client.get("/clients", headers=headers)).status_code == 402

    entitlement = await api_client.get("/billing/entitlement", headers=headers)
    assert entitlement.json()["entitled"] is False
    assert entitlement.json()["status"] == "unrecognized_price"
    assert entitlement.json()["plan"] is None

    sub = await _subscription(test_database, firm.id)
    assert sub is not None
    assert sub.status == "unrecognized_price"
    assert sub.plan == ""
    assert sub.grace_until is None


# ------------------------------------------------------------ out-of-order


async def test_out_of_order_older_active_event_is_stale(
    api_client, db_session, test_database, monkeypatch
):
    _enable_billing(monkeypatch)
    firm, _user, headers = await _make_firm_user(db_session)
    await _bind_customer(db_session, firm.id, "cus_1")

    active = await _post_webhook(
        api_client,
        _sub_event("evt_1", firm_id=firm.id, status="active", created=2000),
    )
    assert active.json()["status"] == "processed"
    assert (await api_client.get("/clients", headers=headers)).status_code == 200

    deleted = await _post_webhook(
        api_client,
        _sub_event(
            "evt_2",
            "customer.subscription.deleted",
            firm_id=firm.id,
            created=3000,
            include_items=False,
        ),
    )
    assert deleted.json()["status"] == "processed"
    assert (await api_client.get("/clients", headers=headers)).status_code == 402

    older = await _post_webhook(
        api_client,
        _sub_event(
            "evt_3",
            "customer.subscription.updated",
            firm_id=firm.id,
            status="active",
            created=2500,
        ),
    )
    assert older.status_code == 200
    assert older.json()["status"] == "stale"
    assert (await api_client.get("/clients", headers=headers)).status_code == 402

    sub = await _subscription(test_database, firm.id)
    assert sub is not None and sub.status == "canceled" and sub.last_event_created == 3000


# -------------------------------------------------------- customer mapping


async def test_record_customer_idempotent_and_conflicts(db_session):
    firm_a, _ua, _ha = await _make_firm_user(db_session, name="Firm A")
    firm_b, _ub, _hb = await _make_firm_user(db_session, name="Firm B")
    firm_a_id, firm_b_id = firm_a.id, firm_b.id

    first = await billing_service.record_customer(
        db_session, firm_id=firm_a_id, stripe_customer_id="cus_a"
    )
    await db_session.commit()
    again = await billing_service.record_customer(
        db_session, firm_id=firm_a_id, stripe_customer_id="cus_a"
    )
    await db_session.commit()
    assert first.id == again.id

    with pytest.raises(ConflictError):
        await billing_service.record_customer(
            db_session, firm_id=firm_a_id, stripe_customer_id="cus_other"
        )
    await db_session.rollback()

    with pytest.raises(ConflictError):
        await billing_service.record_customer(
            db_session, firm_id=firm_b_id, stripe_customer_id="cus_a"
        )
    await db_session.rollback()

    rows = await db_session.scalars(select(BillingCustomer))
    assert len(list(rows)) == 1
