from __future__ import annotations

from sqlalchemy import select

from app.models import Collection, CollectionItem, Resource, StudyStatus
from app.services.library import category_tint


def serialize_items(
    database_session, collection: Collection, public: bool
) -> list[dict]:
    rows = database_session.execute(
        select(CollectionItem, Resource)
        .join(Resource, Resource.id == CollectionItem.resource_id)
        .where(CollectionItem.collection_id == collection.id)
        .order_by(CollectionItem.position, CollectionItem.resource_id)
    ).all()
    data: list[dict] = []
    for item, resource in rows:
        row = {
            "resource_id": str(resource.id),
            "title": resource.title,
            "kind": resource.kind,
            "file_type": resource.file_type,
            "tint": category_tint(database_session, resource.category_id),
            "availability": (
                "available"
                if resource.deleted_at is None and resource.status == "published"
                else "unavailable"
            ),
        }
        if not public:
            status = database_session.get(
                StudyStatus, (collection.user_id, resource.id)
            )
            row["position"] = item.position
            row["added_at"] = item.added_at
            row["study_status"] = status.status if status else "not_studied"
        data.append(row)
    return data
