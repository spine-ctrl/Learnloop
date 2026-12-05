from __future__ import annotations

from uuid import UUID

from flask import request
from flask_smorest import Blueprint

from app.api.admin_common import admin
from app.core.errors import ApiError
from app.core.pagination import parse_paging
from app.schemas.admin_audit import AuditListSchema
from app.services import admin_audit

bp = Blueprint(
    "admin_audit",
    __name__,
    url_prefix="/api/v1",
    description="Admin-only audit trail of moderation and admin actions.",
)


def optional_uuid(name: str) -> UUID | None:
    raw = (request.args.get(name) or "").strip()
    if not raw:
        return None
    try:
        return UUID(raw)
    except ValueError:
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Check the audit filter.",
            errors=[{"field": name, "message": "Use a UUID."}],
        ) from None


@bp.get("/admin/audit")
@bp.response(200, AuditListSchema)
def audit_trail() -> dict:
    admin()
    page, page_size = parse_paging(request.args)
    data, meta = admin_audit.list_actions(
        request.args.get("action") or None,
        optional_uuid("moderator_id"),
        page,
        page_size,
    )
    return {"data": data, "meta": meta}
