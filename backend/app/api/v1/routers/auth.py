"""Auth endpoints: register, login, logout, session and account security."""

import secrets

from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api.cookies import clear_auth_cookie, set_auth_cookie
from app.api.deps import AuthContext, _extract_token, get_current_auth, get_verified_auth
from app.core.config import settings
from app.core.rate_limit import client_ip, enforce_rate_limit
from app.core.security import (
    create_access_token,
    decode_access_token,
    normalize_email,
)
from app.db.session import get_db
from app.jobs import process_emails
from app.models.user import User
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
from app.services import auth_service, email_transport, google_oauth_service

router = APIRouter(prefix="/auth", tags=["auth"])


async def _schedule_otp_email(
    background_tasks: BackgroundTasks,
    session: AsyncSession,
) -> None:
    """Send freshly queued OTP emails immediately when a real transport is configured."""
    if not email_transport.is_configured():
        return
    # Commit first so the background task's separate session sees the outbox row.
    await session.commit()
    factory = async_sessionmaker(bind=session.bind, expire_on_commit=False)
    background_tasks.add_task(process_emails.dispatch_pending, factory)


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
    request: Request,
    response: Response,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_db),
) -> AuthResponse:
    enforce_rate_limit(f"register:ip:{client_ip(request)}", 30, 3600)
    result = await auth_service.register(
        session,
        firm_name=payload.firm_name,
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
    )
    set_auth_cookie(
        response,
        create_access_token(result.user.id, result.firm.id, token_version=result.user.token_version),
    )
    await _schedule_otp_email(background_tasks, session)
    return result


@router.post("/login", response_model=AuthResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_db),
) -> AuthResponse:
    email_key = normalize_email(payload.email)
    ip = client_ip(request)
    enforce_rate_limit(f"login:ip-email:{ip}:{email_key}", 10, 600)
    enforce_rate_limit(f"login:email:{email_key}", 20, 600)
    enforce_rate_limit(f"login:ip:{ip}", 60, 600)
    result = await auth_service.login(
        session,
        email=payload.email,
        password=payload.password,
    )
    set_auth_cookie(
        response,
        create_access_token(result.user.id, result.firm.id, token_version=result.user.token_version),
    )
    return result


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    session: AsyncSession = Depends(get_db),
) -> Response:
    token = _extract_token(request)
    if token:
        payload = decode_access_token(token)
        if payload is not None:
            try:
                user_id = UUID(str(payload["sub"]))
                firm_id = UUID(str(payload["firm"]))
            except (KeyError, ValueError):
                user_id = firm_id = None
            if user_id is not None and firm_id is not None:
                user = await session.get(User, user_id)
                if user is not None and user.firm_id == firm_id:
                    user.token_version = int(user.token_version or 0) + 1
                    await session.flush()
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    clear_auth_cookie(response)
    return response


@router.get("/me", response_model=AuthResponse)
async def me(
    auth: AuthContext = Depends(get_current_auth),
) -> AuthResponse:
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
    request: Request,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> Response:
    enforce_rate_limit(f"change-password:user:{auth.user.id}", 10, 600)
    enforce_rate_limit(f"change-password:ip:{client_ip(request)}", 20, 600)
    await auth_service.change_password(
        session,
        user=auth.user,
        current_password=payload.current_password,
        new_password=payload.new_password,
        code=payload.code,
    )
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    set_auth_cookie(
        response,
        create_access_token(
            auth.user.id, auth.firm.id, token_version=auth.user.token_version
        ),
    )
    return response


@router.post("/password/forgot", status_code=status.HTTP_204_NO_CONTENT)
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_db),
) -> Response:
    email_key = normalize_email(payload.email)
    ip = client_ip(request)
    enforce_rate_limit(f"forgot:email:{email_key}", 5, 900)
    enforce_rate_limit(f"forgot:ip:{ip}", 15, 900)
    await auth_service.forgot_password(session, email=payload.email)
    await _schedule_otp_email(background_tasks, session)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/password/reset", status_code=status.HTTP_204_NO_CONTENT)
async def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    session: AsyncSession = Depends(get_db),
) -> Response:
    enforce_rate_limit(f"reset:ip:{client_ip(request)}", 20, 900)
    enforce_rate_limit(
        f"reset:email:{normalize_email(payload.email)}", 10, 900
    )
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
    request: Request,
    background_tasks: BackgroundTasks,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> Response:
    ip = client_ip(request)
    enforce_rate_limit(f"email-change:user:{auth.user.id}", 5, 900)
    enforce_rate_limit(f"email-change:ip:{ip}", 20, 900)
    await auth_service.request_email_change(
        session,
        user=auth.user,
        new_email=payload.new_email,
        current_password=payload.current_password,
        code=payload.code,
    )
    await _schedule_otp_email(background_tasks, session)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/email/confirm", response_model=AuthResponse)
async def confirm_email_change(
    payload: ConfirmCodeRequest,
    request: Request,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> AuthResponse:
    ip = client_ip(request)
    enforce_rate_limit(f"email-confirm:user:{auth.user.id}", 10, 900)
    enforce_rate_limit(f"email-confirm:ip:{ip}", 30, 900)
    return await auth_service.confirm_email_change(
        session,
        user=auth.user,
        firm=auth.firm,
        code=payload.code,
    )


@router.post("/reauth/request", status_code=status.HTTP_204_NO_CONTENT)
async def request_reauth(
    request: Request,
    background_tasks: BackgroundTasks,
    auth: AuthContext = Depends(get_verified_auth),
    session: AsyncSession = Depends(get_db),
) -> Response:
    ip = client_ip(request)
    enforce_rate_limit(f"reauth:user:{auth.user.id}", 5, 600)
    enforce_rate_limit(f"reauth:ip:{ip}", 20, 600)
    await auth_service.request_reauth_code(session, user=auth.user)
    await _schedule_otp_email(background_tasks, session)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/email/verify/request", status_code=status.HTTP_204_NO_CONTENT)
async def request_email_verification(
    request: Request,
    background_tasks: BackgroundTasks,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> Response:
    ip = client_ip(request)
    enforce_rate_limit(f"verify-resend:user:{auth.user.id}", 5, 600)
    enforce_rate_limit(f"verify-resend:ip:{ip}", 20, 600)
    await auth_service.request_email_verification(session, user=auth.user)
    await _schedule_otp_email(background_tasks, session)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/email/verify/confirm", response_model=AuthResponse)
async def confirm_email_verification(
    payload: ConfirmCodeRequest,
    request: Request,
    auth: AuthContext = Depends(get_current_auth),
    session: AsyncSession = Depends(get_db),
) -> AuthResponse:
    ip = client_ip(request)
    enforce_rate_limit(f"verify-confirm:ip:{ip}", 30, 600)
    enforce_rate_limit(f"verify-confirm:user:{auth.user.id}", 10, 600)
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
            create_access_token(
                result.response.user.id,
                result.response.firm.id,
                token_version=result.response.user.token_version,
            ),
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
    set_auth_cookie(
        response,
        create_access_token(result.user.id, result.firm.id, token_version=result.user.token_version),
    )
    _delete_google_cookie(response, google_oauth_service.GOOGLE_SIGNUP_COOKIE)
    return result

