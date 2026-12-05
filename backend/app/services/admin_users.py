from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, or_, select

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import Profile, Resource, Session, User
from app.services import admin_audit
from app.services.common import revoke_user_sessions

ROLES = ("student", "moderator", "admin")
STATUSES = ("active", "suspended")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def invalid(field: str, message: str) -> ApiError:
    return ApiError(
        422,
        "VALIDATION_FAILED",
        "Validation failed",
        "Check the submitted user details.",
        errors=[{"field": field, "message": message}],
    )


def validate_choice(field: str, value: str | None, allowed: tuple[str, ...]) -> None:
    if value is not None and value not in allowed:
        raise invalid(field, f"Use one of: {', '.join(allowed)}.")


def escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def published_total() -> object:
    return (
        select(func.count(Resource.id))
        .where(
            Resource.owner_id == User.id,
            Resource.status == "published",
            Resource.deleted_at.is_(None),
        )
        .correlate(User)
        .scalar_subquery()
    )


def session_total() -> object:
    return (
        select(func.count(Session.id))
        .where(
            Session.user_id == User.id,
            Session.revoked_at.is_(None),
            Session.expires_at > utcnow(),
        )
        .correlate(User)
        .scalar_subquery()
    )


def user_select():
    return select(
        User,
        func.coalesce(Profile.display_name, "Deleted user").label("display_name"),
        published_total().label("published_count"),
        session_total().label("session_count"),
    ).outerjoin(Profile, Profile.user_id == User.id)


def filters(q: str | None, role: str | None, status: str | None) -> list:
    validate_choice("role", role, ROLES)
    validate_choice("status", status, STATUSES)
    clauses = [User.deleted_at.is_(None)]
    if role is not None:
        clauses.append(User.role == role)
    if status is not None:
        clauses.append(User.status == status)
    if q:
        pattern = f"%{escape_like(q)}%"
        clauses.append(
            or_(
                User.email.ilike(pattern, escape="\\"),
                Profile.display_name.ilike(pattern, escape="\\"),
            )
        )
    return clauses


def serialize(row) -> dict:
    user, display_name, published, sessions = row
    return {
        "id": str(user.id),
        "email": user.email,
        "display_name": display_name,
        "role": user.role,
        "status": user.status,
        "email_verified_at": user.email_verified_at,
        "created_at": user.created_at,
        "published_count": int(published),
        "session_count": int(sessions),
    }


def find_user(database_session, user_id: UUID):
    row = database_session.execute(
        user_select().where(User.id == user_id, User.deleted_at.is_(None))
    ).one_or_none()
    if row is None:
        raise ApiError(404, "NOT_FOUND", "User not found", "No such user.")
    return row


def list_users(
    q: str | None, role: str | None, status: str | None, page: int, page_size: int
) -> tuple[list[dict], dict]:
    clauses = filters(q, role, status)
    with session_scope() as database_session:
        total = int(
            database_session.scalar(
                select(func.count())
                .select_from(User)
                .outerjoin(Profile, Profile.user_id == User.id)
                .where(*clauses)
            )
            or 0
        )
        rows = database_session.execute(
            user_select()
            .where(*clauses)
            .order_by(User.created_at.desc(), User.id.desc())
            .limit(page_size)
            .offset((page - 1) * page_size)
        ).all()
        data = [serialize(row) for row in rows]
    return data, pagination_meta(page, page_size, total)


def audit_notes(text: str, reason: str | None) -> str:
    return f"{text}; reason={reason}" if reason else text


def update_user(actor_id: UUID, user_id: UUID, payload: dict) -> dict:
    role = payload.get("role")
    status = payload.get("status")
    validate_choice("role", role, ROLES)
    validate_choice("status", status, STATUSES)
    if role is None and status is None:
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Provide a role or a status.",
            errors=[
                {"field": "role", "message": "Role or status is required."},
                {"field": "status", "message": "Role or status is required."},
            ],
        )
    if actor_id == user_id:
        own_fields = []
        if role is not None:
            own_fields.append(
                {"field": "role", "message": "You cannot change your role."}
            )
        if status is not None:
            own_fields.append(
                {"field": "status", "message": "You cannot change your own status."}
            )
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "An admin cannot change their own account.",
            errors=own_fields,
        )

    reason = (payload.get("reason") or "").strip() or None
    with session_scope() as database_session:
        row = find_user(database_session, user_id)
        user = row[0]
        old_role, old_status = user.role, user.status
        if role is not None:
            user.role = role
        if status is not None:
            user.status = status
        if role is not None and role != old_role:
            admin_audit.record(
                actor_id,
                "change_role",
                f"{old_role} -> {role}",
                database_session=database_session,
            )
        if status is not None and status != old_status:
            action = "suspend_user" if status == "suspended" else "unsuspend_user"
            admin_audit.record(
                actor_id,
                action,
                audit_notes(status, reason),
                database_session=database_session,
            )
        database_session.commit()
        return serialize(row)


def sign_out_everywhere(actor_id: UUID, user_id: UUID) -> dict:
    with session_scope() as database_session:
        find_user(database_session, user_id)
        revoked = int(
            database_session.scalar(
                select(func.count())
                .select_from(Session)
                .where(Session.user_id == user_id, Session.revoked_at.is_(None))
            )
            or 0
        )
        revoke_user_sessions(database_session, user_id)
        admin_audit.record(
            actor_id,
            "revoke_sessions",
            f"revoked={revoked}",
            database_session=database_session,
        )
        database_session.commit()
    return {"message": "Sessions revoked.", "revoked": revoked}
