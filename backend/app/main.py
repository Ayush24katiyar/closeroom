"""FastAPI application factory."""

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.errors import (
    AppError,
    app_error_handler,
    validation_error_handler,
)

API_PREFIX = "/api/v1"


async def root_health() -> dict[str, str]:
    return {"status": "ok"}


def _cors_origins() -> list[str]:
    origins = [settings.frontend_url.rstrip("/"), "http://127.0.0.1:3000"]
    return list(dict.fromkeys(origin for origin in origins if origin))


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name, version="0.1.0")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=_cors_origins(),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)

    app.include_router(api_router, prefix=API_PREFIX)
    app.add_api_route("/health", root_health, methods=["GET"], include_in_schema=False)
    return app


app = create_app()
