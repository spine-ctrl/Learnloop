from __future__ import annotations

import secrets
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import Collection, CollectionItem, SavedItem, StudyStatus
from app.services.collection_items import serialize_items
from app.services.library import public_resource

MAX_COLLECTIONS = 20


def share_path(token: str) -> str:
    return f"/api/v1/collections/share/{token}"


def owned_collection(
    database_session, user_id: UUID, collection_id: UUID
) -> Collection:
    collection = database_session.get(Collection, collection_id)
    if collection is None or collection.user_id != user_id:
        raise ApiError(404, "NOT_FOUND", "Collection not found", "No such collection.")
    return collection


def counts(database_session, collection: Collection) -> tuple[int, int]:
    total = int(
        database_session.scalar(
            select(func.count())
            .select_from(CollectionItem)
            .where(CollectionItem.collection_id == collection.id)
        )
        or 0
    )
    studied = int(
        database_session.scalar(
            select(func.count())
            .select_from(CollectionItem)
            .join(
                StudyStatus,
                (StudyStatus.user_id == collection.user_id)
                & (StudyStatus.resource_id == CollectionItem.resource_id)
                & (StudyStatus.status == "studied"),
            )
            .where(CollectionItem.collection_id == collection.id)
        )
        or 0
    )
    return total, studied


def summary(database_session, collection: Collection) -> dict:
    total, studied = counts(database_session, collection)
    return {
        "id": str(collection.id),
        "name": collection.name,
        "description": collection.description,
        "visibility": collection.visibility,
        "created_at": collection.created_at,
        "updated_at": collection.updated_at,
        "item_count": total,
        "studied_count": studied,
    }


def list_collections(
    user_id: UUID, page: int, page_size: int
) -> tuple[list[dict], dict]:
    with session_scope() as database_session:
        total = int(
            database_session.scalar(
                select(func.count())
                .select_from(Collection)
                .where(Collection.user_id == user_id)
            )
            or 0
        )
        collections = database_session.scalars(
            select(Collection)
            .where(Collection.user_id == user_id)
            .order_by(Collection.created_at.desc(), Collection.id)
            .limit(page_size)
            .offset((page - 1) * page_size)
        ).all()
        data = [summary(database_session, item) for item in collections]
    return data, pagination_meta(page, page_size, total)


def check_name(database_session, user_id: UUID, name: str, exclude_id=None) -> None:
    duplicate = database_session.scalars(
        select(Collection.id).where(
            Collection.user_id == user_id,
            func.lower(Collection.name) == name.strip().lower(),
            Collection.id != exclude_id if exclude_id is not None else True,
        )
    ).first()
    if duplicate is not None:
        raise ApiError(
            409,
            "CONFLICT",
            "Collection name exists",
            "Choose a different collection name.",
        )


def create_collection(user_id: UUID, payload: dict) -> dict:
    name = payload["name"].strip()
    with session_scope() as database_session:
        check_name(database_session, user_id, name)
        owned = int(
            database_session.scalar(
                select(func.count())
                .select_from(Collection)
                .where(Collection.user_id == user_id)
            )
            or 0
        )
        if owned >= MAX_COLLECTIONS:
            raise ApiError(
                409,
                "CONFLICT",
                "Collection limit reached",
                "You can keep up to 20 collections.",
            )
        visibility = payload.get("visibility", "private")
        collection = Collection(
            user_id=user_id,
            name=name,
            description=payload.get("description"),
            visibility=visibility,
            share_token=secrets.token_urlsafe(32) if visibility == "public" else None,
        )
        database_session.add(collection)
        database_session.commit()
        return summary(database_session, collection)


