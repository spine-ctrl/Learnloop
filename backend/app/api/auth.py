from __future__ import annotations

from flask import g, request
from flask_smorest import Blueprint

from app.core.auth import require_user, rotate_visitor
from app.core.rate_limit import enforce_rate_limit
from app.core.security import generate_csrf_token
from app.schemas.auth import (
    ChangePasswordSchema,
    CsrfResponseSchema,
    EmailSchema,
    LoginSchema,
    MeResponseSchema,
    MessageResponseSchema,
    RegisterSchema,
    ResetPasswordSchema,
    TokenResponseSchema,
    TokenSchema,
)
from app.services import identity, passwords, verification
from app.services.account import get_me_data

bp = Blueprint(
    "auth",
    __name__,
    url_prefix="/api/v1",
    description="Authentication, verification and session tokens.",
)


def client_ip() -> str:
    return request.remote_addr or "unknown"


@bp.get("/auth/csrf")
@bp.response(200, CsrfResponseSchema)
def csrf() -> dict:
    token = generate_csrf_token()
    g.csrf_cookie = token
    return {"data": {"csrf_token": token}}


@bp.post("/auth/register")
@bp.arguments(RegisterSchema)
@bp.response(201, MessageResponseSchema)
def register(payload: dict) -> dict:
    enforce_rate_limit(f"register:ip:{client_ip()}", 3, 3600)
    _, token, expires_at = identity.register_account(
        payload, request.headers.get("User-Agent")
    )
    g.session_cookie = {"token": token, "expires_at": expires_at}
    return {
        "data": {
            "message": "Account created. Check the console for your verification token."
        }
    }


@bp.post("/auth/login")
@bp.arguments(LoginSchema)
@bp.response(200, MessageResponseSchema)
def login(payload: dict) -> dict:
    ip = client_ip()
    enforce_rate_limit(f"login:ip:{ip}", 5, 60)
    enforce_rate_limit(f"login:account:{payload['email'].strip().lower()}", 10, 3600)
    _, token, expires_at = identity.login_account(
        payload["email"],
        payload["password"],
        "web",
        request.headers.get("User-Agent"),
    )
    g.session_cookie = {"token": token, "expires_at": expires_at}
    return {"data": {"message": "Signed in."}}


@bp.post("/auth/token")
@bp.arguments(LoginSchema)
@bp.response(200, TokenResponseSchema)
def token_login(payload: dict) -> dict:
    ip = client_ip()
    enforce_rate_limit(f"token:ip:{ip}", 5, 60)
    enforce_rate_limit(f"token:account:{payload['email'].strip().lower()}", 10, 3600)
    _, token, expires_at = identity.login_account(
        payload["email"],
        payload["password"],
        "android",
        request.headers.get("User-Agent"),
    )
    return {
        "data": {
            "access_token": token,
            "token_type": "bearer",
            "expires_at": expires_at,
        }
    }


@bp.post("/auth/refresh")
@bp.response(200, TokenResponseSchema)
def refresh() -> dict:
    enforce_rate_limit(f"refresh:ip:{client_ip()}", 5, 60)
    context = require_user()
    token, expires_at = identity.refresh_account(context)
    if context.via_cookie:
        g.session_cookie = {"token": token, "expires_at": expires_at}
    return {
        "data": {
            "access_token": token,
            "token_type": "bearer",
            "expires_at": expires_at,
        }
    }


@bp.post("/auth/logout")
@bp.response(200, MessageResponseSchema)
def logout() -> dict:
    context = require_user()
    identity.logout_account(context)
    g.clear_session = True
    rotate_visitor()
    return {"data": {"message": "Signed out."}}


@bp.get("/auth/me")
@bp.response(200, MeResponseSchema)
def me() -> dict:
    context = require_user()
    return {"data": get_me_data(context.user.id)}


@bp.post("/auth/password/forgot")
@bp.arguments(EmailSchema)
@bp.response(202, MessageResponseSchema)
def forgot_password(payload: dict) -> dict:
    enforce_rate_limit(f"forgot:email:{payload['email'].strip().lower()}", 3, 3600)
    enforce_rate_limit(f"forgot:ip:{client_ip()}", 10, 3600)
    passwords.forgot_password(payload["email"])
    return {"data": {"message": "If the account exists, a reset link was sent."}}


@bp.post("/auth/password/reset")
@bp.arguments(ResetPasswordSchema)
@bp.response(200, MessageResponseSchema)
def reset_password(payload: dict) -> dict:
    passwords.reset_password(payload["token"], payload["password"])
    return {"data": {"message": "Password updated. Sign in again."}}


@bp.post("/auth/password/change")
@bp.arguments(ChangePasswordSchema)
@bp.response(200, MessageResponseSchema)
def change_password(payload: dict) -> dict:
    context = require_user()
    passwords.change_password(
        context, payload["current_password"], payload["new_password"]
    )
    return {"data": {"message": "Password updated."}}


@bp.post("/auth/email/verify")
@bp.arguments(TokenSchema)
@bp.response(200, MessageResponseSchema)
def verify_email(payload: dict) -> dict:
    verification.verify_email(payload["token"])
    return {"data": {"message": "Email verified."}}


@bp.post("/auth/email/resend")
@bp.response(200, MessageResponseSchema)
def resend_email() -> dict:
    context = require_user()
    enforce_rate_limit(f"verify:user:{context.user.id}", 5, 3600)
    verification.resend_verification(context.user.id)
    return {"data": {"message": "Verification token sent."}}


@bp.patch("/auth/email")
@bp.arguments(EmailSchema)
@bp.response(200, MessageResponseSchema)
def change_email(payload: dict) -> dict:
    context = require_user()
    enforce_rate_limit(f"verify:user:{context.user.id}", 5, 3600)
    verification.change_email(context, payload["email"])
    return {"data": {"message": "Check the console for your verification token."}}
