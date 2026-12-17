from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    firm_name: str = Field(min_length=1, max_length=200)
    full_name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    full_name: str
    role: str
    firm_id: UUID
    email_verified: bool
    has_password: bool
    google_connected: bool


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


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str
    new_password: str = Field(min_length=8, max_length=128)


class RequestEmailChangeRequest(BaseModel):
    new_email: EmailStr
    current_password: str = ""


class ConfirmCodeRequest(BaseModel):
    code: str


class GooglePendingOut(BaseModel):
    email: str
    full_name: str


class GoogleCompleteRequest(BaseModel):
    firm_name: str = Field(min_length=1, max_length=200)
