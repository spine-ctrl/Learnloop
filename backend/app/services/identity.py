from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy.exc import IntegrityError

from app.core.auth import AuthContext, create_session
from app.core.errors import ApiError
from app.core.security import hash_password, verify_password
from app.db import session_scope
from app.models import Profile, Session, User
from app.services.common import find_user, normalize_email
from app.services.verification import issue_verification

LOCK_MINUTES = 15
MAX_FAILURES = 5


def register_account(
    payload: dict, user_agent: str | None
) -> tuple[User, str, datetime]:
    email = normalize_email(payload["email"])
    with session_scope() as database_session:
        if find_user(database_session, email) is not None:
            raise ApiError(
                409, "CONFLICT", "Email already registered", "Use another email."
            )
        user = User(email=email, password_hash=hash_password(payload["password"]))
        database_session.add(user)
        database_session.flush()
        display_name = payload.get("display_name") or email.split("@", 1)[0]
        database_session.add(Profile(user_id=user.id, display_name=display_name))
        verification_token = issue_verification(database_session, user.id, None)
        session_token, session_row = create_session(
            database_session, user.id, "web", user_agent
        )
        try:
            database_session.commit()
        except IntegrityError as error:
            raise ApiError(
                409, "CONFLICT", "Email already registered", "Use another email."
            ) from error
        print(f"VERIFICATION_TOKEN {verification_token} {email}", flush=True)
    return user, session_token, session_row.expires_at


def register_failure(database_session, user: User) -> None:
    user.failed_login_count += 1
    if user.failed_login_count >= MAX_FAILURES:
        user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=LOCK_MINUTES)
    database_session.commit()


def login_account(
    email: str,
    password: str,
    client_type: str,
    user_agent: str | None,
) -> tuple[User, str, datetime]:
    email = normalize_email(email)
    with session_scope() as database_session:
        user = find_user(database_session, email)
        if user is None or not verify_password(user.password_hash, password):
            if user is not None:
                register_failure(database_session, user)
            raise ApiError(
                401,
                "UNAUTHENTICATED",
                "Sign-in failed",
                "Email or password is incorrect.",
            )
        if user.locked_until and user.locked_until > datetime.now(timezone.utc):
            retry = int(
                (user.locked_until - datetime.now(timezone.utc)).total_seconds()
            )
            raise ApiError(
                429,
                "ACCOUNT_LOCKED",
                "Account temporarily locked",
                "Try again after the lock expires.",
                headers={"Retry-After": str(max(1, retry))},
            )
        user.failed_login_count = 0
        user.locked_until = None
        user.last_login_at = datetime.now(timezone.utc)
        token, session_row = create_session(
            database_session, user.id, client_type, user_agent
        )
        database_session.commit()
    return user, token, session_row.expires_at


def refresh_account(context: AuthContext) -> tuple[str, datetime]:
    with session_scope() as database_session:
        record = database_session.get(Session, UUID(context.session_id))
        if record is None:
            raise ApiError(401, "UNAUTHENTICATED", "Session expired", "Sign in again.")
        record.revoked_at = datetime.now(timezone.utc)
        token, new_record = create_session(
            database_session,
            context.user.id,
            record.client_type,
            record.user_agent,
        )
        database_session.commit()
    return token, new_record.expires_at


def logout_account(context: AuthContext) -> None:
    with session_scope() as database_session:
        record = database_session.get(Session, UUID(context.session_id))
        if record is not None:
            record.revoked_at = datetime.now(timezone.utc)
            database_session.commit()
