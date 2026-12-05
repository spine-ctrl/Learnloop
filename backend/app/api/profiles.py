from __future__ import annotations

from uuid import UUID

from flask import request
from flask_smorest import Blueprint

from app.core.errors import ApiError
from app.core.pagination import pagination_meta, parse_paging
from app.schemas.profiles import PublicProfileResponseSchema, TopContributorListSchema
from app.schemas.resources import ResourceListSchema
from app.services import profiles

bp = Blueprint(
    "profiles",
    __name__,
    url_prefix="/api/v1",
    description="Public contributor profiles and resource lists.",
)
profiles_bp = bp


def limited() -> int:
    try:
        value = int(request.args.get("limit", 5))
    except TypeError, ValueError:
        raise invalid_limit() from None
    if not 1 <= value <= 20:
        raise invalid_limit()
    return value


def invalid_limit() -> ApiError:
    return ApiError(
        422,
        "VALIDATION_FAILED",
        "Validation failed",
        "Check the query parameters.",
        errors=[{"field": "limit", "message": "Use a whole number from 1 to 20."}],
    )


@bp.get("/users/<uuid:user_id>")
@bp.response(200, PublicProfileResponseSchema)
def public_profile(user_id: UUID) -> dict:
    return {"data": profiles.public_profile(user_id)}


@bp.get("/users/<uuid:user_id>/resources")
@bp.response(200, ResourceListSchema)
def user_resources(user_id: UUID) -> dict:
    page, page_size = parse_paging(request.args)
    data, meta = profiles.resources(user_id, page, page_size)
    return {"data": data, "meta": meta}


@bp.get("/contributors/top")
@bp.response(200, TopContributorListSchema)
def top_contributors() -> dict:
    limit = limited()
    data = profiles.top(limit)
    return {"data": data, "meta": pagination_meta(1, limit, len(data))}
