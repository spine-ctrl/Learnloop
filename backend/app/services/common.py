from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select

from app.models import Session, User


def normalize_email(email: str) -> str:
    return email.strip().lower()


def find_user(database_session, email: str) -> User | None:
    return database_session.scalars(
        select(User).where(func.lower(User.email) == email, User.deleted_at.is_(None))
    ).one_or_none()


def revoke_user_sessions(database_session, user_id: UUID) -> None:
    database_session.execute(
        Session.__table__.update()
        .where(Session.user_id == user_id, Session.revoked_at.is_(None))
        .values(revoked_at=datetime.now(timezone.utc))
    )
