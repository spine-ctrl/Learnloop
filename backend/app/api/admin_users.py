from __future__ import annotations

from uuid import UUID

from flask import request
from flask_smorest import Blueprint

from app.api.admin_common import admin
from app.core.errors import ApiError
from app.core.pagination import parse_paging
from app.schemas.admin_users import (
    AdminUserListSchema,
    AdminUserResponseSchema,
    AdminUserUpdateSchema,
    RevokedSessionsResponseSchema,
)
from app.services import admin_users

bp = Blueprint(
    "admin_users",
    __name__,
    url_prefix="/api/v1",
    description="Administrator-only user search and account controls.",
)


def choice(name: str, value: str | None, allowed: tuple[str, ...]) -> str | None:
    if value is None or value == "":
        return None
    if value not in allowed:
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Check the query parameters.",
            errors=[{"field": name, "message": f"Unknown {name}."}],
        )
    return value


@bp.get("/admin/users")
@bp.response(200, AdminUserListSchema)
def list_users() -> dict:
    admin()
    page, page_size = parse_paging(request.args)
    role = choice("role", request.args.get("role"), admin_users.ROLES)
    status = choice("status", request.args.get("status"), admin_users.STATUSES)
    q = (request.args.get("q") or "").strip() or None
    data, meta = admin_users.list_users(q, role, status, page, page_size)
    return {"data": data, "meta": meta}


@bp.patch("/admin/users/<uuid:user_id>")
@bp.arguments(AdminUserUpdateSchema)
@bp.response(200, AdminUserResponseSchema)
def update_user(payload: dict, user_id: UUID) -> dict:
    context = admin()
    data = admin_users.update_user(context.user.id, user_id, payload)
    return {"data": data}


@bp.post("/admin/users/<uuid:user_id>/sign-out-everywhere")
@bp.response(200, RevokedSessionsResponseSchema)
def sign_out_everywhere(user_id: UUID) -> dict:
    context = admin()
    data = admin_users.sign_out_everywhere(context.user.id, user_id)
    return {"data": data}
