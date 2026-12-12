from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID, uuid4

from flask import current_app
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import Category, Resource, ResourceTag, Tag
from app.services.serializers import serialize_resource, tag_slugs
from app.services.uploads import normalize_metadata, validate_link

METADATA_FIELDS = (
    "title",
    "description",
    "grade",
    "language",
    "board",
    "locality",
    "category_id",
)
REVIEWABLE_STATUSES = {"published", "needs_changes", "rejected", "hidden"}
MY_UPLOAD_STATUSES = frozenset(
    {"pending", "published", "needs_changes", "rejected", "hidden", "draft"}
)


def storage():
    return current_app.extensions["storage"]


def approved_upload_count(database_session, owner_id: UUID) -> int:
    return int(
        database_session.scalar(
            select(func.count())
            .select_from(Resource)
            .where(
                Resource.owner_id == owner_id,
                Resource.status.in_(("published", "hidden")),
                Resource.deleted_at.is_(None),
            )
        )
        or 0
    )


def require_active_category(database_session, category_id: UUID) -> Category:
    category = database_session.get(Category, category_id)
    if category is None or not category.active:
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Choose an active category.",
            errors=[{"field": "category_id", "message": "Category is not active."}],
        )
    return category


def duplicate_warnings(
    database_session, title: str, checksum: str | None, exclude_id: UUID | None = None
) -> list[str]:
    warnings: list[str] = []
    exclude = (
        [Resource.id != exclude_id]
        if exclude_id is not None
        else [Resource.id.is_not(None)]
    )
    if checksum:
        duplicate = database_session.scalars(
            select(Resource.id)
            .where(Resource.checksum_sha256 == checksum, *exclude)
            .limit(1)
        ).first()
        if duplicate is not None:
            warnings.append("This exact file has already been uploaded.")
    similar = database_session.scalars(
        select(Resource.id)
        .where(func.similarity(Resource.title, title) > 0.6, *exclude)
        .limit(1)
    ).first()
    if similar is not None:
        warnings.append("A resource with a very similar title already exists.")
    return warnings


def link_tags(database_session, resource_id: UUID, slugs: list[str]) -> None:
    database_session.execute(
        delete(ResourceTag).where(ResourceTag.resource_id == resource_id)
    )
    for slug in slugs:
        database_session.execute(
            pg_insert(Tag)
            .values(name=slug.replace("-", " ").title(), slug=slug)
            .on_conflict_do_nothing(index_elements=["slug"])
        )
        tag = database_session.scalars(select(Tag).where(Tag.slug == slug)).one()
        database_session.add(ResourceTag(resource_id=resource_id, tag_id=tag.id))


def store_file(payload: dict) -> str:
    key = f"{uuid4().hex}.{payload['file_type']}"
    storage().save(key, payload["content"])
    return key


def create_resource(owner_id: UUID, payload: dict) -> dict:
    new_key: str | None = None
    with session_scope() as database_session:
        require_active_category(database_session, payload["category_id"])
        trusted = approved_upload_count(database_session, owner_id) >= 3
        status = "published" if trusted else "pending"
        now = datetime.now(timezone.utc)
        resource = Resource(
            owner_id=owner_id,
            category_id=payload["category_id"],
            title=payload["title"],
            description=payload["description"],
            grade=payload["grade"],
            language=payload["language"],
            board=payload["board"],
            locality=payload["locality"],
            kind=payload["kind"],
            file_type=payload["file_type"],
            status=status,
            published_at=now if status == "published" else None,
            external_url=payload["external_url"],
            original_filename=payload["original_filename"],
            mime_type=payload["mime_type"],
            size_bytes=payload["size_bytes"],
            checksum_sha256=payload["checksum_sha256"],
        )
        if payload["kind"] == "file":
            new_key = store_file(payload)
            resource.storage_key = new_key
        database_session.add(resource)
        database_session.flush()
        link_tags(database_session, resource.id, payload["tags"])
        database_session.flush()
        warnings = duplicate_warnings(
            database_session, resource.title, resource.checksum_sha256, resource.id
        )
        data = serialize_resource(database_session, resource, warnings)
        try:
            database_session.commit()
        except Exception:
            if new_key:
                storage().delete(new_key)
            raise
    return data


