from __future__ import annotations

from uuid import UUID

from flask import request
from flask_smorest import Blueprint

from app.core.auth import require_user
from app.core.pagination import parse_paging
from app.core.rate_limit import enforce_rate_limit
from app.schemas.community import (
    CommentInputSchema,
    CommentListResponseSchema,
    CommentResponseSchema,
    CommunityMessageResponseSchema,
    MyRatingResponseSchema,
    RatingInputSchema,
    RatingSummaryResponseSchema,
    ReportInputSchema,
    ReportResponseSchema,
)
from app.services import community

bp = Blueprint(
    "community",
    __name__,
    url_prefix="/api/v1",
    description="Ratings, comments and reports for published resources.",
)


@bp.get("/resources/<uuid:resource_id>/ratings")
@bp.response(200, RatingSummaryResponseSchema)
def ratings(resource_id: UUID) -> dict:
    page, page_size = parse_paging(request.args)
    data, meta = community.rating_summary(resource_id, page, page_size)
    return {"data": data, "meta": meta}


@bp.put("/resources/<uuid:resource_id>/rating")
@bp.arguments(RatingInputSchema)
@bp.response(200, MyRatingResponseSchema)
def set_rating(payload: dict, resource_id: UUID) -> dict:
    context = require_user(verified=True)
    enforce_rate_limit(f"rating:{context.user.id}", 20, 3600)
    return {"data": community.set_rating(context.user.id, resource_id, payload)}


@bp.delete("/resources/<uuid:resource_id>/rating")
@bp.response(200, CommunityMessageResponseSchema)
def delete_rating(resource_id: UUID) -> dict:
    context = require_user(verified=True)
    community.remove_rating(context.user.id, resource_id)
    return {"data": {"message": "Rating removed."}}


@bp.get("/resources/<uuid:resource_id>/comments")
@bp.response(200, CommentListResponseSchema)
def comments(resource_id: UUID) -> dict:
    page, page_size = parse_paging(request.args)
    data, meta = community.list_comments(resource_id, page, page_size)
    return {"data": data, "meta": meta}


@bp.post("/resources/<uuid:resource_id>/comments")
@bp.arguments(CommentInputSchema)
@bp.response(200, CommentResponseSchema)
def add_comment(payload: dict, resource_id: UUID) -> dict:
    context = require_user(verified=True)
    enforce_rate_limit(f"comment:{context.user.id}", 20, 3600)
    return {"data": community.add_comment(context.user.id, resource_id, payload)}


@bp.patch("/comments/<uuid:comment_id>")
@bp.arguments(CommentInputSchema)
@bp.response(200, CommentResponseSchema)
def edit_comment(payload: dict, comment_id: UUID) -> dict:
    context = require_user(verified=True)
    return {"data": community.edit_comment(context.user.id, comment_id, payload)}


@bp.delete("/comments/<uuid:comment_id>")
@bp.response(200, CommunityMessageResponseSchema)
def delete_comment(comment_id: UUID) -> dict:
    context = require_user(verified=True)
    community.remove_comment(context.user.id, comment_id)
    return {"data": {"message": "Comment removed."}}


@bp.post("/resources/<uuid:resource_id>/reports")
@bp.arguments(ReportInputSchema)
@bp.response(200, ReportResponseSchema)
def report_resource(payload: dict, resource_id: UUID) -> dict:
    context = require_user(verified=True)
    enforce_rate_limit(f"report:{context.user.id}", 10, 86400)
    return {"data": community.create_report(context.user.id, resource_id, payload)}
