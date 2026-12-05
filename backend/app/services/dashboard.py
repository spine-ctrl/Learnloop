from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import and_, case, func, select

from app.db import session_scope
from app.models import (
    Category,
    Profile,
    Resource,
    SavedItem,
    StudyStatus,
    User,
    UserSubject,
    View,
)
from app.services import library, updates

LEVEL_THRESHOLDS = (1, 3, 5, 10, 25)
WEEKS = 5


def greeting(name: str) -> str:
    hour = datetime.now(timezone.utc).hour
    part = "morning" if hour < 12 else "afternoon" if hour < 18 else "evening"
    return f"Good {part}, {name}"


def impact(approved: int) -> dict:
    level = sum(approved >= threshold for threshold in LEVEL_THRESHOLDS)
    next_at = (
        LEVEL_THRESHOLDS[level]
        if level < len(LEVEL_THRESHOLDS)
        else LEVEL_THRESHOLDS[-1]
    )
    percent = (
        100
        if level == len(LEVEL_THRESHOLDS)
        else min(100, round(approved / next_at * 100))
    )
    return {
        "level": level,
        "level_label": f"L{level}",
        "approved_uploads": approved,
        "next_level_at": next_at,
        "percent_to_next": percent,
    }


def suggestion(database_session, user_id: UUID, grade: int | None) -> str:
    subject = database_session.scalars(
        select(Category.name)
        .join(UserSubject, UserSubject.category_id == Category.id)
        .where(UserSubject.user_id == user_id, UserSubject.position == 1)
    ).first()
    if subject:
        return (
            f"Try “grade {grade} {subject.lower()}”"
            if grade
            else f"Try “{subject.lower()}”"
        )
    return "Try “cell biology notes”"


def subject_progress(user_id: UUID) -> list[dict]:
    with session_scope() as database_session:
        rows = database_session.execute(
            select(
                Category.name,
                Category.tint,
                func.count(SavedItem.resource_id),
                func.sum(case((StudyStatus.status == "studied", 1), else_=0)),
            )
            .join(Resource, Resource.id == SavedItem.resource_id)
            .join(Category, Category.id == Resource.category_id)
            .outerjoin(
                StudyStatus,
                and_(
                    StudyStatus.user_id == SavedItem.user_id,
                    StudyStatus.resource_id == SavedItem.resource_id,
                ),
            )
            .where(SavedItem.user_id == user_id)
            .group_by(Category.id, Category.name, Category.tint)
            .order_by(func.count(SavedItem.resource_id).desc(), Category.name)
        ).all()
        return [
            {
                "category": name,
                "tint": tint,
                "saved": int(saved or 0),
                "studied": int(studied or 0),
            }
            for name, tint, saved, studied in rows
        ]


def continue_studying(user_id: UUID, limit: int = 6) -> list[dict]:
    saved = SavedItem.user_id.is_not(None)
    last_opened = func.max(View.occurred_at)
    with session_scope() as database_session:
        rows = database_session.execute(
            select(Resource.id, Resource.title, last_opened, saved, Category.tint)
            .join(Resource, Resource.id == View.resource_id)
            .join(Category, Category.id == Resource.category_id)
            .outerjoin(
                SavedItem,
                and_(
                    SavedItem.user_id == View.user_id,
                    SavedItem.resource_id == View.resource_id,
                ),
            )
            .outerjoin(
                StudyStatus,
                and_(
                    StudyStatus.user_id == View.user_id,
                    StudyStatus.resource_id == View.resource_id,
                ),
            )
            .where(
                View.user_id == user_id,
                Resource.status == "published",
                Resource.deleted_at.is_(None),
                (StudyStatus.status.is_(None) | (StudyStatus.status != "studied")),
            )
            .group_by(Resource.id, Resource.title, Category.tint, SavedItem.user_id)
            .order_by(last_opened.desc())
            .limit(limit)
        ).all()
        return [
            {
                "id": str(resource_id),
                "title": title,
                "last_opened_at": opened_at,
                "saved": bool(is_saved),
                "tint": tint or "sky",
            }
            for resource_id, title, opened_at, is_saved, tint in rows
        ]


