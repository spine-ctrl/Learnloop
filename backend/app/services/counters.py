from __future__ import annotations

from uuid import UUID

from flask import current_app
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.errors import ApiError
from app.core.limits import PREVIEW_TYPES
from app.db import session_scope
from app.models import Download, Resource, View
from app.storage import expiry_from_now

SIGNED_SECONDS = 300


def storage():
    return current_app.extensions["storage"]


def public_resource(database_session, resource_id: UUID) -> Resource:
    resource = database_session.get(Resource, resource_id)
    if (
        resource is None
        or resource.deleted_at is not None
        or resource.status != "published"
    ):
        raise ApiError(404, "NOT_FOUND", "Resource not found", "No such resource.")
    return resource


def record_view(
    resource_id: UUID, visitor_key: str | None, user_id: UUID | None
) -> dict:
    if not visitor_key:
        raise ApiError(
            400,
            "BAD_REQUEST",
            "Visitor key missing",
            "Reload the page and try again.",
        )
    with session_scope() as database_session:
        resource = public_resource(database_session, resource_id)
        database_session.add(
            View(resource_id=resource_id, user_id=user_id, visitor_key=visitor_key)
        )
        resource.view_count += 1
        try:
            database_session.commit()
        except IntegrityError:
            database_session.rollback()
            count = database_session.scalar(
                select(Resource.view_count).where(Resource.id == resource_id)
            )
            return {"counted": False, "view_count": int(count or 0)}
        return {"counted": True, "view_count": resource.view_count}


def signed_file_url(resource_id: UUID, mode: str, user_id: UUID | None) -> dict:
    with session_scope() as database_session:
        resource = public_resource(database_session, resource_id)
        if resource.kind == "link":
            raise ApiError(
                409,
                "LINK_RESOURCE",
                "Video link resource",
                "Open the external video link instead.",
            )
        if mode == "preview" and resource.file_type not in PREVIEW_TYPES:
            raise ApiError(
                409,
                "PREVIEW_UNAVAILABLE",
                "Preview unavailable",
                "This file type is download-only.",
            )
        if not resource.storage_key or not storage().exists(resource.storage_key):
            raise ApiError(404, "NOT_FOUND", "File missing", "The file is unavailable.")
        expires_at = expiry_from_now(SIGNED_SECONDS)
        url = storage().signed_url(resource.storage_key, expires_at, mode)
        if mode == "download":
            database_session.add(Download(resource_id=resource_id, user_id=user_id))
            resource.download_count += 1
            database_session.commit()
        return {
            "url": url,
            "filename": resource.original_filename or "resource",
            "expires_at": expires_at,
        }


def record_download(resource_id: UUID, user_id: UUID | None) -> dict:
    return signed_file_url(resource_id, "download", user_id)
