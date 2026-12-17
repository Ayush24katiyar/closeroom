"""Billing: Stripe webhook (signature-verified) and entitlement status.

Entitlements are derived only from verified webhook events; there is no checkout
or success-URL endpoint here that could grant access.
"""

import json

from fastapi import APIRouter, Depends, Request
from sqlalchemy import delete
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthContext, get_verified_auth
from app.core.config import settings
from app.core.errors import AppError, NotFoundError
from app.db.session import get_db
from app.models.billing import StripeEvent
from app.schemas.billing import EntitlementOut
from app.services import billing_service

router = APIRouter(prefix="/billing", tags=["billing"])


@router.post("/webhook")
async def stripe_webhook(
    request: Request,
    session: AsyncSession = Depends(get_db),
) -> dict[str, object]:
    if not settings.billing_enabled:
        raise NotFoundError("Not found.")

    payload = await request.body()
    header = request.headers.get("stripe-signature", "")
    if not billing_service.parse_and_verify_signature(
        payload,
        header,
        secret=settings.stripe_webhook_secret,
        tolerance_seconds=settings.stripe_webhook_tolerance_seconds,
    ):
        raise AppError(
            "Invalid webhook signature.", status_code=400, code="invalid_signature"
        )

    try:
        event = json.loads(payload)
    except (ValueError, UnicodeDecodeError):
        raise AppError(
            "Invalid webhook event.", status_code=400, code="invalid_event"
        ) from None
    if not isinstance(event, dict):
        raise AppError("Invalid webhook event.", status_code=400, code="invalid_event")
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
        raise AppError("Invalid webhook event.", status_code=400, code="invalid_event")

    stmt = (
        pg_insert(StripeEvent)
        .values(
            event_id=event_id,
            event_type=event_type,
            processed_at=billing_service.now_utc(),
        )
        .on_conflict_do_nothing(index_elements=[StripeEvent.event_id])
    )
    result = await session.execute(stmt)
    if result.rowcount == 0:
        return {"received": True, "status": "duplicate"}

    status = await billing_service.process_stripe_event(session, event)
    if status == "ignored":
        # Do not poison dedupe with events that were not applied; Stripe retries
        # later (e.g. after the customer binding exists) must be able to succeed.
        await session.execute(delete(StripeEvent).where(StripeEvent.event_id == event_id))
    return {"received": True, "status": status}


@router.get("/entitlement", response_model=EntitlementOut)
async def get_entitlement(
    auth: AuthContext = Depends(get_verified_auth),
    session: AsyncSession = Depends(get_db),
) -> EntitlementOut:
    sub = await billing_service.get_subscription(session, auth.firm.id)
    if not settings.billing_enabled:
        entitled = True
    else:
        entitled = billing_service.subscription_allows(sub)
    return EntitlementOut(
        billing_enabled=settings.billing_enabled,
        entitled=entitled,
        status=(sub.status or None) if sub is not None else None,
        plan=(sub.plan or None) if sub is not None else None,
        grace_until=sub.grace_until if sub is not None else None,
    )