def upload_counts(user_id: UUID) -> dict:
    with session_scope() as database_session:
        rows = database_session.execute(
            select(Resource.status, func.count())
            .where(Resource.owner_id == user_id, Resource.deleted_at.is_(None))
            .group_by(Resource.status)
        ).all()
        counts = {status: int(total) for status, total in rows}
        return {
            "published": counts.get("published", 0),
            "pending": counts.get("pending", 0),
            "needs_changes": counts.get("needs_changes", 0),
            "rejected": counts.get("rejected", 0),
        }


def weekly_views(user_id: UUID) -> list[dict]:
    now = datetime.now(timezone.utc)
    start = now - timedelta(weeks=WEEKS)
    with session_scope() as database_session:
        moments = database_session.scalars(
            select(View.occurred_at)
            .join(Resource, Resource.id == View.resource_id)
            .where(Resource.owner_id == user_id, View.occurred_at >= start)
        ).all()
    buckets = [0] * WEEKS
    for moment in moments:
        index = min(WEEKS - 1, max(0, (moment - start).days // 7))
        buckets[index] += 1
    return [
        {"week": f"W{index + 1}", "views": views} for index, views in enumerate(buckets)
    ]


def top_contributors(limit: int = 5) -> list[dict]:
    with session_scope() as database_session:
        rows = database_session.execute(
            select(
                User.id,
                Profile.display_name,
                Category.name,
                Profile.grade,
                func.count(Resource.id),
            )
            .join(Profile, Profile.user_id == User.id)
            .join(Resource, Resource.owner_id == User.id)
            .outerjoin(
                UserSubject,
                and_(UserSubject.user_id == User.id, UserSubject.position == 1),
            )
            .outerjoin(Category, Category.id == UserSubject.category_id)
            .where(Resource.status == "published", Resource.deleted_at.is_(None))
            .group_by(User.id, Profile.display_name, Category.name, Profile.grade)
            .order_by(func.count(Resource.id).desc(), Profile.display_name)
            .limit(limit)
        ).all()
        return [
            {
                "user_id": str(user_id),
                "display_name": name,
                "main_subject": subject,
                "grade": grade,
                "shared": int(shared),
            }
            for user_id, name, subject, grade, shared in rows
        ]


def dashboard(user_id: UUID) -> dict:
    with session_scope() as database_session:
        profile = database_session.get(Profile, user_id)
        name = profile.display_name if profile is not None else "there"
        grade = profile.grade if profile is not None else None
        text = suggestion(database_session, user_id, grade)
        approved = int(
            database_session.scalar(
                select(func.count())
                .select_from(Resource)
                .where(
                    Resource.owner_id == user_id,
                    Resource.status == "published",
                    Resource.deleted_at.is_(None),
                )
            )
            or 0
        )
    uploads = upload_counts(user_id)
    now = datetime.now(timezone.utc)
    week_start = now - timedelta(days=7)
    with session_scope() as database_session:
        uploads["views_this_week"] = int(
            database_session.scalar(
                select(func.count())
                .select_from(View)
                .join(Resource, Resource.id == View.resource_id)
                .where(Resource.owner_id == user_id, View.occurred_at >= week_start)
            )
            or 0
        )
    return {
        "greeting": greeting(name),
        "search_suggestion": text,
        "stats": library.stats(user_id),
        "subject_progress": subject_progress(user_id),
        "continue_studying": continue_studying(user_id),
        "uploads": uploads,
        "impact": impact(approved),
        "weekly_views": weekly_views(user_id),
        "updates": updates.recent_updates(user_id),
        "top_contributors": top_contributors(),
    }
