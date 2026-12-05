from __future__ import annotations

from sqlalchemy import select

from app.core.errors import ApiError
from app.db import session_scope
from app.models import Collection
from app.services.collection_items import serialize_items
from app.services.serializers import owner_display_name


def public_collection(token: str) -> dict:
    with session_scope() as database_session:
        collection = database_session.scalars(
            select(Collection).where(
                Collection.share_token == token, Collection.visibility == "public"
            )
        ).one_or_none()
        if collection is None:
            raise ApiError(
                404, "NOT_FOUND", "Collection not found", "No shared collection."
            )
        items = serialize_items(database_session, collection, public=True)
        return {
            "id": str(collection.id),
            "name": collection.name,
            "description": collection.description,
            "owner_display_name": owner_display_name(
                database_session, collection.user_id
            ),
            "progress": {"total": len(items)},
            "items": items,
        }
