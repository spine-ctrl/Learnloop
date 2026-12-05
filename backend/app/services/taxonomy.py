from __future__ import annotations

from uuid import UUID

from sqlalchemy import and_, delete, func, literal, select
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.core.errors import ApiError
from app.core.limits import FILE_MIMES, MAX_UPLOAD_BYTES, VIDEO_HOSTS
from app.db import session_scope
from app.models import (
    Category,
    ModerationAction,
    Resource,
    ResourceTag,
    Tag,
)

LEVELS = {
    "primary": "Grades 1 to 5",
    "middle": "Grades 6 to 8",
    "secondary": "Grades 9 to 10",
    "senior_secondary": "Grades 11 to 12",
}
CAPABILITIES = {
    "search": True,
    "downloads": True,
    "video_links": True,
    "inline_preview": ["pdf", "jpg", "png"],
}


def category_dict(row) -> dict:
    category = row[0]
    return {
        "id": str(category.id),
        "name": category.name,
        "slug": category.slug,
        "description": category.description,
        "icon": category.icon,
        "tint": category.tint,
        "sort_order": category.sort_order,
        "active": category.active,
        "published_count": int(row[1] or 0),
    }


def meta_data() -> dict:
    with session_scope() as database_session:
        categories = database_session.scalars(
            select(Category).order_by(Category.sort_order, Category.name)
        ).all()
        category_briefs = [
            {
                "id": str(category.id),
                "name": category.name,
                "slug": category.slug,
                "tint": category.tint,
            }
            for category in categories
        ]
    return {
        "max_upload_bytes": MAX_UPLOAD_BYTES,
        "file_types": sorted({*FILE_MIMES, "video"}),
        "video_hosts": sorted(VIDEO_HOSTS),
        "grades": list(range(1, 13)),
        "levels": LEVELS,
        "categories": category_briefs,
        "capabilities": CAPABILITIES,
    }


def category_query(active: bool | None = None):
    conditions = []
    if active is not None:
        conditions.append(Category.active == active)
    published = and_(
        Resource.category_id == Category.id,
        Resource.status == "published",
        Resource.deleted_at.is_(None),
    )
    return (
        select(Category, func.count(Resource.id))
        .outerjoin(Resource, published)
        .where(*conditions)
        .group_by(
            Category.id,
            Category.name,
            Category.slug,
            Category.description,
            Category.icon,
            Category.tint,
            Category.sort_order,
            Category.active,
        )
        .order_by(Category.sort_order, Category.name)
    )


def list_categories(active: bool | None) -> list[dict]:
    with session_scope() as database_session:
        rows = database_session.execute(category_query(active)).all()
    return [category_dict(row) for row in rows]


def get_category(slug: str) -> dict:
    with session_scope() as database_session:
        row = database_session.execute(
            category_query().where(Category.slug == slug)
        ).one_or_none()
    if row is None:
        raise ApiError(404, "NOT_FOUND", "Category not found", "No such category.")
    return category_dict(row)


def escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def autocomplete_tags(query: str, limit: int = 20) -> list[dict]:
    term = (query or "").strip()
    if not term:
        return []
    count = (
        select(func.count())
        .select_from(ResourceTag)
        .where(ResourceTag.tag_id == Tag.id)
        .correlate(Tag)
        .scalar_subquery()
    )
    with session_scope() as database_session:
        rows = database_session.execute(
            select(Tag.id, Tag.name, Tag.slug, count.label("resource_count"))
            .where(Tag.name.ilike(f"%{escape_like(term)}%", escape="\\"))
            .order_by(func.similarity(Tag.name, term).desc(), Tag.name.asc())
            .limit(limit)
        ).all()
    return [
        {
            "id": str(row[0]),
            "name": row[1],
            "slug": row[2],
            "resource_count": int(row[3] or 0),
        }
        for row in rows
    ]


def merge_tags(admin_id: UUID, source_slug: str, target_slug: str) -> dict:
    if source_slug == target_slug:
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Choose two different tags.",
            errors=[{"field": "target_slug", "message": "Tags must be different."}],
        )
    with session_scope() as database_session:
        source = database_session.scalars(
            select(Tag).where(Tag.slug == source_slug)
        ).one_or_none()
        target = database_session.scalars(
            select(Tag).where(Tag.slug == target_slug)
        ).one_or_none()
        if source is None or target is None:
            raise ApiError(404, "NOT_FOUND", "Tag not found", "Choose existing tags.")
        resource_ids = set(
            database_session.scalars(
                select(ResourceTag.resource_id).where(ResourceTag.tag_id == source.id)
            ).all()
        )
        if resource_ids:
            source_links = select(
                ResourceTag.resource_id,
                literal(target.id, type_=PGUUID(as_uuid=True)).label("tag_id"),
            ).where(ResourceTag.tag_id == source.id)
            database_session.execute(
                pg_insert(ResourceTag)
                .from_select(["resource_id", "tag_id"], source_links)
                .on_conflict_do_nothing(index_elements=["resource_id", "tag_id"])
            )
        database_session.execute(
            delete(ResourceTag).where(ResourceTag.tag_id == source.id)
        )
        database_session.delete(source)
        database_session.add(
            ModerationAction(
                moderator_id=admin_id,
                action="merge_tag",
                notes=f"Merged '{source_slug}' into '{target_slug}'.",
            )
        )
        database_session.commit()
    return {
        "merged_from": source_slug,
        "merged_into": target_slug,
        "resources_moved": len(resource_ids),
    }
