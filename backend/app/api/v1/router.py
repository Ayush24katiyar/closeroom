"""The ``/api/v1`` router: health endpoint plus one router per feature area."""

from fastapi import APIRouter, Depends

from app.api.deps import require_entitlement
from app.api.v1.routers import (
    audit,
    auth,
    billing,
    clients,
    dashboard,
    jobs,
    public_uploads,
    requests,
    templates,
    uploads,
)

api_router = APIRouter()

_BILLING_CORE = require_entitlement("core")


@api_router.get("/health", tags=["health"])
async def health() -> dict[str, str]:
    return {"status": "ok"}


api_router.include_router(auth.router)
api_router.include_router(billing.router)
api_router.include_router(clients.router, dependencies=[Depends(_BILLING_CORE)])
api_router.include_router(templates.router, dependencies=[Depends(_BILLING_CORE)])
api_router.include_router(requests.router, dependencies=[Depends(_BILLING_CORE)])
api_router.include_router(public_uploads.router)
api_router.include_router(uploads.router, dependencies=[Depends(_BILLING_CORE)])
api_router.include_router(dashboard.router, dependencies=[Depends(_BILLING_CORE)])
api_router.include_router(audit.router, dependencies=[Depends(_BILLING_CORE)])
api_router.include_router(jobs.router)
