from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import ModerationAction, Profile
from app.models.community import MODERATION_ACTIONS


def invalid(field: str, message: str) -> ApiError:
    return ApiError(
        422,
        "VALIDATION_FAILED",
        "Validation failed",
        "Check the audit filter.",
        errors=[{"field": field, "message": message}],
    )


def record(
    actor_id: UUID | None,
    action: str,
    notes: str | None = None,
    *,
    database_session=None,
    resource_id: UUID | None = None,
    report_id: UUID | None = None,
    comment_id: UUID | None = None,
) -> None:
    """Write an admin or moderation action to the shared audit trail.

    Pass the caller's session so the action and the change it describes commit
    together. Standalone callers get their own short session.
    """
    if action not in MODERATION_ACTIONS:
        raise invalid("action", "Unknown audit action.")
    values = dict(
        moderator_id=actor_id,
        action=action,
        notes=notes,
        resource_id=resource_id,
        report_id=report_id,
        comment_id=comment_id,
        created_at=datetime.now(timezone.utc),
    )
    if database_session is not None:
        database_session.add(ModerationAction(**values))
        return
    with session_scope() as session:
        session.add(ModerationAction(**values))
        session.commit()


def serialize(database_session, action: ModerationAction) -> dict:
    profile = (
        database_session.get(Profile, action.moderator_id)
        if action.moderator_id is not None
        else None
    )
    return {
        "id": str(action.id),
        "action": action.action,
        "notes": action.notes,
        "created_at": action.created_at,
        "moderator_id": str(action.moderator_id) if action.moderator_id else None,
        "moderator_display_name": profile.display_name if profile else None,
        "resource_id": str(action.resource_id) if action.resource_id else None,
        "report_id": str(action.report_id) if action.report_id else None,
        "comment_id": str(action.comment_id) if action.comment_id else None,
    }


def list_actions(
    action: str | None, moderator_id: UUID | None, page: int, page_size: int
) -> tuple[list[dict], dict]:
    if action is not None and action not in MODERATION_ACTIONS:
        raise invalid("action", "Unknown audit action.")
    conditions = []
    if action is not None:
        conditions.append(ModerationAction.action == action)
    if moderator_id is not None:
        conditions.append(ModerationAction.moderator_id == moderator_id)
    with session_scope() as database_session:
        total = int(
            database_session.scalar(
                select(func.count()).select_from(ModerationAction).where(*conditions)
            )
            or 0
        )
        rows = database_session.scalars(
            select(ModerationAction)
            .where(*conditions)
            .order_by(ModerationAction.created_at.desc(), ModerationAction.id.desc())
            .limit(page_size)
            .offset((page - 1) * page_size)
        ).all()
        data = [serialize(database_session, row) for row in rows]
    return data, pagination_meta(page, page_size, total)
