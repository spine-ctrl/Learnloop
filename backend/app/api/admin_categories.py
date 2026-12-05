from __future__ import annotations

from uuid import UUID

from flask_smorest import Blueprint

from app.api.admin_common import admin
from app.core.pagination import pagination_meta
from app.schemas.admin_categories import (
    CategoryCreateSchema,
    CategoryOrderSchema,
    CategoryUpdateSchema,
)
from app.schemas.auth import MessageResponseSchema
from app.schemas.discovery import (
    DiscoveryCategoryListSchema,
    DiscoveryCategoryResponseSchema,
)
from app.services import admin_categories

bp = Blueprint(
    "admin_categories",
    __name__,
    url_prefix="/api/v1",
    description="Admin-only category management.",
)
admin_categories_bp = bp


@bp.get("/admin/categories")
@bp.response(200, DiscoveryCategoryListSchema)
def list_categories() -> dict:
    admin()
    data = admin_categories.list_all()
    meta = pagination_meta(1, max(len(data), 1), len(data))
    return {"data": data, "meta": meta}


@bp.post("/admin/categories")
@bp.arguments(CategoryCreateSchema)
@bp.response(201, DiscoveryCategoryResponseSchema)
def create_category(payload: dict) -> dict:
    context = admin()
    return {"data": admin_categories.create(context.user.id, payload)}


@bp.put("/admin/categories/order")
@bp.arguments(CategoryOrderSchema)
@bp.response(200, DiscoveryCategoryListSchema)
def reorder_categories(payload: dict) -> dict:
    context = admin()
    data = admin_categories.reorder(context.user.id, payload["ids"])
    meta = pagination_meta(1, max(len(data), 1), len(data))
    return {"data": data, "meta": meta}


@bp.patch("/admin/categories/<uuid:category_id>")
@bp.arguments(CategoryUpdateSchema)
@bp.response(200, DiscoveryCategoryResponseSchema)
def update_category(payload: dict, category_id: UUID) -> dict:
    context = admin()
    return {"data": admin_categories.update(context.user.id, category_id, payload)}


@bp.delete("/admin/categories/<uuid:category_id>")
@bp.response(200, MessageResponseSchema)
def delete_category(category_id: UUID) -> dict:
    context = admin()
    admin_categories.delete(context.user.id, category_id)
    return {"data": {"message": "Category deleted."}}
