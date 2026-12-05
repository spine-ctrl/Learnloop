from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import delete, select

from app.core.auth import AuthContext
from app.core.errors import ApiError
from app.db import session_scope
from app.models import (
    Category,
    Collection,
    ModerationAction,
    Profile,
    Rating,
    Resource,
    SavedItem,
    Session,
    User,
    UserSubject,
)
from app.services.common import revoke_user_sessions


def get_me_data(user_id: UUID) -> dict:
    with session_scope() as database_session:
        user = database_session.get(User, user_id)
        profile = database_session.get(Profile, user_id)
        if user is None or profile is None:
            raise ApiError(401, "UNAUTHENTICATED", "Account missing", "Sign in again.")
        subjects = database_session.scalars(
            select(Category)
            .join(UserSubject, UserSubject.category_id == Category.id)
            .where(UserSubject.user_id == user_id)
            .order_by(UserSubject.position)
        ).all()
        complete = profile.grade is not None and len(subjects) > 0
        return {
            "user": user,
            "profile": profile,
            "subjects": subjects,
            "onboarding_complete": complete,
        }


def update_profile(user_id: UUID, payload: dict) -> Profile:
    with session_scope() as database_session:
        profile = database_session.get(Profile, user_id)
        if profile is None:
            profile = Profile(user_id=user_id, display_name="Student")
            database_session.add(profile)
        for field, value in payload.items():
            if hasattr(profile, field):
                setattr(profile, field, value)
        database_session.commit()
        return profile


def replace_subjects(user_id: UUID, category_ids: list[UUID]) -> list[Category]:
    if len(category_ids) != len(set(category_ids)):
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Choose each subject once.",
        )
    with session_scope() as database_session:
        found = database_session.scalars(
            select(Category).where(
                Category.id.in_(category_ids), Category.active.is_(True)
            )
        ).all()
        if len(found) != len(category_ids):
            raise ApiError(
                422,
                "VALIDATION_FAILED",
                "Validation failed",
                "Choose active subjects that exist.",
            )
        database_session.execute(
            delete(UserSubject).where(UserSubject.user_id == user_id)
        )
        for position, category_id in enumerate(category_ids, start=1):
            database_session.add(
                UserSubject(user_id=user_id, category_id=category_id, position=position)
            )
        database_session.commit()
        return found


def list_sessions(user_id: UUID, current_id: str) -> list[dict]:
    with session_scope() as database_session:
        records = database_session.scalars(
            select(Session)
            .where(Session.user_id == user_id)
            .order_by(Session.created_at.desc())
        ).all()
        return [
            {
                "id": record.id,
                "client_type": record.client_type,
                "user_agent": record.user_agent,
                "created_at": record.created_at,
                "last_used_at": record.last_used_at,
                "expires_at": record.expires_at,
                "current": str(record.id) == current_id,
            }
            for record in records
        ]


def revoke_session(user_id: UUID, session_id: UUID) -> None:
    with session_scope() as database_session:
        record = database_session.get(Session, session_id)
        if record is None or record.user_id != user_id:
            raise ApiError(404, "NOT_FOUND", "Not found", "Session not found.")
        record.revoked_at = datetime.now(timezone.utc)
        database_session.commit()


def revoke_all_sessions(user_id: UUID, current_id: str) -> None:
    with session_scope() as database_session:
        database_session.execute(
            Session.__table__.update()
            .where(
                Session.user_id == user_id,
                Session.id != UUID(current_id),
                Session.revoked_at.is_(None),
            )
            .values(revoked_at=datetime.now(timezone.utc))
        )
        database_session.commit()


def export_user_data(user_id: UUID) -> dict:
    with session_scope() as database_session:
        user = database_session.get(User, user_id)
        profile = database_session.get(Profile, user_id)
        if user is None:
            raise ApiError(401, "UNAUTHENTICATED", "Account missing", "Sign in again.")
        return {
            "user": {
                "id": str(user.id),
                "email": user.email,
                "role": user.role,
                "status": user.status,
                "created_at": user.created_at.isoformat(),
            },
            "profile": serialize_row(profile, ("display_name", "bio", "grade")),
            "subjects": [
                str(subject.category_id)
                for subject in database_session.scalars(
                    select(UserSubject).where(UserSubject.user_id == user_id)
                ).all()
            ],
            "sessions": [
                {
                    "id": str(row.id),
                    "client_type": row.client_type,
                    "created_at": row.created_at.isoformat(),
                }
                for row in database_session.scalars(
                    select(Session).where(Session.user_id == user_id)
                ).all()
            ],
            "saved_items": [
                str(row.resource_id)
                for row in database_session.scalars(
                    select(SavedItem).where(SavedItem.user_id == user_id)
                ).all()
            ],
            "collections": [
                {"id": str(row.id), "name": row.name}
                for row in database_session.scalars(
                    select(Collection).where(Collection.user_id == user_id)
                ).all()
            ],
            "uploads": [
                {"id": str(row.id), "title": row.title}
                for row in database_session.scalars(
                    select(Resource).where(Resource.owner_id == user_id)
                ).all()
            ],
            "ratings": [
                {"resource_id": str(row.resource_id), "rating": row.rating}
                for row in database_session.scalars(
                    select(Rating).where(Rating.user_id == user_id)
                ).all()
            ],
        }


def serialize_row(row, fields: tuple[str, ...]) -> dict:
    if row is None:
        return {}
    return {field: getattr(row, field) for field in fields}


def delete_account(context: AuthContext) -> None:
    with session_scope() as database_session:
        user = database_session.get(User, context.user.id)
        profile = database_session.get(Profile, context.user.id)
        if user is None:
            return
        user.deleted_at = datetime.now(timezone.utc)
        user.status = "suspended"
        user.email = f"deleted-{uuid4().hex}@example.invalid"
        if profile is not None:
            profile.display_name = "Deleted user"
            profile.bio = None
            profile.school = None
            profile.locality = None
        revoke_user_sessions(database_session, user.id)
        database_session.commit()


def set_user_status(actor: AuthContext, user_id: UUID, status: str) -> None:
    if status not in ("active", "suspended"):
        raise ApiError(422, "VALIDATION_FAILED", "Validation failed", "Unknown status.")
    if str(actor.user.id) == str(user_id):
        raise ApiError(
            400, "BAD_REQUEST", "Cannot change own status", "Ask another admin."
        )
    with session_scope() as database_session:
        user = database_session.get(User, user_id)
        if user is None:
            raise ApiError(404, "NOT_FOUND", "Not found", "User not found.")
        user.status = status
        action = "suspend_user" if status == "suspended" else "unsuspend_user"
        database_session.add(
            ModerationAction(
                moderator_id=actor.user.id, action=action, notes=f"status={status}"
            )
        )
        database_session.commit()
