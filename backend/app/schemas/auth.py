from typing import Annotated
from uuid import UUID

import email_validator
from pydantic import BaseModel, BeforeValidator, ConfigDict, EmailStr, Field
from pydantic_core import PydanticCustomError


def _normalize_auth_email(value: str) -> str:
    """Like EmailStr, but also accepts reserved test-domain addresses (e.g. *.test)."""
    try:
        return email_validator.validate_email(
            value, check_deliverability=False, test_environment=True
        ).normalized
    except email_validator.EmailNotValidError as exc:
        raise PydanticCustomError(
            "value_error",
            "value is not a valid email address: {reason}",
            {"reason": str(exc)},
        ) from exc


AuthEmail = Annotated[str, BeforeValidator(_normalize_auth_email)]


class RegisterRequest(BaseModel):
    firm_name: str = Field(min_length=1, max_length=200)
    full_name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: AuthEmail
    password: str = Field(min_length=1)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: AuthEmail
    full_name: str
    role: str
    firm_id: UUID
    email_verified: bool
    has_password: bool
    google_connected: bool
    token_version: int = Field(default=0, exclude=True)


class FirmOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str


class AuthResponse(BaseModel):
    user: UserOut
    firm: FirmOut


class UpdateProfileRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=200)


class ChangePasswordRequest(BaseModel):
    current_password: str = ""
    new_password: str = Field(min_length=8, max_length=128)
    code: str = ""


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str
    new_password: str = Field(min_length=8, max_length=128)


class RequestEmailChangeRequest(BaseModel):
    new_email: EmailStr
    current_password: str = ""
    code: str = ""


class ConfirmCodeRequest(BaseModel):
    code: str


class GooglePendingOut(BaseModel):
    email: str
    full_name: str


class GoogleCompleteRequest(BaseModel):
    firm_name: str = Field(min_length=1, max_length=200)
