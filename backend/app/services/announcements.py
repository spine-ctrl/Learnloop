from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import Announcement, Resource, User
from app.services import admin_audit

AUDIENCES = ("all", "students", "contributors", "moderators")
STATUSES = ("draft", "scheduled", "live", "expired")
CREATE_STATUSES = ("draft", "scheduled")
STAFF_ROLES = ("moderator", "admin")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def invalid(field: str, message: str) -> ApiError:
    return ApiError(
        422,
        "VALIDATION_FAILED",
        "Validation failed",
        "Check the announcement fields.",
        errors=[{"field": field, "message": message}],
    )


def serialize(announcement: Announcement) -> dict:
    return {
        "id": str(announcement.id),
        "title": announcement.title,
        "body": announcement.body,
        "audience": announcement.audience,
        "status": announcement.status,
        "publish_at": announcement.publish_at,
        "expires_at": announcement.expires_at,
        "created_at": announcement.created_at,
        "created_by": str(announcement.created_by) if announcement.created_by else None,
    }


def is_live(announcement: Announcement, now: datetime | None = None) -> bool:
    moment = now or utcnow()
    publish_at = as_utc(announcement.publish_at)
    expires_at = as_utc(announcement.expires_at)
    return (
        announcement.status == "live"
        and (publish_at is None or publish_at <= moment)
        and (expires_at is None or expires_at > moment)
    )


def audiences_for(user_id: UUID | None, role: str | None) -> tuple[str, ...]:
    """Choose the audiences a viewer may see.

    Staff see every audience, including student-only messages. A signed-in
    contributor also keeps their role's audience, so a student contributor sees
    ``all``, ``students`` and ``contributors``.
    """
    if role is None and user_id is not None:
        with session_scope() as database_session:
            role = database_session.scalars(
                select(User.role).where(User.id == user_id)
            ).first()
    audiences = {"all"}
    if role in STAFF_ROLES:
        audiences.update(AUDIENCES)
    elif role == "student":
        audiences.add("students")
    if user_id is not None:
        with session_scope() as database_session:
            contributed = database_session.scalars(
                select(Resource.id)
                .where(
                    Resource.owner_id == user_id,
                    Resource.status == "published",
                    Resource.deleted_at.is_(None),
                )
                .limit(1)
            ).first()
        if contributed is not None:
            audiences.add("contributors")
    return tuple(audience for audience in AUDIENCES if audience in audiences)


def live_statement(user_id: UUID | None, role: str | None):
    now = utcnow()
    return (
        select(Announcement)
        .where(
            Announcement.status == "live",
            Announcement.audience.in_(audiences_for(user_id, role)),
            Announcement.publish_at.is_(None) | (Announcement.publish_at <= now),
            Announcement.expires_at.is_(None) | (Announcement.expires_at > now),
        )
        .order_by(
            Announcement.publish_at.desc().nullslast(),
            Announcement.created_at.desc(),
            Announcement.id.desc(),
        )
    )


def live_for_user(user_id: UUID | None = None, role: str | None = None) -> list[dict]:
    """Return every live announcement visible to this viewer."""
    with session_scope() as database_session:
        rows = database_session.scalars(live_statement(user_id, role)).all()
        return [serialize(row) for row in rows]


def paginate_for_user(
    user_id: UUID | None, role: str | None, page: int, page_size: int
) -> tuple[list[dict], dict]:
    statement = live_statement(user_id, role)
    with session_scope() as database_session:
        total = int(
            database_session.scalar(
                select(func.count()).select_from(statement.subquery())
            )
            or 0
        )
        rows = database_session.scalars(
            statement.limit(page_size).offset((page - 1) * page_size)
        ).all()
        return [serialize(row) for row in rows], pagination_meta(page, page_size, total)


def list_all() -> list[dict]:
    with session_scope() as database_session:
        rows = database_session.scalars(
            select(Announcement).order_by(
                Announcement.publish_at.desc().nullslast(),
                Announcement.created_at.desc(),
                Announcement.id.desc(),
            )
        ).all()
        return [serialize(row) for row in rows]


def paginate_all(page: int, page_size: int) -> tuple[list[dict], dict]:
    data = list_all()
    start = (page - 1) * page_size
    return data[start : start + page_size], pagination_meta(page, page_size, len(data))


def validate(payload: dict, *, current: Announcement | None = None) -> dict:
    values: dict = {}
    base = {
        "title": current.title if current else None,
        "body": current.body if current else None,
        "audience": current.audience if current else "all",
        "status": current.status if current else "draft",
        "publish_at": current.publish_at if current else None,
        "expires_at": current.expires_at if current else None,
    }
    values.update(base)
    for field in ("publish_at", "expires_at"):
        if field in payload:
            values[field] = as_utc(payload[field])
    for field in ("title", "body", "audience", "status"):
        if field in payload:
            values[field] = payload[field]

    if not isinstance(values["title"], str) or not values["title"].strip():
        raise invalid("title", "Title must be between 1 and 120 characters.")
    if len(values["title"]) > 120:
        raise invalid("title", "Title must be at most 120 characters.")
    if not isinstance(values["body"], str) or not values["body"].strip():
        raise invalid("body", "Body must be between 1 and 5000 characters.")
    if len(values["body"]) > 5000:
        raise invalid("body", "Body must be at most 5000 characters.")
    if values["audience"] not in AUDIENCES:
        raise invalid("audience", "Unknown audience.")
    allowed = STATUSES if current is not None else CREATE_STATUSES
    if values["status"] not in allowed:
        raise invalid("status", "Unknown status for this operation.")

    publish_at, expires_at = values["publish_at"], values["expires_at"]
    if publish_at and expires_at and expires_at <= publish_at:
        raise invalid("expires_at", "Expires after publish_at is required.")
    now = utcnow()
    if values["status"] == "scheduled":
        if publish_at is None or publish_at <= now:
            raise invalid("publish_at", "Scheduled announcements need a future time.")
    if values["status"] == "live" and (publish_at is None or publish_at > now):
        values["publish_at"] = now
    return values


def create(user_id: UUID, payload: dict) -> dict:
    values = validate(payload)
    with session_scope() as database_session:
        announcement = Announcement(created_by=user_id, **values)
        database_session.add(announcement)
        database_session.flush()
        database_session.refresh(announcement)
        result = serialize(announcement)
        admin_audit.record(
            user_id,
            "announcement",
            notes=f"Created announcement {result['id']}: {result['title']}",
            database_session=database_session,
        )
        database_session.commit()
    return result


def update(user_id: UUID, announcement_id: UUID, payload: dict) -> dict:
    with session_scope() as database_session:
        announcement = database_session.get(Announcement, announcement_id)
        if announcement is None:
            raise ApiError(
                404, "NOT_FOUND", "Announcement not found", "No such announcement."
            )
        values = validate(payload, current=announcement)
        for field, value in values.items():
            setattr(announcement, field, value)
        result = serialize(announcement)
        admin_audit.record(
            user_id,
            "announcement",
            notes=f"Updated announcement {result['id']}: {result['title']}",
            database_session=database_session,
        )
        database_session.commit()
    return result


def delete(user_id: UUID, announcement_id: UUID) -> None:
    with session_scope() as database_session:
        announcement = database_session.get(Announcement, announcement_id)
        if announcement is None:
            raise ApiError(
                404, "NOT_FOUND", "Announcement not found", "No such announcement."
            )
        notes = f"Deleted announcement {announcement_id}: {announcement.title}"
        database_session.delete(announcement)
        admin_audit.record(
            user_id,
            "announcement",
            notes=notes,
            database_session=database_session,
        )
        database_session.commit()
