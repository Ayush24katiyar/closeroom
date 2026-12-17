"""Billing entitlements derived only from verified Stripe webhook events."""

import hashlib
import hmac
import time
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import AppError, ConflictError
from app.models.billing import BillingCustomer, Subscription

SUBSCRIPTION_EVENT_TYPES: frozenset[str] = frozenset(
    {
        "customer.subscription.created",
        "customer.subscription.updated",
        "customer.subscription.deleted",
    }
)


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


async def get_subscription(
    session: AsyncSession, firm_id: UUID
) -> Subscription | None:
    return await session.scalar(
        select(Subscription).where(Subscription.firm_id == firm_id)
    )


def subscription_allows(
    sub: Subscription | None, now: datetime | None = None
) -> bool:
    if sub is None:
        return False
    current = now or now_utc()
    status = (sub.status or "").strip().lower()
    if status in {"active", "trialing"}:
        if not (sub.plan or "").strip():
            return False
        if (
            sub.current_period_end is not None
            and _as_utc(sub.current_period_end) <= current
        ):
            return False
        return True
    if status == "past_due":
        return sub.grace_until is not None and _as_utc(sub.grace_until) > current
    return False


async def has_entitlement(
    session: AsyncSession, firm_id: UUID, feature: str = "core"
) -> bool:
    """Return whether a firm is entitled to ``feature``.

    Deny-by-default: an active subscription satisfies only the ``core`` feature;
    additional features need an explicit plan -> feature matrix.
    """
    if feature != "core":
        return False
    if not settings.billing_enabled:
        return True
    sub = await get_subscription(session, firm_id)
    return subscription_allows(sub)


async def record_customer(
    session: AsyncSession, *, firm_id: UUID, stripe_customer_id: str
) -> BillingCustomer:
    """Idempotently bind a Stripe customer id to a firm (used by future checkout)."""
    existing = await session.scalar(
        select(BillingCustomer).where(BillingCustomer.firm_id == firm_id)
    )
    if existing is not None:
        if existing.stripe_customer_id == stripe_customer_id:
            return existing
        raise ConflictError("Billing customer mismatch.")
    other = await session.scalar(
        select(BillingCustomer).where(
            BillingCustomer.stripe_customer_id == stripe_customer_id
        )
    )
    if other is not None:
        raise ConflictError("Billing customer mismatch.")
    customer = BillingCustomer(
        firm_id=firm_id, stripe_customer_id=stripe_customer_id
    )
    session.add(customer)
    await session.flush()
    return customer


def parse_and_verify_signature(
    payload: bytes,
    header: str,
    *,
    secret: str,
    tolerance_seconds: int,
    now_ts: int | None = None,
) -> bool:
    """Verify a ``Stripe-Signature`` header (``t=<ts>,v1=<hex>``) against raw bytes."""
    try:
        if not secret or not header or not isinstance(header, str):
            return False
        timestamp: int | None = None
        signatures: list[str] = []
        for part in header.split(","):
            key, sep, value = part.strip().partition("=")
            if not sep:
                continue
            key = key.strip()
            value = value.strip()
            if key == "t":
                try:
                    timestamp = int(value)
                except ValueError:
                    return False
            elif key == "v1" and value:
                signatures.append(value)
        if timestamp is None or not signatures:
            return False
        current = int(now_ts) if now_ts is not None else int(time.time())
        if abs(current - timestamp) > max(0, int(tolerance_seconds)):
            return False
        signed = f"{timestamp}.".encode() + payload
        expected = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest().encode()
        return any(hmac.compare_digest(expected, sig.encode()) for sig in signatures)
    except Exception:
        return False


def _extract_price_id(obj: dict) -> str:
    try:
        items = obj.get("items")
        if not isinstance(items, dict):
            return ""
        data = items.get("data")
        if not isinstance(data, list) or not data:
            return ""
        first = data[0]
        if not isinstance(first, dict):
            return ""
        price = first.get("price")
        if not isinstance(price, dict):
            return ""
        price_id = price.get("id")
        return price_id if isinstance(price_id, str) else ""
    except Exception:
        return ""


def _invalid_event() -> AppError:
    return AppError("Invalid webhook event.", status_code=400, code="invalid_event")


