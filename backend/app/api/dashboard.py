from __future__ import annotations

from flask import request
from flask_smorest import Blueprint

from app.core.auth import require_user
from app.core.pagination import parse_paging
from app.schemas.dashboard import DashboardResponseSchema, UpdateListSchema
from app.services import dashboard, updates

bp = Blueprint(
    "dashboard",
    __name__,
    url_prefix="/api/v1",
    description="Personal dashboard and uploader updates.",
)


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
    data, meta = updates.list_updates(context.user.id, page, page_size)
    return {"data": data, "meta": meta}
