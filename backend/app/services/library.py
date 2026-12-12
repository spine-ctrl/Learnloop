from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import and_, delete, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import (
    Category,
    Collection,
    CollectionItem,
    Resource,
    SavedItem,
    StudyStatus,
)


def public_resource(database_session, resource_id: UUID) -> Resource:
    resource = database_session.get(Resource, resource_id)
    if (
        resource is None
        or resource.deleted_at is not None
        or resource.status != "published"
    ):
        raise ApiError(404, "NOT_FOUND", "Resource not found", "No such resource.")
    return resource


def category_tint(database_session, category_id: UUID) -> str:
    category = database_session.get(Category, category_id)
    return category.tint if category is not None else "sky"


def availability(resource: Resource) -> str:
    if resource.deleted_at is None and resource.status == "published":
        return "available"
    return "unavailable"


def save_resource(user_id: UUID, resource_id: UUID) -> None:
    with session_scope() as database_session:
        public_resource(database_session, resource_id)
        database_session.execute(
            pg_insert(SavedItem)
            .values(user_id=user_id, resource_id=resource_id)
            .on_conflict_do_nothing(index_elements=["user_id", "resource_id"])
        )
        database_session.commit()


def unsave_resource(user_id: UUID, resource_id: UUID) -> None:
    with session_scope() as database_session:
        database_session.execute(
            delete(SavedItem).where(
                SavedItem.user_id == user_id, SavedItem.resource_id == resource_id
            )
        )
        database_session.execute(
            delete(StudyStatus).where(
                StudyStatus.user_id == user_id, StudyStatus.resource_id == resource_id
            )
        )
        owned = select(Collection.id).where(Collection.user_id == user_id)
        database_session.execute(
            delete(CollectionItem).where(
                CollectionItem.collection_id.in_(owned),
                CollectionItem.resource_id == resource_id,
            )
        )
        database_session.commit()


def set_study_status(user_id: UUID, resource_id: UUID, status: str) -> dict:
    now = datetime.now(timezone.utc)
    values = {
        "status": status,
        "studied_at": now if status == "studied" else None,
        "updated_at": now,
    }
    with session_scope() as database_session:
        saved = database_session.get(SavedItem, (user_id, resource_id))
        if saved is None:
            raise ApiError(
                404, "NOT_FOUND", "Saved item not found", "Save the resource first."
            )
        database_session.execute(
            pg_insert(StudyStatus)
            .values(user_id=user_id, resource_id=resource_id, **values)
            .on_conflict_do_update(
                index_elements=["user_id", "resource_id"], set_=values
            )
        )
        database_session.commit()
    return {"status": status, "studied_at": values["studied_at"]}


def list_saved(
    user_id: UUID, page: int, page_size: int, study_status: str | None = None
) -> tuple[list[dict], dict]:
    with session_scope() as database_session:
        join_condition = and_(
            StudyStatus.user_id == SavedItem.user_id,
            StudyStatus.resource_id == SavedItem.resource_id,
        )
        filters = [SavedItem.user_id == user_id]
        if study_status == "studied":
            filters.append(StudyStatus.status == "studied")
        elif study_status == "not_studied":
            filters.append(
                func.coalesce(StudyStatus.status, "not_studied") != "studied"
            )
        total = int(
            database_session.scalar(
                select(func.count())
                .select_from(SavedItem)
                .outerjoin(StudyStatus, join_condition)
                .where(*filters)
            )
            or 0
        )
        rows = database_session.execute(
            select(
                SavedItem.saved_at,
                Resource,
                Category.tint,
                func.coalesce(StudyStatus.status, "not_studied"),
            )
            .join(Resource, Resource.id == SavedItem.resource_id)
            .outerjoin(Category, Category.id == Resource.category_id)
            .outerjoin(StudyStatus, join_condition)
            .where(*filters)
            .order_by(SavedItem.saved_at.desc(), Resource.id)
            .limit(page_size)
            .offset((page - 1) * page_size)
        ).all()
        data = [
            {
                "id": str(resource.id),
                "title": resource.title,
                "kind": resource.kind,
                "file_type": resource.file_type,
                "tint": tint or "sky",
                "saved_at": saved_at,
                "study_status": status,
                "availability": availability(resource),
            }
            for saved_at, resource, tint, status in rows
        ]
    return data, pagination_meta(page, page_size, total)


def stats(user_id: UUID) -> dict:
    with session_scope() as database_session:
        saved = int(
            database_session.scalar(
                select(func.count())
                .select_from(SavedItem)
                .where(SavedItem.user_id == user_id)
            )
            or 0
        )
        studied = int(
            database_session.scalar(
                select(func.count())
                .select_from(StudyStatus)
                .where(
                    StudyStatus.user_id == user_id,
                    StudyStatus.status == "studied",
                )
            )
            or 0
        )
    return {"saved": saved, "studied": studied, "to_study": saved - studied}
