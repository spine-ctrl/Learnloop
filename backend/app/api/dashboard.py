from __future__ import annotations

from flask import request
from flask_smorest import Blueprint

from app.core.auth import require_user
from app.core.errors import ApiError
from app.core.pagination import parse_paging
from app.schemas.dashboard import (
    DashboardResponseSchema,
    UpdateCountResponseSchema,
    UpdateListSchema,
)
from app.services import dashboard, updates

bp = Blueprint(
    "dashboard",
    __name__,
    url_prefix="/api/v1",
    description="Personal dashboard and uploader updates.",
)


def update_type() -> str | None:
    value = request.args.get("type")
    if value in (None, ""):
        return None
    if value not in updates.UPDATE_TYPES:
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Check the updates filter.",
            errors=[{"field": "type", "message": "Unknown update type."}],
        )
    return value


@bp.get("/me/dashboard")
@bp.response(200, DashboardResponseSchema)
def personal_dashboard() -> dict:
    context = require_user()
    return {"data": dashboard.dashboard(context.user.id)}


@bp.get("/me/updates")
@bp.response(200, UpdateListSchema)
def my_updates() -> dict:
    context = require_user()
    page, page_size = parse_paging(request.args)
    data, meta = updates.list_updates(
        context.user.id, page, page_size, update_type()
    )
    return {"data": data, "meta": meta}


@bp.get("/me/updates/count")
@bp.response(200, UpdateCountResponseSchema)
def update_count() -> dict:
    context = require_user()
    return {"data": {"count": updates.unseen_count(context.user.id)}}


@bp.post("/me/updates/seen")
@bp.response(200, UpdateCountResponseSchema)
def mark_updates_seen() -> dict:
    context = require_user()
    updates.mark_seen(context.user.id)
    return {"data": {"count": 0}}
