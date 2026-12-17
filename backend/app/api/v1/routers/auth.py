"""Auth endpoints: register, login, logout, session and account security."""

import secrets

from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.cookies import clear_auth_cookie, set_auth_cookie
from app.api.deps import AuthContext, get_current_auth
from app.core.config import settings
from app.core.security import create_access_token, normalize_email
from app.db.session import get_db
from app.schemas.auth import (
    AuthResponse,
    ChangePasswordRequest,
    ConfirmCodeRequest,
    ForgotPasswordRequest,
    GoogleCompleteRequest,
    GooglePendingOut,
    LoginRequest,
    RegisterRequest,
    RequestEmailChangeRequest,
    ResetPasswordRequest,
    UpdateProfileRequest,
)
from app.services import auth_service, google_oauth_service

router = APIRouter(prefix="/auth", tags=["auth"])


def _frontend_url(path: str) -> str:
    return f"{settings.frontend_url.rstrip('/')}{path}"


def _delete_google_cookie(response: Response, key: str) -> None:
    response.delete_cookie(
        key=key,
        path="/api/v1/auth/google",
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
    )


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


@router.patch("/me", response_model=AuthResponse)
async def update_me(
    payload: UpdateProfileRequest,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> AuthResponse:
    return await auth_service.update_profile(
        session,
        user=auth.user,
        firm=auth.firm,
        full_name=payload.full_name,
    )


@router.post("/password/change", status_code=status.HTTP_204_NO_CONTENT)
async def change_password(
    payload: ChangePasswordRequest,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> Response:
    await auth_service.change_password(
        session,
        user=auth.user,
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/password/forgot", status_code=status.HTTP_204_NO_CONTENT)
async def forgot_password(
    payload: ForgotPasswordRequest,
    session: AsyncSession = Depends(get_db),
) -> Response:
    await auth_service.forgot_password(session, email=payload.email)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/password/reset", status_code=status.HTTP_204_NO_CONTENT)
async def reset_password(
    payload: ResetPasswordRequest,
    session: AsyncSession = Depends(get_db),
) -> Response:
    await auth_service.reset_password(
        session,
        email=payload.email,
        code=payload.code,
        new_password=payload.new_password,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/email/request", status_code=status.HTTP_204_NO_CONTENT)
async def request_email_change(
    payload: RequestEmailChangeRequest,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> Response:
    await auth_service.request_email_change(
        session,
        user=auth.user,
        new_email=payload.new_email,
        current_password=payload.current_password,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/email/confirm", response_model=AuthResponse)
async def confirm_email_change(
    payload: ConfirmCodeRequest,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> AuthResponse:
    return await auth_service.confirm_email_change(
        session,
        user=auth.user,
        firm=auth.firm,
        code=payload.code,
    )


@router.post("/email/verify/request", status_code=status.HTTP_204_NO_CONTENT)
async def request_email_verification(
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> Response:
    await auth_service.request_email_verification(session, user=auth.user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/email/verify/confirm", response_model=AuthResponse)
async def confirm_email_verification(
    payload: ConfirmCodeRequest,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> AuthResponse:
    return await auth_service.confirm_email_verification(
        session,
        user=auth.user,
        firm=auth.firm,
        code=payload.code,
    )


@router.get("/google/start")
async def google_start() -> RedirectResponse:
    google_oauth_service.require_configured()
    state = secrets.token_urlsafe(32)
    response = RedirectResponse(
        google_oauth_service.build_authorization_url(state),
        status_code=status.HTTP_302_FOUND,
    )
    response.set_cookie(
        key=google_oauth_service.OAUTH_STATE_COOKIE,
        value=state,
        max_age=600,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/api/v1/auth/google",
    )
    return response


@router.get("/google/callback")
async def google_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    session: AsyncSession = Depends(get_db),
) -> RedirectResponse:
    def _error_redirect(reason: str = "google") -> RedirectResponse:
        redirect = RedirectResponse(_frontend_url(f"/login?error={reason}"), status_code=302)
        _delete_google_cookie(redirect, google_oauth_service.OAUTH_STATE_COOKIE)
        return redirect

    if not google_oauth_service.is_configured():
        return _error_redirect()

    expected_state = request.cookies.get(google_oauth_service.OAUTH_STATE_COOKIE)
    state_ok = bool(
        expected_state and state and secrets.compare_digest(expected_state, state)
    )
    if error or not code or not state_ok:
        return _error_redirect()

    try:
        profile = await google_oauth_service.fetch_google_profile(code)
    except google_oauth_service.GoogleOAuthError:
        return _error_redirect()

    sub = profile.get("sub")
    email = profile.get("email")
    if (
        not isinstance(sub, str)
        or not sub
        or not isinstance(email, str)
        or not email
        or profile.get("email_verified") is not True
    ):
        return _error_redirect("google_email")

    normalized_email = normalize_email(email)
    raw_name = profile.get("name")
    full_name = raw_name.strip() if isinstance(raw_name, str) else ""
    if not full_name:
        full_name = normalized_email.split("@")[0]

    result = await auth_service.google_login_or_link(
        session,
        google_sub=sub,
        email=normalized_email,
        full_name=full_name,
    )
    if result.status == "authenticated" and result.response is not None:
        redirect = RedirectResponse(_frontend_url("/dashboard"), status_code=302)
        set_auth_cookie(
            redirect,
            create_access_token(result.response.user.id, result.response.firm.id),
        )
    elif result.status == "link_required":
        redirect = _error_redirect("google_link_required")
        _delete_google_cookie(redirect, google_oauth_service.GOOGLE_SIGNUP_COOKIE)
        return redirect
    else:
        token = google_oauth_service.create_pending_token(
            email=normalized_email,
            full_name=full_name,
            google_sub=sub,
        )
        redirect = RedirectResponse(_frontend_url("/register?google=1"), status_code=302)
        redirect.set_cookie(
            key=google_oauth_service.GOOGLE_SIGNUP_COOKIE,
            value=token,
            max_age=900,
            httponly=True,
            samesite="lax",
            secure=settings.cookie_secure,
            path="/api/v1/auth/google",
        )
    _delete_google_cookie(redirect, google_oauth_service.OAUTH_STATE_COOKIE)
    return redirect


@router.get("/google/pending", response_model=GooglePendingOut)
async def google_pending(request: Request) -> GooglePendingOut:
    google_oauth_service.require_configured()
    claims = google_oauth_service.decode_pending_token(
        request.cookies.get(google_oauth_service.GOOGLE_SIGNUP_COOKIE)
    )
    return GooglePendingOut(email=claims["email"], full_name=claims["full_name"])


@router.post(
    "/google/complete",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
async def google_complete(
    payload: GoogleCompleteRequest,
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_db),
) -> AuthResponse:
    google_oauth_service.require_configured()
    claims = google_oauth_service.decode_pending_token(
        request.cookies.get(google_oauth_service.GOOGLE_SIGNUP_COOKIE)
    )
    result = await auth_service.complete_google_signup(
        session,
        email=claims["email"],
        full_name=claims["full_name"],
        google_sub=claims["google_sub"],
        firm_name=payload.firm_name,
    )
    set_auth_cookie(response, create_access_token(result.user.id, result.firm.id))
    _delete_google_cookie(response, google_oauth_service.GOOGLE_SIGNUP_COOKIE)
    return result
