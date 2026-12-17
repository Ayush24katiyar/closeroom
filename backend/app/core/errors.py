"""Domain errors and the FastAPI exception handlers that render them.

Every API error body has the shape::

    {"detail": "<human readable message>", "code": "<machine code>"}
    {"detail": "...", "code": "...", "errors": <optional details>}
"""

from typing import Any

from fastapi import Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class AppError(Exception):
    """Base class for expected, domain-level failures."""

    default_code: str = "bad_request"
    default_status_code: int = 400

    def __init__(
        self,
        message: str,
        *,
        code: str | None = None,
        status_code: int | None = None,
        details: Any = None,
    ) -> None:
        self.message = message
        self.code = code or self.default_code
        self.status_code = status_code or self.default_status_code
        self.details = details
        super().__init__(message)


class NotFoundError(AppError):
    default_code = "not_found"
    default_status_code = 404


class ConflictError(AppError):
    default_code = "conflict"
    default_status_code = 409


class UnauthorizedError(AppError):
    default_code = "unauthorized"
    default_status_code = 401


class ForbiddenError(AppError):
    default_code = "forbidden"
    default_status_code = 403


class GoneError(AppError):
    default_code = "gone"
    default_status_code = 410


class FileTooLargeError(AppError):
    default_code = "file_too_large"
    default_status_code = 413


class InvalidFileTypeError(AppError):
    default_code = "invalid_file_type"
    default_status_code = 400


class UnsupportedFileTypeError(AppError):
    default_code = "unsupported_file_type"
    default_status_code = 415


async def app_error_handler(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, AppError)
    body: dict[str, Any] = {"detail": exc.message, "code": exc.code}
    if exc.details is not None:
        body["errors"] = exc.details
    return JSONResponse(status_code=exc.status_code, content=jsonable_encoder(body))


async def validation_error_handler(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    errors = [
        {
            "type": err.get("type", "value_error"),
            "loc": [str(part) for part in err.get("loc", ())],
            "msg": err.get("msg", "Invalid value"),
        }
        for err in exc.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Request validation failed.",
            "code": "validation_error",
            "errors": errors,
        },
    )
