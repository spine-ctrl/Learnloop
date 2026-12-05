from __future__ import annotations

from uuid import UUID

from flask import request
from flask_smorest import Blueprint

from app.core.auth import require_user
from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.schemas.discovery import (
    DiscoveryCategoryListSchema,
    DiscoveryCategoryResponseSchema,
    DiscoveryMetaResponseSchema,
    DiscoveryTagListSchema,
    DiscoveryTagMergeInputSchema,
    DiscoveryTagMergeResponseSchema,
)
from app.schemas.resources import ResourceListSchema
from app.services import discovery, taxonomy

bp = Blueprint(
    "discovery",
    __name__,
    url_prefix="/api/v1",
    description="Upload metadata, categories, tag autocomplete and discovery lists.",
)


def invalid(field: str, message: str) -> ApiError:
    return ApiError(
        422,
        "VALIDATION_FAILED",
        "Validation failed",
        "Check the query parameters.",
        errors=[{"field": field, "message": message}],
    )


def optional_bool(name: str) -> bool | None:
    raw = request.args.get(name)
    if raw is None or raw == "":
        return None
    value = raw.strip().lower()
    if value in {"1", "true", "yes"}:
        return True
    if value in {"0", "false", "no"}:
        return False
    raise invalid(name, "Use true or false.")


def limited() -> int:
    raw = request.args.get("limit", 8)
    try:
        limit = int(raw)
    except TypeError, ValueError:
        raise invalid("limit", "Use a whole number from 1 to 20.") from None
    if not 1 <= limit <= 20:
        raise invalid("limit", "Use a whole number from 1 to 20.")
    return limit


def list_meta(data: list[dict], limit: int) -> dict:
    return pagination_meta(1, limit, len(data))


@bp.get("/meta")
@bp.response(200, DiscoveryMetaResponseSchema)
def meta() -> dict:
    return {"data": taxonomy.meta_data()}


@bp.get("/categories")
@bp.response(200, DiscoveryCategoryListSchema)
def categories() -> dict:
    data = taxonomy.list_categories(optional_bool("active"))
    return {"data": data, "meta": list_meta(data, max(len(data), 1))}


@bp.get("/categories/<slug>")
@bp.response(200, DiscoveryCategoryResponseSchema)
def category(slug: str) -> dict:
    return {"data": taxonomy.get_category(slug)}


@bp.get("/tags")
@bp.response(200, DiscoveryTagListSchema)
def tags() -> dict:
    limit = limited()
    data = taxonomy.autocomplete_tags(request.args.get("q", ""), limit)
    return {"data": data, "meta": list_meta(data, limit)}


@bp.get("/resources/recent")
@bp.response(200, ResourceListSchema)
def recent() -> dict:
    data, meta_data = discovery.recent(limited())
    return {"data": data, "meta": meta_data}


@bp.get("/resources/popular")
@bp.response(200, ResourceListSchema)
def popular() -> dict:
    data, meta_data = discovery.popular(limited())
    return {"data": data, "meta": meta_data}


@bp.get("/resources/<uuid:resource_id>/related")
@bp.response(200, ResourceListSchema)
def related(resource_id: UUID) -> dict:
    data, meta_data = discovery.related(resource_id, limited())
    return {"data": data, "meta": meta_data}


@bp.post("/admin/tags/merge")
@bp.arguments(DiscoveryTagMergeInputSchema)
@bp.response(200, DiscoveryTagMergeResponseSchema)
def merge_tags(payload: dict) -> dict:
    context = require_user(roles=("admin",))
    result = taxonomy.merge_tags(
        context.user.id, payload["source_slug"], payload["target_slug"]
    )
    return {"data": result}
