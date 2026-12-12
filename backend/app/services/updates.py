from __future__ import annotations

from datetime import date, datetime, timezone
from uuid import UUID

from sqlalchemy import func, select

from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import ModerationAction, Profile, Resource, User
from app.services import announcements

TITLES = {
    "approve": "Your upload was published",
    "reject": "Your upload was rejected",
    "request_changes": "Changes requested on your upload",
    "hide": "Your upload was hidden",
    "remove": "Your upload was removed",
    "restore": "Your upload was restored",
}
TYPES = {
    "approve": "review",
    "reject": "review",
    "request_changes": "review",
    "hide": "moderation",
    "remove": "moderation",
    "restore": "moderation",
}
PRIORITY = {"announcement": 0, "review": 1, "moderation": 2, "milestone": 3}
UPDATE_TYPES = ("announcement", "review", "moderation", "milestone")


def serialize(action: ModerationAction, resource: Resource) -> dict:
    return {
        "type": TYPES.get(action.action, "review"),
        "title": TITLES.get(action.action, "Your upload was updated"),
        "date": action.created_at.date().isoformat(),
        "resource_id": str(resource.id),
        "resource_title": resource.title,
        "note": action.notes or resource.review_note,
        "body": None,
        "announcement_id": None,
        "level": None,
    }


def moderation_updates(database_session, user_id: UUID) -> list[dict]:
    rows = database_session.execute(
        select(ModerationAction, Resource)
        .join(Resource, Resource.id == ModerationAction.resource_id)
        .where(
            Resource.owner_id == user_id,
            ModerationAction.action.in_(tuple(TITLES)),
        )
        .order_by(ModerationAction.created_at.desc(), ModerationAction.id.desc())
    ).all()
    return [serialize(action, resource) for action, resource in rows]


def milestone_updates(database_session, user_id: UUID) -> list[dict]:
    from app.services.dashboard import LEVEL_THRESHOLDS

    uploaded = (
        database_session.execute(
            select(func.coalesce(Resource.published_at, Resource.created_at))
            .where(
                Resource.owner_id == user_id,
                Resource.status == "published",
                Resource.deleted_at.is_(None),
            )
            .order_by(
                func.coalesce(Resource.published_at, Resource.created_at), Resource.id
            )
        )
        .scalars()
        .all()
    )
    dates = [moment.date().isoformat() for moment in uploaded]
    result = []
    for level, threshold in enumerate(LEVEL_THRESHOLDS, start=1):
        if threshold > len(dates):
            break
        result.append(
            {
                "type": "milestone",
                "title": f"Reached L{level}",
                "body": f"{threshold} approved uploads",
                "date": dates[threshold - 1],
                "resource_id": None,
                "resource_title": None,
                "note": None,
                "announcement_id": None,
                "level": level,
            }
        )
    return result


def announcement_updates(user_id: UUID) -> list[dict]:
    role = None
    with session_scope() as database_session:
        role = database_session.scalars(
            select(User.role).where(User.id == user_id)
        ).first()
    return [
        {
            "type": "announcement",
            "title": item["title"],
            "body": item["body"],
            "date": (item["publish_at"] or item["created_at"]).date().isoformat(),
            "resource_id": None,
            "resource_title": None,
            "note": None,
            "announcement_id": item["id"],
            "level": None,
        }
        for item in announcements.live_for_user(user_id, role)
    ]


def sort_key(item: dict) -> tuple:
    return (
        -date.fromisoformat(item["date"]).toordinal(),
        PRIORITY.get(item["type"], 1),
        item["title"],
    )


def collect_updates(user_id: UUID) -> list[dict]:
    with session_scope() as database_session:
        items = moderation_updates(database_session, user_id)
        items.extend(milestone_updates(database_session, user_id))
    items.extend(announcement_updates(user_id))
    items.sort(key=sort_key)
    return items


def recent_updates(user_id: UUID, limit: int = 5) -> list[dict]:
    return collect_updates(user_id)[:limit]


def list_updates(
    user_id: UUID, page: int, page_size: int, update_type: str | None = None
) -> tuple[list[dict], dict]:
    items = collect_updates(user_id)
    if update_type:
        items = [item for item in items if item["type"] == update_type]
    start = (page - 1) * page_size
    return items[start : start + page_size], pagination_meta(
        page, page_size, len(items)
    )


def unseen_count(user_id: UUID) -> int:
    items = collect_updates(user_id)
    with session_scope() as database_session:
        seen_at = database_session.scalar(
            select(Profile.updates_seen_at).where(Profile.user_id == user_id)
        )
    if seen_at is None:
        return len(items)
    seen_date = seen_at.date()
    return sum(1 for item in items if date.fromisoformat(item["date"]) > seen_date)


def mark_seen(user_id: UUID) -> None:
    with session_scope() as database_session:
        profile = database_session.get(Profile, user_id)
        if profile is None:
            return
        profile.updates_seen_at = datetime.now(timezone.utc)
        database_session.commit()
