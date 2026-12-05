from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select

from app.core.auth import AuthContext
from app.core.errors import ApiError
from app.core.security import generate_token, hash_token
from app.db import session_scope
from app.models import EmailVerification, User
from app.services.common import find_user, normalize_email

VERIFICATION_HOURS = 24


def issue_verification(database_session, user_id: UUID, new_email: str | None) -> str:
    token = generate_token()
    database_session.add(
        EmailVerification(
            user_id=user_id,
            new_email=new_email,
            token_hash=hash_token(token),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=VERIFICATION_HOURS),
        )
    )
    database_session.flush()
    return token


def find_live_verification(database_session, token: str) -> EmailVerification | None:
    return database_session.scalars(
        select(EmailVerification).where(
            EmailVerification.token_hash == hash_token(token),
            EmailVerification.used_at.is_(None),
            EmailVerification.expires_at > datetime.now(timezone.utc),
        )
    ).one_or_none()


def invalid_token_error() -> ApiError:
    return ApiError(
        400, "BAD_REQUEST", "Invalid token", "The link is invalid or expired."
    )


def verify_email(token: str) -> None:
    with session_scope() as database_session:
        record = find_live_verification(database_session, token)
        if record is None:
            raise invalid_token_error()
        user = database_session.get(User, record.user_id)
        if user is None:
            raise invalid_token_error()
        if record.new_email:
            new_email = normalize_email(record.new_email)
            other = find_user(database_session, new_email)
            if other is not None and other.id != user.id:
                raise ApiError(
                    409, "CONFLICT", "Email already registered", "Use another email."
                )
            user.email = new_email
        user.email_verified_at = datetime.now(timezone.utc)
        record.used_at = datetime.now(timezone.utc)
        database_session.commit()


def expire_pending_verifications(database_session, user_id: UUID) -> None:
    database_session.execute(
        EmailVerification.__table__.update()
        .where(
            EmailVerification.user_id == user_id,
            EmailVerification.used_at.is_(None),
        )
        .values(used_at=datetime.now(timezone.utc))
    )


def resend_verification(user_id: UUID) -> None:
    with session_scope() as database_session:
        user = database_session.get(User, user_id)
        if user is None or user.email_verified_at is not None:
            raise ApiError(
                400,
                "BAD_REQUEST",
                "Nothing to verify",
                "This email is already verified.",
            )
        expire_pending_verifications(database_session, user_id)
        token = issue_verification(database_session, user.id, None)
        database_session.commit()
        print(f"VERIFICATION_TOKEN {token} {user.email}", flush=True)


def change_email(context: AuthContext, email: str) -> None:
    email = normalize_email(email)
    with session_scope() as database_session:
        existing = find_user(database_session, email)
        if existing is not None and existing.id != context.user.id:
            raise ApiError(
                409, "CONFLICT", "Email already registered", "Use another email."
            )
        expire_pending_verifications(database_session, context.user.id)
        token = issue_verification(database_session, context.user.id, email)
        database_session.commit()
        print(f"VERIFICATION_TOKEN {token} {email}", flush=True)
