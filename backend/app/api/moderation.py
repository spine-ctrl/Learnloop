from __future__ import annotations

from uuid import UUID

from flask import request
from flask_smorest import Blueprint

from app.core.auth import require_user
from app.core.errors import ApiError
from app.core.pagination import parse_paging
from app.core.rate_limit import enforce_rate_limit
from app.schemas.auth import MessageResponseSchema
from app.schemas.moderation import (
    AdminReportListResponseSchema,
    AdminReportResponseSchema,
    CommentModerationInputSchema,
    NoteInputSchema,
    QueueResponseSchema,
    ReasonInputSchema,
    ReportDecisionInputSchema,
)
from app.services import moderation

bp = Blueprint(
    "moderation",
    __name__,
    url_prefix="/api/v1",
    description="Moderator and admin review actions and report decisions.",
)

QUEUE_STATUSES = ("pending", "needs_changes", "rejected", "hidden")
REPORT_STATUSES = ("open", "reviewing", "resolved", "dismissed")


def staff():
    context = require_user(roles=("moderator", "admin"))
    enforce_rate_limit(f"admin:{context.user.id}", 300, 60)
    return context


def filter_status(name: str, allowed: tuple[str, ...]) -> str | None:
    raw = request.args.get(name)
    if raw is None or raw == "":
        return None
    if raw not in allowed:
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Check the query parameters.",
            errors=[{"field": name, "message": "Unknown status."}],
        )
    return raw


@bp.get("/admin/moderation")
@bp.response(200, QueueResponseSchema)
def queue() -> dict:
    staff()
    page, page_size = parse_paging(request.args)
    status = filter_status("status", QUEUE_STATUSES)
    data, meta = moderation.moderation_queue(status, page, page_size)
    return {"data": data, "meta": meta}


@bp.post("/admin/resources/<uuid:resource_id>/approve")
@bp.response(200, MessageResponseSchema)
def approve(resource_id: UUID) -> dict:
    context = staff()
    moderation.approve(context.user.id, resource_id)
    return {"data": {"message": "Resource approved."}}


@bp.post("/admin/resources/<uuid:resource_id>/reject")
@bp.arguments(NoteInputSchema)
@bp.response(200, MessageResponseSchema)
def reject(payload: dict, resource_id: UUID) -> dict:
    context = staff()
    moderation.reject(context.user.id, resource_id, payload)
    return {"data": {"message": "Resource rejected."}}


@bp.post("/admin/resources/<uuid:resource_id>/request-changes")
@bp.arguments(NoteInputSchema)
@bp.response(200, MessageResponseSchema)
def request_changes(payload: dict, resource_id: UUID) -> dict:
    context = staff()
    moderation.request_changes(context.user.id, resource_id, payload)
    return {"data": {"message": "Changes requested."}}


@bp.post("/admin/resources/<uuid:resource_id>/hide")
@bp.arguments(ReasonInputSchema)
@bp.response(200, MessageResponseSchema)
def hide(payload: dict, resource_id: UUID) -> dict:
    context = staff()
    moderation.hide(context.user.id, resource_id, payload)
    return {"data": {"message": "Resource hidden."}}


@bp.post("/admin/resources/<uuid:resource_id>/remove")
@bp.arguments(ReasonInputSchema)
@bp.response(200, MessageResponseSchema)
def remove(payload: dict, resource_id: UUID) -> dict:
    context = staff()
    moderation.remove(context.user.id, resource_id, payload)
    return {"data": {"message": "Resource removed."}}


@bp.post("/admin/resources/<uuid:resource_id>/restore")
@bp.response(200, MessageResponseSchema)
def restore(resource_id: UUID) -> dict:
    context = require_user(roles=("admin",))
    enforce_rate_limit(f"admin:{context.user.id}", 300, 60)
    moderation.restore(context.user.id, resource_id)
    return {"data": {"message": "Resource restored."}}


@bp.get("/admin/reports")
@bp.response(200, AdminReportListResponseSchema)
def reports() -> dict:
    staff()
    page, page_size = parse_paging(request.args)
    status = filter_status("status", REPORT_STATUSES)
    data, meta = moderation.list_reports(status, page, page_size)
    return {"data": data, "meta": meta}


@bp.patch("/admin/reports/<uuid:report_id>")
@bp.arguments(ReportDecisionInputSchema)
@bp.response(200, AdminReportResponseSchema)
def decide_report(payload: dict, report_id: UUID) -> dict:
    context = staff()
    return {"data": moderation.decide_report(context.user.id, report_id, payload)}


@bp.patch("/admin/comments/<uuid:comment_id>")
@bp.arguments(CommentModerationInputSchema)
@bp.response(200, MessageResponseSchema)
def moderate_comment(payload: dict, comment_id: UUID) -> dict:
    context = staff()
    moderation.moderate_comment(context.user.id, comment_id, payload)
    return {"data": {"message": "Comment moderated."}}
