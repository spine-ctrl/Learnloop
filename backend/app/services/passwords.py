from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select

from app.core.auth import AuthContext
from app.core.errors import ApiError
from app.core.security import generate_token, hash_password, hash_token, verify_password
from app.db import session_scope
from app.models import PasswordReset, User
from app.services.common import find_user, normalize_email, revoke_user_sessions

RESET_MINUTES = 30


def invalidate_resets(database_session, user_id: UUID) -> None:
    database_session.execute(
        PasswordReset.__table__.update()
        .where(
            PasswordReset.user_id == user_id,
            PasswordReset.used_at.is_(None),
        )
        .values(used_at=datetime.now(timezone.utc))
    )


def forgot_password(email: str) -> None:
    email = normalize_email(email)
    with session_scope() as database_session:
        user = find_user(database_session, email)
        if user is None:
            return
        token = generate_token()
        database_session.add(
            PasswordReset(
                user_id=user.id,
                token_hash=hash_token(token),
                expires_at=datetime.now(timezone.utc)
                + timedelta(minutes=RESET_MINUTES),
            )
        )
        database_session.commit()
        print(f"RESET_TOKEN {token} {email}", flush=True)


def find_live_reset(database_session, token: str) -> PasswordReset | None:
    return database_session.scalars(
        select(PasswordReset).where(
            PasswordReset.token_hash == hash_token(token),
            PasswordReset.used_at.is_(None),
            PasswordReset.expires_at > datetime.now(timezone.utc),
        )
    ).one_or_none()


def reset_password(token: str, new_password: str) -> None:
    with session_scope() as database_session:
        record = find_live_reset(database_session, token)
        if record is None:
            raise ApiError(
                400, "BAD_REQUEST", "Invalid token", "The link is invalid or expired."
            )
        user = database_session.get(User, record.user_id)
        if user is None:
            raise ApiError(
                400, "BAD_REQUEST", "Invalid token", "The link is invalid or expired."
            )
        user.password_hash = hash_password(new_password)
        user.failed_login_count = 0
        user.locked_until = None
        invalidate_resets(database_session, user.id)
        revoke_user_sessions(database_session, user.id)
        database_session.commit()


def change_password(context: AuthContext, current: str, new_password: str) -> None:
    if not verify_password(context.user.password_hash, current):
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Current password is incorrect.",
            errors=[{"field": "current_password", "message": "Incorrect password."}],
        )
    with session_scope() as database_session:
        user = database_session.get(User, context.user.id)
        if user is None:
            raise ApiError(401, "UNAUTHENTICATED", "Account missing", "Sign in again.")
        user.password_hash = hash_password(new_password)
        invalidate_resets(database_session, user.id)
        database_session.commit()
