from __future__ import annotations

from uuid import UUID

from flask import g, request
from flask_smorest import Blueprint

from app.api.admin_common import staff
from app.core.errors import ApiError
from app.core.pagination import parse_paging
from app.core.rate_limit import enforce_rate_limit
from app.schemas.feedback import (
    FeedbackCreatedResponseSchema,
    FeedbackInputSchema,
    FeedbackListSchema,
    FeedbackResponseSchema,
    FeedbackStatusInputSchema,
)
from app.services import feedback

bp = Blueprint(
    "feedback",
    __name__,
    url_prefix="/api/v1",
    description="Public feedback submission and the moderator feedback inbox.",
)

DAILY_LIMIT = 10
DAY_SECONDS = 24 * 60 * 60


def filter_value(name: str, allowed: tuple[str, ...]) -> str | None:
    raw = request.args.get(name)
    if raw is None or raw == "":
        return None
    if raw not in allowed:
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Check the feedback filters.",
            errors=[{"field": name, "message": "Unknown value."}],
        )
    return raw


@bp.post("/feedback")
@bp.arguments(FeedbackInputSchema)
@bp.response(201, FeedbackCreatedResponseSchema)
def submit_feedback(payload: dict) -> dict:
    context = g.get("auth")
    key = str(context.user.id) if context else (request.remote_addr or "anonymous")
    enforce_rate_limit(f"feedback:{key}", DAILY_LIMIT, DAY_SECONDS)
    user_id = context.user.id if context else None
    return {"data": feedback.submit(user_id, payload)}


@bp.get("/admin/feedback")
@bp.response(200, FeedbackListSchema)
def inbox() -> dict:
    staff()
    page, page_size = parse_paging(request.args)
    data, meta = feedback.list_messages(
        filter_value("type", feedback.TYPES),
        filter_value("status", feedback.STATUSES),
        page,
        page_size,
    )
    return {"data": data, "meta": meta}


@bp.patch("/admin/feedback/<uuid:message_id>")
@bp.arguments(FeedbackStatusInputSchema)
@bp.response(200, FeedbackResponseSchema)
def update_feedback(payload: dict, message_id: UUID) -> dict:
    staff()
    return {"data": feedback.set_status(message_id, payload["status"])}