def update_collection(user_id: UUID, collection_id: UUID, payload: dict) -> dict:
    with session_scope() as database_session:
        collection = owned_collection(database_session, user_id, collection_id)
        if "name" in payload:
            name = payload["name"].strip()
            check_name(database_session, user_id, name, collection.id)
            collection.name = name
        if "description" in payload:
            collection.description = payload["description"]
        if "visibility" in payload:
            collection.visibility = payload["visibility"]
            if payload["visibility"] == "private":
                collection.share_token = None
            elif collection.share_token is None:
                collection.share_token = secrets.token_urlsafe(32)
        database_session.commit()
        return summary(database_session, collection)


def delete_collection(user_id: UUID, collection_id: UUID) -> None:
    with session_scope() as database_session:
        collection = owned_collection(database_session, user_id, collection_id)
        database_session.delete(collection)
        database_session.commit()


def detail(user_id: UUID, collection_id: UUID) -> dict:
    with session_scope() as database_session:
        collection = owned_collection(database_session, user_id, collection_id)
        total, studied = counts(database_session, collection)
        return {
            "id": str(collection.id),
            "name": collection.name,
            "description": collection.description,
            "visibility": collection.visibility,
            "share_url": (
                share_path(collection.share_token) if collection.share_token else None
            ),
            "progress": {"total": total, "studied": studied},
            "items": serialize_items(database_session, collection, public=False),
        }


def add_item(user_id: UUID, collection_id: UUID, resource_id: UUID) -> None:
    with session_scope() as database_session:
        owned_collection(database_session, user_id, collection_id)
        public_resource(database_session, resource_id)
        database_session.execute(
            pg_insert(SavedItem)
            .values(user_id=user_id, resource_id=resource_id)
            .on_conflict_do_nothing(index_elements=["user_id", "resource_id"])
        )
        existing = database_session.get(CollectionItem, (collection_id, resource_id))
        if existing is None:
            position = int(
                database_session.scalar(
                    select(
                        func.coalesce(func.max(CollectionItem.position) + 1, 0)
                    ).where(CollectionItem.collection_id == collection_id)
                )
                or 0
            )
            database_session.add(
                CollectionItem(
                    collection_id=collection_id,
                    resource_id=resource_id,
                    position=position,
                )
            )
        database_session.commit()


def remove_item(user_id: UUID, collection_id: UUID, resource_id: UUID) -> None:
    with session_scope() as database_session:
        owned_collection(database_session, user_id, collection_id)
        database_session.execute(
            delete(CollectionItem).where(
                CollectionItem.collection_id == collection_id,
                CollectionItem.resource_id == resource_id,
            )
        )
        database_session.commit()


def reorder(user_id: UUID, collection_id: UUID, resource_ids: list[UUID]) -> None:
    with session_scope() as database_session:
        owned_collection(database_session, user_id, collection_id)
        current = database_session.scalars(
            select(CollectionItem.resource_id).where(
                CollectionItem.collection_id == collection_id
            )
        ).all()
        unique = list(dict.fromkeys(resource_ids))
        if len(unique) != len(resource_ids) or set(unique) != set(current):
            raise ApiError(
                422,
                "VALIDATION_FAILED",
                "Validation failed",
                "Send every item exactly once.",
                errors=[
                    {
                        "field": "resource_ids",
                        "message": "List every item in the collection once.",
                    }
                ],
            )
        for position, resource_id in enumerate(unique):
            item = database_session.get(CollectionItem, (collection_id, resource_id))
            if item is not None:
                item.position = position
        database_session.commit()


def share(user_id: UUID, collection_id: UUID) -> dict:
    with session_scope() as database_session:
        collection = owned_collection(database_session, user_id, collection_id)
        if collection.share_token is None:
            collection.share_token = secrets.token_urlsafe(32)
        collection.visibility = "public"
        database_session.commit()
        return {
            "visibility": "public",
            "share_url": share_path(collection.share_token),
        }


def unshare(user_id: UUID, collection_id: UUID) -> None:
    with session_scope() as database_session:
        collection = owned_collection(database_session, user_id, collection_id)
        collection.visibility = "private"
        collection.share_token = None
        database_session.commit()
