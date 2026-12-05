from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, select

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import FeedbackMessage, Profile, User

TYPES = ("idea", "problem", "praise")
STATUSES = ("new", "read", "done")
TRANSITIONS = {"new": ("read", "done"), "read": ("done",)}


def invalid(field: str, message: str) -> ApiError:
    return ApiError(
        422,
        "VALIDATION_FAILED",
        "Validation failed",
        "Check the feedback fields.",
        errors=[{"field": field, "message": message}],
    )


def display_name(database_session, message: FeedbackMessage) -> str:
    if message.user_id is None:
        return "Guest"
    profile = database_session.get(Profile, message.user_id)
    if profile is not None and profile.display_name:
        return profile.display_name
    user = database_session.get(User, message.user_id)
    return user.email.split("@", 1)[0] if user is not None else "Guest"


def serialize(database_session, message: FeedbackMessage) -> dict:
    return {
        "id": str(message.id),
        "user_id": str(message.user_id) if message.user_id else None,
        "display_name": display_name(database_session, message),
        "page": message.page,
        "type": message.type,
        "message": message.message,
        "contact_email": message.contact_email,
        "status": message.status,
        "created_at": message.created_at,
        "updated_at": message.updated_at,
    }


def submit(user_id: UUID | None, payload: dict) -> dict:
    with session_scope() as database_session:
        message = FeedbackMessage(
            user_id=user_id,
            page=payload.get("page") or None,
            type=payload["type"],
            message=payload["message"].strip(),
            contact_email=payload.get("contact_email") or None,
            status="new",
        )
        database_session.add(message)
        database_session.commit()
        return serialize(database_session, message)


def list_messages(
    type: str | None, status: str | None, page: int, page_size: int
) -> tuple[list[dict], dict]:
    if type is not None and type not in TYPES:
        raise invalid("type", "Unknown feedback type.")
    if status is not None and status not in STATUSES:
        raise invalid("status", "Unknown feedback status.")
    conditions = []
    if type is not None:
        conditions.append(FeedbackMessage.type == type)
    if status is not None:
        conditions.append(FeedbackMessage.status == status)
    with session_scope() as database_session:
        total = int(
            database_session.scalar(
                select(func.count()).select_from(FeedbackMessage).where(*conditions)
            )
            or 0
        )
        rows = database_session.scalars(
            select(FeedbackMessage)
            .where(*conditions)
            .order_by(FeedbackMessage.created_at.desc(), FeedbackMessage.id.desc())
            .limit(page_size)
            .offset((page - 1) * page_size)
        ).all()
        data = [serialize(database_session, row) for row in rows]
    return data, pagination_meta(page, page_size, total)


def set_status(message_id: UUID, status: str) -> dict:
    if status not in ("read", "done"):
        raise invalid("status", "Status must be read or done.")
    with session_scope() as database_session:
        message = database_session.get(FeedbackMessage, message_id)
        if message is None:
            raise ApiError(
                404, "NOT_FOUND", "Feedback not found", "No such feedback message."
            )
        if message.status == "done" or status not in TRANSITIONS.get(
            message.status, ()
        ):
            raise ApiError(
                409,
                "CONFLICT",
                "Invalid state transition",
                "This feedback message cannot move to that status.",
            )
        message.status = status
        database_session.commit()
        return serialize(database_session, message)
