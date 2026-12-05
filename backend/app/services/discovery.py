from __future__ import annotations

from uuid import UUID

from sqlalchemy import case, func, nullslast, select

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import Resource, ResourceTag, Tag
from app.services.serializers import serialize_resource, tag_slugs

PUBLIC = (Resource.status == "published", Resource.deleted_at.is_(None))


def serialize_all(database_session, rows) -> list[dict]:
    return [serialize_resource(database_session, row) for row in rows]


def related(resource_id: UUID, limit: int = 6) -> tuple[list[dict], dict]:
    with session_scope() as database_session:
        target = database_session.get(Resource, resource_id)
        if (
            target is None
            or target.deleted_at is not None
            or target.status != "published"
        ):
            raise ApiError(404, "NOT_FOUND", "Resource not found", "No such resource.")
        slugs = tag_slugs(database_session, resource_id)
        shared = (
            select(func.count())
            .select_from(ResourceTag)
            .join(Tag, Tag.id == ResourceTag.tag_id)
            .where(
                ResourceTag.resource_id == Resource.id,
                Tag.slug.in_(slugs),
            )
            .correlate(Resource)
            .scalar_subquery()
        )
        score = case((Resource.category_id == target.category_id, 2), else_=0) + shared
        rows = database_session.scalars(
            select(Resource)
            .where(Resource.id != resource_id, *PUBLIC)
            .order_by(
                score.desc(),
                Resource.view_count.desc(),
                nullslast(Resource.published_at.desc()),
            )
            .limit(limit)
        ).all()
        data = serialize_all(database_session, rows)
    return data, pagination_meta(1, limit, len(data))


def recent(limit: int = 8) -> tuple[list[dict], dict]:
    with session_scope() as database_session:
        rows = database_session.scalars(
            select(Resource)
            .where(*PUBLIC)
            .order_by(
                nullslast(Resource.published_at.desc()),
                Resource.created_at.desc(),
            )
            .limit(limit)
        ).all()
        data = serialize_all(database_session, rows)
    return data, pagination_meta(1, limit, len(data))


def popular(limit: int = 8) -> tuple[list[dict], dict]:
    with session_scope() as database_session:
        rows = database_session.scalars(
            select(Resource)
            .where(*PUBLIC)
            .order_by(
                Resource.download_count.desc(),
                Resource.view_count.desc(),
                nullslast(Resource.published_at.desc()),
            )
            .limit(limit)
        ).all()
        data = serialize_all(database_session, rows)
    return data, pagination_meta(1, limit, len(data))
