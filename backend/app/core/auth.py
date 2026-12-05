from __future__ import annotations

import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from flask import Flask, Response, current_app, g, request
from sqlalchemy import select

from app.core.errors import ApiError
from app.core.security import generate_token, hash_token
from app.db import session_scope
from app.models import Session as SessionRecord
from app.models import User

COOKIE_NAME = "ll_session"
CSRF_COOKIE_NAME = "ll_csrf"
VISITOR_COOKIE_NAME = "ll_visitor"
VISITOR_COOKIE_SECONDS = 365 * 24 * 60 * 60
MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
WEB_SESSION_DAYS = 30
ANDROID_SESSION_DAYS = 7


@dataclass(frozen=True, slots=True)
class AuthContext:
    token: str
    session_id: str
    user: User
    via_cookie: bool


def create_session(
    database_session,
    user_id,
    client_type: str,
    user_agent: str | None,
) -> tuple[str, SessionRecord]:
    lifetime = ANDROID_SESSION_DAYS if client_type == "android" else WEB_SESSION_DAYS
    token = generate_token()
    record = SessionRecord(
        user_id=user_id,
        token_hash=hash_token(token),
        client_type=client_type,
        user_agent=user_agent,
        expires_at=datetime.now(timezone.utc) + timedelta(days=lifetime),
    )
    database_session.add(record)
    database_session.flush()
    return token, record


def resolve_auth() -> AuthContext | None:
    authorization = request.headers.get("Authorization", "")
    via_cookie = not authorization
    if authorization:
        if not authorization.startswith("Bearer "):
            return None
        token = authorization.removeprefix("Bearer ").strip()
    else:
        token = request.cookies.get(COOKIE_NAME, "")

    if not token:
        return None

    with session_scope() as database_session:
        record = database_session.scalars(
            select(SessionRecord).where(SessionRecord.token_hash == hash_token(token))
        ).one_or_none()
        if record is None or record.revoked_at is not None:
            return None
        if record.expires_at <= datetime.now(timezone.utc):
            return None

        user = database_session.get(User, record.user_id)
        if user is None or user.deleted_at is not None:
            return None
        if user.status == "suspended":
            raise ApiError(
                403,
                "ACCOUNT_SUSPENDED",
                "Account suspended",
                "This account cannot use the API while suspended.",
            )

        record.last_used_at = datetime.now(timezone.utc)
        database_session.commit()
        return AuthContext(token, str(record.id), user, via_cookie)


def require_user(
    *, verified: bool = False, roles: tuple[str, ...] | None = None
) -> AuthContext:
    context = g.get("auth")
    if context is None:
        raise ApiError(
            401,
            "UNAUTHENTICATED",
            "Authentication required",
            "Sign in to use this endpoint.",
        )
    if verified and context.user.email_verified_at is None:
        raise ApiError(
            403,
            "EMAIL_NOT_VERIFIED",
            "Email not verified",
            "Verify your email before using this endpoint.",
        )
    if roles and context.user.role not in roles:
        raise ApiError(
            403,
            "FORBIDDEN",
            "Forbidden",
            "Your role cannot use this endpoint.",
        )
    return context


def visitor_key() -> str | None:
    """Return a stable key for counting one view per visitor session."""
    context = g.get("auth")
    if context is not None:
        return hash_token(context.token)
    token = g.get("visitor_token") or request.cookies.get(VISITOR_COOKIE_NAME, "")
    return hash_token(token) if token else None


def rotate_visitor() -> None:
    """Start a fresh visitor session after sign-out."""
    g.visitor_token = generate_token()


def set_session_cookie(response: Response, token: str, expires_at: datetime) -> None:
    max_age = max(0, int((expires_at - datetime.now(timezone.utc)).total_seconds()))
    settings = current_app.extensions["learnloop_settings"]
    secure = settings.environment == "production"
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=max_age,
        httponly=True,
        secure=secure,
        samesite="Lax",
        path="/",
    )


def install_auth(app: Flask) -> None:
    @app.before_request
    def load_auth_context() -> None:
        g.auth = resolve_auth()
        if (
            request.path.startswith("/api/v1")
            and VISITOR_COOKIE_NAME not in request.cookies
        ):
            g.visitor_token = generate_token()
        if (
            request.method in MUTATING_METHODS
            and request.path.startswith("/api/v1")
            and request.path != "/api/v1/auth/csrf"
            and not request.headers.get("Authorization")
        ):
            expected = request.cookies.get(CSRF_COOKIE_NAME, "")
            supplied = request.headers.get("X-CSRF-Token", "")
            if not expected or not secrets.compare_digest(expected, supplied):
                raise ApiError(
                    403,
                    "CSRF_FAILED",
                    "CSRF token missing",
                    "Send the token from GET /auth/csrf in X-CSRF-Token.",
                )

    @app.after_request
    def apply_auth_response_rules(response: Response) -> Response:
        if g.get("session_cookie"):
            values = g.pop("session_cookie")
            set_session_cookie(response, values["token"], values["expires_at"])
        if g.get("clear_session"):
            response.delete_cookie(COOKIE_NAME, path="/")
        if g.get("csrf_cookie"):
            response.set_cookie(
                CSRF_COOKIE_NAME,
                g.pop("csrf_cookie"),
                httponly=False,
                secure=False,
                samesite="Lax",
                path="/",
            )
        if g.get("visitor_token"):
            settings = current_app.extensions["learnloop_settings"]
            response.set_cookie(
                VISITOR_COOKIE_NAME,
                g.pop("visitor_token"),
                max_age=VISITOR_COOKIE_SECONDS,
                httponly=True,
                secure=settings.environment == "production",
                samesite="Lax",
                path="/",
            )
        if g.get("auth"):
            response.headers["Cache-Control"] = "private, no-store"
        return response
