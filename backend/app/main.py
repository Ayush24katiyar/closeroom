"""FastAPI application factory."""

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.datastructures import Headers
from starlette.types import ASGIApp, Receive, Scope, Send

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.errors import (
    AppError,
    app_error_handler,
    validation_error_handler,
)

API_PREFIX = "/api/v1"
_BODY_LIMIT_SLACK_BYTES = 1_048_576


class RequestBodyLimitMiddleware:
    """Reject oversize bodies by Content-Length before any parsing."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http":
            content_length = Headers(scope=scope).get("content-length")
            if content_length is not None:
                try:
                    length = int(content_length)
                except ValueError:
                    length = None
                if length is not None and length > (
                    settings.max_upload_bytes + _BODY_LIMIT_SLACK_BYTES
                ):
                    response = JSONResponse(
                        status_code=413,
                        content={
                            "detail": "Request body is too large.",
                            "code": "payload_too_large",
                        },
                    )
                    await response(scope, receive, send)
                    return
        await self.app(scope, receive, send)


async def root_health() -> dict[str, str]:
    return {"status": "ok"}


def _cors_origins() -> list[str]:
    origins = [settings.frontend_url.rstrip("/"), "http://127.0.0.1:3000"]
    return list(dict.fromkeys(origin for origin in origins if origin))


def create_app() -> FastAPI:
    is_dev = settings.environment.strip().lower() in {
        "development",
        "test",
        "testing",
    }
    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        docs_url="/docs" if is_dev else None,
        redoc_url="/redoc" if is_dev else None,
        openapi_url="/openapi.json" if is_dev else None,
    )

    # Starlette's last-added middleware is outermost: add the body limiter first
    # so CORSMiddleware wraps it and still adds CORS headers to 413 responses.
    app.add_middleware(RequestBodyLimitMiddleware)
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
