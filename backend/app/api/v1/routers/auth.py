"""Auth endpoints: register, login, logout and the current session."""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.cookies import clear_auth_cookie, set_auth_cookie
from app.api.deps import AuthContext, get_current_auth
from app.core.security import create_access_token
from app.db.session import get_db
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register(
    payload: RegisterRequest,
    response: Response,
    session: AsyncSession = Depends(get_db),
) -> AuthResponse:
    result = await auth_service.register(
        session,
        firm_name=payload.firm_name,
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
    )
    set_auth_cookie(response, create_access_token(result.user.id, result.firm.id))
    return result


@router.post("/login", response_model=AuthResponse)
async def login(
    payload: LoginRequest,
    response: Response,
    session: AsyncSession = Depends(get_db),
) -> AuthResponse:
    result = await auth_service.login(
        session,
        email=payload.email,
        password=payload.password,
    )
    set_auth_cookie(response, create_access_token(result.user.id, result.firm.id))
    return result


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout() -> Response:
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    clear_auth_cookie(response)
    return response


@router.get("/me", response_model=AuthResponse)
async def me(
    response: Response,
    auth: AuthContext = Depends(get_current_auth),
) -> AuthResponse:
    set_auth_cookie(
        response, create_access_token(auth.user.id, auth.firm.id)
    )
    return auth_service.auth_response(auth.user, auth.firm)
