"""The ``/api/v1`` router: health endpoint plus one router per feature area."""

from fastapi import APIRouter

from app.api.v1.routers import (
    audit,
    auth,
    clients,
    dashboard,
    jobs,
    public_uploads,
    requests,
    templates,
    uploads,
)

api_router = APIRouter()


@api_router.get("/health", tags=["health"])
async def health() -> dict[str, str]:
    return {"status": "ok"}


api_router.include_router(auth.router)
api_router.include_router(clients.router)
api_router.include_router(templates.router)
api_router.include_router(requests.router)
api_router.include_router(public_uploads.router)
api_router.include_router(uploads.router)
api_router.include_router(dashboard.router)
api_router.include_router(audit.router)
api_router.include_router(jobs.router)
