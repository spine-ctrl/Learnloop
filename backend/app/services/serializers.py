from __future__ import annotations

from sqlalchemy import select

from app.core.limits import PREVIEW_TYPES
from app.models import (
    Category,
    Profile,
    Rating,
    Resource,
    ResourceTag,
    SavedItem,
    StudyStatus,
    Tag,
    User,
)


def category_brief(database_session, category_id) -> dict:
    category = database_session.get(Category, category_id)
    if category is None:
        return {"id": str(category_id), "name": "Unknown", "slug": "", "tint": "sky"}
    return {
        "id": str(category.id),
        "name": category.name,
        "slug": category.slug,
        "tint": category.tint,
    }


def owner_display_name(database_session, owner_id) -> str:
    profile = database_session.get(Profile, owner_id)
    if profile is not None and profile.display_name:
        return profile.display_name
    user = database_session.get(User, owner_id)
    return user.email.split("@", 1)[0] if user is not None else "Unknown"


def tag_slugs(database_session, resource_id) -> list[str]:
    return list(
        database_session.scalars(
            select(Tag.slug)
            .join(ResourceTag, ResourceTag.tag_id == Tag.id)
            .where(ResourceTag.resource_id == resource_id)
            .order_by(Tag.slug)
        ).all()
    )


def serialize_resource(
    database_session,
    resource: Resource,
    warnings: list[str] | None = None,
    viewer_id=None,
) -> dict:
    data = {
        "id": str(resource.id),
        "owner_id": str(resource.owner_id),
        "owner_display_name": owner_display_name(database_session, resource.owner_id),
        "category": category_brief(database_session, resource.category_id),
        "title": resource.title,
        "description": resource.description,
        "grade": resource.grade,
        "academic_level": resource.academic_level,
        "language": resource.language,
        "board": resource.board,
        "locality": resource.locality,
        "kind": resource.kind,
        "file_type": resource.file_type,
        "original_filename": resource.original_filename,
        "size_bytes": resource.size_bytes,
        "status": resource.status,
        "review_note": resource.review_note,
        "view_count": resource.view_count,
        "download_count": resource.download_count,
        "average_rating": float(resource.average_rating or 0),
        "comment_count": resource.comment_count,
        "created_at": resource.created_at,
        "published_at": resource.published_at,
        "link_url": resource.external_url if resource.kind == "link" else None,
        "preview_available": (
            resource.kind == "file" and resource.file_type in PREVIEW_TYPES
        ),
        "warnings": warnings or [],
        "tags": tag_slugs(database_session, resource.id),
    }
    if resource.status == "published" and resource.deleted_at is None:
        data["share_url"] = f"/resources/{resource.id}"
    if viewer_id is not None:
        study = database_session.get(StudyStatus, (viewer_id, resource.id))
        rating = database_session.scalars(
            select(Rating.rating).where(
                Rating.user_id == viewer_id, Rating.resource_id == resource.id
            )
        ).first()
        data["saved"] = (
            database_session.get(SavedItem, (viewer_id, resource.id)) is not None
        )
        data["study_status"] = study.status if study else "not_studied"
        data["my_rating"] = rating
    return data