async def process_stripe_event(session: AsyncSession, event: dict) -> str:
    """Apply a verified subscription event. Returns processed / ignored / stale."""
    if not isinstance(event, dict):
        raise _invalid_event()
    event_id = event.get("id")
    event_type = event.get("type")
    data = event.get("data")
    obj = data.get("object") if isinstance(data, dict) else None
    if (
        not isinstance(event_id, str)
        or not event_id
        or not isinstance(event_type, str)
        or not event_type
        or not isinstance(data, dict)
        or not isinstance(obj, dict)
    ):
        raise _invalid_event()
    if event_type not in SUBSCRIPTION_EVENT_TYPES:
        return "ignored"

    subscription_id = obj.get("id")
    customer_id = obj.get("customer")
    if not isinstance(subscription_id, str) or not subscription_id:
        return "ignored"
    if not isinstance(customer_id, str) or not customer_id:
        return "ignored"

    mapping = await session.scalar(
        select(BillingCustomer).where(
            BillingCustomer.stripe_customer_id == customer_id
        )
    )
    if mapping is None:
        return "ignored"

    metadata = obj.get("metadata")
    if isinstance(metadata, dict):
        meta_firm = metadata.get("firm_id")
        if meta_firm is not None and str(meta_firm) != str(mapping.firm_id):
            return "ignored"

    existing = await session.scalar(
        select(Subscription).where(
            Subscription.stripe_subscription_id == subscription_id
        )
    )
    if existing is None:
        existing = await session.scalar(
            select(Subscription).where(Subscription.firm_id == mapping.firm_id)
        )
    if existing is not None and (
        existing.firm_id != mapping.firm_id
        or existing.stripe_customer_id != customer_id
    ):
        return "ignored"

    raw_created = event.get("created")
    try:
        event_created = int(raw_created) if raw_created is not None else 0
    except (TypeError, ValueError):
        event_created = 0
    if (
        existing is not None
        and existing.last_event_created is not None
        and event_created < existing.last_event_created
    ):
        return "stale"

    now = now_utc()
    price_id = _extract_price_id(obj)
    grace_until: datetime | None = None

    if event_type == "customer.subscription.deleted":
        status = "canceled"
        plan = ""
        if not price_id and existing is not None:
            price_id = existing.price_id or ""
    else:
        plan = settings.price_plan_map.get(price_id, "") if price_id else ""
        status = str(obj.get("status") or "").strip().lower()
        if not price_id or not plan:
            status = "unrecognized_price"
            plan = ""
            price_id = price_id or ""
            grace_until = None
        elif status in {"active", "trialing"}:
            grace_until = None
        elif status == "past_due":
            already_grace = (
                existing is not None
                and (existing.status or "").strip().lower() == "past_due"
                and existing.grace_until is not None
            )
            if already_grace:
                grace_until = existing.grace_until
            else:
                grace_until = now + timedelta(
                    days=settings.billing_past_due_grace_days
                )
        elif status in {
            "canceled",
            "unpaid",
            "incomplete_expired",
            "incomplete",
            "paused",
        }:
            grace_until = None
        else:
            grace_until = None

    raw_period_end = obj.get("current_period_end")
    current_period_end = existing.current_period_end if existing is not None else None
    if isinstance(raw_period_end, (int, float)) and not isinstance(raw_period_end, bool):
        try:
            current_period_end = datetime.fromtimestamp(
                raw_period_end, tz=timezone.utc
            )
        except (OverflowError, OSError, ValueError):
            pass

    last_event_created = max(
        (existing.last_event_created or 0) if existing is not None else 0,
        event_created,
    )

    if existing is not None:
        existing.stripe_customer_id = customer_id
        existing.stripe_subscription_id = subscription_id
        existing.price_id = price_id
        existing.plan = plan
        existing.status = status
        existing.grace_until = grace_until
        existing.current_period_end = current_period_end
        existing.last_event_created = last_event_created
    else:
        session.add(
            Subscription(
                firm_id=mapping.firm_id,
                stripe_customer_id=customer_id,
                stripe_subscription_id=subscription_id,
                price_id=price_id,
                plan=plan,
                status=status,
                grace_until=grace_until,
                current_period_end=current_period_end,
                last_event_created=last_event_created,
            )
        )
    await session.flush()
    return "processed"
