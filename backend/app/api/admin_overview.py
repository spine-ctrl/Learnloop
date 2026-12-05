from __future__ import annotations

from flask_smorest import Blueprint

from app.api.admin_common import staff
from app.schemas.admin_overview import AdminOverviewResponseSchema
from app.services import admin_overview

bp = Blueprint(
    "admin_overview",
    __name__,
    url_prefix="/api/v1",
    description="Platform analytics for moderators and administrators.",
)


@bp.get("/admin/overview")
@bp.response(200, AdminOverviewResponseSchema)
def overview() -> dict:
    staff()
    return {"data": admin_overview.overview()}