def get_resource(resource_id: UUID, viewer_id: UUID | None, viewer_role: str) -> dict:
    with session_scope() as database_session:
        resource = database_session.get(Resource, resource_id)
        if resource is None or resource.deleted_at is not None:
            raise ApiError(404, "NOT_FOUND", "Resource not found", "No such resource.")
        if resource.status != "published":
            is_owner = viewer_id is not None and resource.owner_id == viewer_id
            is_staff = viewer_role in {"moderator", "admin"}
            if not is_owner and not is_staff:
                raise ApiError(
                    404, "NOT_FOUND", "Resource not found", "No such resource."
                )
        return serialize_resource(database_session, resource, viewer_id=viewer_id)


def list_my_uploads(
    owner_id: UUID, page: int, page_size: int, status: str | None = None
) -> tuple[list[dict], dict]:
    with session_scope() as database_session:
        conditions = [Resource.owner_id == owner_id, Resource.deleted_at.is_(None)]
        if status is not None:
            conditions.append(Resource.status == status)
        total = int(
            database_session.scalar(
                select(func.count()).select_from(Resource).where(*conditions)
            )
            or 0
        )
        resources = database_session.scalars(
            select(Resource)
            .where(*conditions)
            .order_by(Resource.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        data = [serialize_resource(database_session, item) for item in resources]
    return data, pagination_meta(page, page_size, total)


def update_resource(owner_id: UUID, resource_id: UUID, changes: dict) -> dict:
    new_key: str | None = None
    with session_scope() as database_session:
        resource = database_session.get(Resource, resource_id)
        if resource is None or resource.deleted_at is not None:
            raise ApiError(404, "NOT_FOUND", "Resource not found", "No such resource.")
        if resource.owner_id != owner_id:
            raise ApiError(
                403, "FORBIDDEN", "Not your resource", "Only the owner can edit it."
            )
        raw = {field: getattr(resource, field) for field in METADATA_FIELDS}
        raw["tags"] = tag_slugs(database_session, resource.id)
        for field in (*METADATA_FIELDS, "tags"):
            if field in changes:
                raw[field] = changes[field]
        metadata = normalize_metadata(raw)
        for field in METADATA_FIELDS:
            setattr(resource, field, metadata[field])
        if "tags" in changes:
            link_tags(database_session, resource.id, metadata["tags"])
            database_session.flush()

        old_key = resource.storage_key
        replacement = changes.get("replacement")
        if replacement is not None:
            new_key = store_file(replacement)
            resource.kind = "file"
            resource.storage_key = new_key
            resource.file_type = replacement["file_type"]
            resource.original_filename = replacement["original_filename"]
            resource.mime_type = replacement["mime_type"]
            resource.size_bytes = replacement["size_bytes"]
            resource.checksum_sha256 = replacement["checksum_sha256"]
            resource.external_url = None
            if resource.status in REVIEWABLE_STATUSES:
                resource.status = "pending"
                resource.published_at = None
                resource.review_note = None
        elif "external_url" in changes:
            if resource.kind != "link":
                raise ApiError(
                    422,
                    "VALIDATION_FAILED",
                    "Validation failed",
                    "This resource is not a video link.",
                )
            resource.external_url = validate_link(str(changes["external_url"]))
        warnings = duplicate_warnings(
            database_session, resource.title, resource.checksum_sha256, resource.id
        )
        data = serialize_resource(database_session, resource, warnings)
        try:
            database_session.commit()
        except Exception:
            if new_key:
                storage().delete(new_key)
            raise
    if old_key and new_key and old_key != new_key:
        storage().delete(old_key)
    return data


def delete_resource(owner_id: UUID, resource_id: UUID) -> None:
    with session_scope() as database_session:
        resource = database_session.get(Resource, resource_id)
        if resource is None or resource.deleted_at is not None:
            raise ApiError(404, "NOT_FOUND", "Resource not found", "No such resource.")
        if resource.owner_id != owner_id:
            raise ApiError(
                403, "FORBIDDEN", "Not your resource", "Only the owner can delete it."
            )
        key = resource.storage_key
        resource.deleted_at = datetime.now(timezone.utc)
        database_session.commit()
    if key:
        storage().delete(key)
