from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from typing import Iterable

from sqlalchemy import func, select

from app.db import session_scope
from app.models import Download, Profile, Report, Resource, Search, User, View

WINDOW_DAYS = 14
TOP_LIMIT = 5


def utc_today() -> date:
    return datetime.now(timezone.utc).date()


def window_bounds() -> tuple[date, datetime, datetime]:
    start = utc_today() - timedelta(days=WINDOW_DAYS - 1)
    first = datetime.combine(start, time.min, tzinfo=timezone.utc)
    last = datetime.combine(
        start + timedelta(days=WINDOW_DAYS), time.min, tzinfo=timezone.utc
    )
    return start, first, last


def day_counts(moments: Iterable[datetime], start: date, field: str) -> list[dict]:
    counts = {start + timedelta(days=index): 0 for index in range(WINDOW_DAYS)}
    end = start + timedelta(days=WINDOW_DAYS)
    for moment in moments:
        when = (
            moment.astimezone(timezone.utc).date() if moment.tzinfo else moment.date()
        )
        if start <= when < end:
            counts[when] += 1
    return [{"date": day.isoformat(), field: counts[day]} for day in sorted(counts)]


def search_rows(rows) -> list[dict]:
    return [
        {"query": query, "searches": int(count)}
        for query, count in rows
        if query and query.strip()
    ]


def overview() -> dict:
    start, first, last = window_bounds()
    with session_scope() as database_session:
        views = database_session.scalars(
            select(View.occurred_at).where(
                View.occurred_at >= first, View.occurred_at < last
            )
        ).all()
        downloads = database_session.scalars(
            select(Download.occurred_at).where(
                Download.occurred_at >= first, Download.occurred_at < last
            )
        ).all()
        resources = database_session.execute(
            select(
                Resource.id,
                Resource.title,
                Resource.view_count,
                Resource.download_count,
            )
            .where(Resource.status == "published", Resource.deleted_at.is_(None))
            .order_by(
                Resource.view_count.desc(),
                Resource.download_count.desc(),
                Resource.title.asc(),
                Resource.id.asc(),
            )
            .limit(TOP_LIMIT)
        ).all()
        searches = database_session.execute(
            select(Search.query, func.count())
            .where(Search.query.is_not(None), func.trim(Search.query) != "")
            .group_by(Search.query)
            .order_by(func.count().desc(), Search.query.asc())
            .limit(TOP_LIMIT)
        ).all()
        gaps = database_session.execute(
            select(Search.query, func.count())
            .where(
                Search.query.is_not(None),
                func.trim(Search.query) != "",
                Search.result_count == 0,
            )
            .group_by(Search.query)
            .order_by(func.count().desc(), Search.query.asc())
            .limit(TOP_LIMIT)
        ).all()
        total_views = func.coalesce(func.sum(Resource.view_count), 0)
        contributors = database_session.execute(
            select(
                User.id,
                Profile.display_name,
                func.count(Resource.id),
                total_views,
            )
            .join(Profile, Profile.user_id == User.id)
            .join(Resource, Resource.owner_id == User.id)
            .where(
                Resource.status == "published",
                Resource.deleted_at.is_(None),
                User.deleted_at.is_(None),
            )
            .group_by(User.id, Profile.display_name)
            .order_by(
                func.count(Resource.id).desc(),
                total_views.desc(),
                Profile.display_name.asc(),
            )
            .limit(TOP_LIMIT)
        ).all()
        totals = {
            "pending_reviews": int(
                database_session.scalar(
                    select(func.count())
                    .select_from(Resource)
                    .where(
                        Resource.status == "pending",
                        Resource.deleted_at.is_(None),
                    )
                )
                or 0
            ),
            "open_reports": int(
                database_session.scalar(
                    select(func.count())
                    .select_from(Report)
                    .where(Report.status.in_(("open", "reviewing")))
                )
                or 0
            ),
            "published_resources": int(
                database_session.scalar(
                    select(func.count())
                    .select_from(Resource)
                    .where(
                        Resource.status == "published",
                        Resource.deleted_at.is_(None),
                    )
                )
                or 0
            ),
            "contributors": int(
                database_session.scalar(
                    select(func.count(func.distinct(Resource.owner_id)))
                    .select_from(Resource)
                    .join(User, User.id == Resource.owner_id)
                    .where(
                        Resource.status == "published",
                        Resource.deleted_at.is_(None),
                        User.deleted_at.is_(None),
                    )
                )
                or 0
            ),
        }

    return {
        "totals": totals,
        "views_over_time": day_counts(views, start, "views"),
        "downloads_over_time": day_counts(downloads, start, "downloads"),
        "top_resources": [
            {
                "id": str(resource_id),
                "title": title,
                "views": int(views_count),
                "downloads": int(downloads_count),
            }
            for resource_id, title, views_count, downloads_count in resources
        ],
        "top_searches": search_rows(searches),
        "no_result_searches": search_rows(gaps),
        "active_contributors": [
            {
                "user_id": str(user_id),
                "display_name": display_name,
                "shared": int(shared),
                "views": int(views_count),
            }
            for user_id, display_name, shared, views_count in contributors
        ],
    }
