from __future__ import annotations

import re
import unicodedata
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.core.errors import ApiError
from app.db import session_scope
from app.models import Category, Resource, UserSubject
from app.services import admin_audit, taxonomy

EDITABLE = ("name", "description", "icon", "tint", "sort_order", "active")


def invalid(field: str, message: str) -> ApiError:
    return ApiError(
        422,
        "VALIDATION_FAILED",
        "Validation failed",
        "Check the category fields.",
        errors=[{"field": field, "message": message}],
    )


def conflict(detail: str) -> ApiError:
    return ApiError(409, "CONFLICT", "Category conflict", detail)


def not_found() -> ApiError:
    return ApiError(404, "NOT_FOUND", "Category not found", "No such category.")


def slugify(name: str) -> str:
    ascii_name = (
        unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    )
    return re.sub(r"[^a-z0-9]+", "-", ascii_name.lower()).strip("-")


def published_count(database_session, category_id: UUID) -> int:
    total = database_session.scalar(
        select(func.count())
        .select_from(Resource)
        .where(
            Resource.category_id == category_id,
            Resource.status == "published",
            Resource.deleted_at.is_(None),
        )
    )
    return int(total or 0)


def serialize(database_session, category: Category) -> dict:
    return taxonomy.category_dict(
        (category, published_count(database_session, category.id))
    )


def list_all() -> list[dict]:
    return taxonomy.list_categories(None)


def create(actor_id: UUID, payload: dict) -> dict:
    name = payload["name"].strip()
    slug = slugify(name)
    if not slug:
        raise invalid("name", "Name must contain letters or numbers.")
    with session_scope() as database_session:
        existing = database_session.scalar(
            select(Category.id).where(Category.slug == slug)
        )
        if existing is not None:
            raise conflict("A category with this slug already exists.")
        category = Category(
            name=name,
            slug=slug,
            description=payload.get("description"),
            icon=payload.get("icon"),
            tint=payload["tint"],
            sort_order=payload.get("sort_order", 0),
            active=payload.get("active", True),
        )
        database_session.add(category)
        try:
            database_session.flush()
        except IntegrityError:
            database_session.rollback()
            raise conflict("A category with this slug already exists.") from None
        admin_audit.record(
            actor_id,
            "category",
            f"created: {name} ({slug})",
            database_session=database_session,
        )
        database_session.commit()
        return serialize(database_session, category)


def update(actor_id: UUID, category_id: UUID, payload: dict) -> dict:
    changes = {key: value for key, value in payload.items() if key in EDITABLE}
    if not changes:
        raise invalid("body", "Provide at least one category field.")
    with session_scope() as database_session:
        category = database_session.get(Category, category_id)
        if category is None:
            raise not_found()
        for key, value in changes.items():
            setattr(category, key, value.strip() if isinstance(value, str) else value)
        notes = "updated " + ", ".join(
            f"{key}={value}" for key, value in changes.items()
        )
        admin_audit.record(
            actor_id, "category", notes, database_session=database_session
        )
        database_session.commit()
        return serialize(database_session, category)


def reorder(actor_id: UUID, ids: list[UUID]) -> list[dict]:
    if len(set(ids)) != len(ids):
        raise invalid("ids", "Each category must appear exactly once.")
    with session_scope() as database_session:
        existing = set(database_session.scalars(select(Category.id)).all())
        if set(ids) != existing:
            raise invalid("ids", "ids must contain every existing category once.")
        for position, category_id in enumerate(ids):
            category = database_session.get(Category, category_id)
            category.sort_order = position
        admin_audit.record(
            actor_id,
            "category",
            "reordered categories",
            database_session=database_session,
        )
        database_session.commit()
        rows = database_session.execute(taxonomy.category_query()).all()
        return [taxonomy.category_dict(row) for row in rows]


def delete(actor_id: UUID, category_id: UUID) -> None:
    with session_scope() as database_session:
        category = database_session.get(Category, category_id)
        if category is None:
            raise not_found()
        used = int(
            database_session.scalar(
                select(func.count())
                .select_from(Resource)
                .where(Resource.category_id == category_id)
            )
            or 0
        )
        subjects = int(
            database_session.scalar(
                select(func.count())
                .select_from(UserSubject)
                .where(UserSubject.category_id == category_id)
            )
            or 0
        )
        if used or subjects:
            raise conflict("Category is still used by resources or subjects.")
        name = category.name
        database_session.delete(category)
        admin_audit.record(
            actor_id, "category", f"deleted: {name}", database_session=database_session
        )
        database_session.commit()
