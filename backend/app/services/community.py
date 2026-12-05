from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import Comment, Profile, Rating, Report, Resource, User

EDIT_WINDOW = timedelta(minutes=15)
VISIBLE = "visible"


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def require_public_resource(database_session, resource_id: UUID) -> Resource:
    resource = database_session.get(Resource, resource_id)
    if (
        resource is None
        or resource.deleted_at is not None
        or resource.status != "published"
    ):
        raise ApiError(404, "NOT_FOUND", "Resource not found", "No such resource.")
    return resource


def display_name(database_session, user_id: UUID) -> str:
    profile = database_session.get(Profile, user_id)
    if profile is not None and profile.display_name:
        return profile.display_name
    user = database_session.get(User, user_id)
    return user.email.split("@", 1)[0] if user is not None else "Unknown"


def average_of(total: int, count: int) -> Decimal:
    if not count:
        return Decimal("0")
    return (Decimal(total) / Decimal(count)).quantize(Decimal("0.01"))


def rating_totals(database_session, resource_id: UUID) -> tuple[int, int]:
    total, count = database_session.execute(
        select(
            func.coalesce(func.sum(Rating.rating), 0),
            func.count(),
        ).where(Rating.resource_id == resource_id, Rating.status == VISIBLE)
    ).one()
    return int(total or 0), int(count or 0)


def recalculate_ratings(database_session, resource: Resource) -> None:
    total, count = rating_totals(database_session, resource.id)
    resource.rating_sum = total
    resource.rating_count = count
    resource.average_rating = average_of(total, count)


def recalculate_comment_count(database_session, resource: Resource) -> None:
    database_session.flush()
    count = database_session.scalar(
        select(func.count())
        .select_from(Comment)
        .where(Comment.resource_id == resource.id, Comment.status == VISIBLE)
    )
    resource.comment_count = int(count or 0)


def serialize_rating(database_session, rating: Rating) -> dict:
    return {
        "user_id": str(rating.user_id),
        "display_name": display_name(database_session, rating.user_id),
        "rating": rating.rating,
        "review": rating.review,
        "created_at": rating.created_at,
    }


def serialize_comment(database_session, comment: Comment) -> dict:
    return {
        "id": str(comment.id),
        "user_id": str(comment.user_id),
        "display_name": display_name(database_session, comment.user_id),
        "body": comment.body,
        "created_at": comment.created_at,
        "updated_at": comment.updated_at,
    }


def serialize_report(report: Report) -> dict:
    return {
        "id": str(report.id),
        "resource_id": str(report.resource_id),
        "reporter_id": str(report.reporter_id),
        "reason": report.reason,
        "details": report.details,
        "status": report.status,
        "created_at": report.created_at,
    }


def rating_summary(resource_id: UUID, page: int, page_size: int) -> tuple[dict, dict]:
    with session_scope() as database_session:
        require_public_resource(database_session, resource_id)
        total, count = rating_totals(database_session, resource_id)
        ratings = database_session.scalars(
            select(Rating)
            .where(Rating.resource_id == resource_id, Rating.status == VISIBLE)
            .order_by(Rating.created_at.desc(), Rating.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        data = {
            "count": count,
            "average": float(average_of(total, count)),
            "reviews": [
                serialize_rating(database_session, rating) for rating in ratings
            ],
        }
    return data, pagination_meta(page, page_size, count)


def set_rating(user_id: UUID, resource_id: UUID, payload: dict) -> dict:
    with session_scope() as database_session:
        resource = require_public_resource(database_session, resource_id)
        rating = database_session.scalars(
            select(Rating).where(
                Rating.user_id == user_id, Rating.resource_id == resource_id
            )
        ).one_or_none()
        if rating is None:
            rating = Rating(user_id=user_id, resource_id=resource_id)
            database_session.add(rating)
        review = payload.get("review")
        rating.rating = payload["rating"]
        rating.review = review.strip() or None if isinstance(review, str) else None
        rating.status = VISIBLE
        database_session.flush()
        recalculate_ratings(database_session, resource)
        database_session.commit()
        return {
            "rating": rating.rating,
            "review": rating.review,
            "average": float(resource.average_rating),
            "count": resource.rating_count,
        }


def remove_rating(user_id: UUID, resource_id: UUID) -> None:
    with session_scope() as database_session:
        resource = require_public_resource(database_session, resource_id)
        rating = database_session.scalars(
            select(Rating).where(
                Rating.user_id == user_id, Rating.resource_id == resource_id
            )
        ).one_or_none()
        if rating is None:
            raise ApiError(404, "NOT_FOUND", "Rating not found", "You have no rating.")
        database_session.delete(rating)
        database_session.flush()
        recalculate_ratings(database_session, resource)
        database_session.commit()


def list_comments(resource_id: UUID, page: int, page_size: int) -> tuple[list, dict]:
    with session_scope() as database_session:
        require_public_resource(database_session, resource_id)
        conditions = (Comment.resource_id == resource_id, Comment.status == VISIBLE)
        total = int(
            database_session.scalar(
                select(func.count()).select_from(Comment).where(*conditions)
            )
            or 0
        )
        comments = database_session.scalars(
            select(Comment)
            .where(*conditions)
            .order_by(Comment.created_at.desc(), Comment.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        data = [serialize_comment(database_session, item) for item in comments]
    return data, pagination_meta(page, page_size, total)


def add_comment(user_id: UUID, resource_id: UUID, payload: dict) -> dict:
    with session_scope() as database_session:
        resource = require_public_resource(database_session, resource_id)
        comment = Comment(
            resource_id=resource_id,
            user_id=user_id,
            body=payload["body"].strip(),
            status=VISIBLE,
        )
        database_session.add(comment)
        database_session.flush()
        resource.comment_count = (resource.comment_count or 0) + 1
        database_session.commit()
        return serialize_comment(database_session, comment)


def get_editable_comment(database_session, comment_id: UUID) -> Comment:
    comment = database_session.get(Comment, comment_id)
    if comment is None or comment.status != VISIBLE:
        raise ApiError(404, "NOT_FOUND", "Comment not found", "No such comment.")
    return comment


def edit_comment(user_id: UUID, comment_id: UUID, payload: dict) -> dict:
    with session_scope() as database_session:
        comment = get_editable_comment(database_session, comment_id)
        require_public_resource(database_session, comment.resource_id)
        if comment.user_id != user_id:
            raise ApiError(
                403, "FORBIDDEN", "Not your comment", "Only the author can edit it."
            )
        if utcnow() - comment.created_at > EDIT_WINDOW:
            raise ApiError(
                422,
                "VALIDATION_FAILED",
                "Edit window passed",
                "Comments can be edited for 15 minutes.",
                errors=[{"field": "body", "message": "Edit window has passed."}],
            )
        comment.body = payload["body"].strip()
        comment.updated_at = utcnow()
        database_session.commit()
        return serialize_comment(database_session, comment)


def remove_comment(user_id: UUID, comment_id: UUID) -> None:
    with session_scope() as database_session:
        comment = get_editable_comment(database_session, comment_id)
        resource = require_public_resource(database_session, comment.resource_id)
        if comment.user_id != user_id:
            raise ApiError(
                403, "FORBIDDEN", "Not your comment", "Only the author can delete it."
            )
        comment.status = "removed"
        recalculate_comment_count(database_session, resource)
        database_session.commit()


def create_report(user_id: UUID, resource_id: UUID, payload: dict) -> dict:
    with session_scope() as database_session:
        require_public_resource(database_session, resource_id)
        duplicate = database_session.scalars(
            select(Report.id).where(
                Report.reporter_id == user_id,
                Report.resource_id == resource_id,
                Report.status.in_(("open", "reviewing")),
            )
        ).first()
        if duplicate is not None:
            raise ApiError(
                409, "CONFLICT", "Report exists", "You already reported this resource."
            )
        details = payload.get("details")
        report = Report(
            resource_id=resource_id,
            reporter_id=user_id,
            reason=payload["reason"],
            details=details.strip() or None if isinstance(details, str) else None,
            status="open",
        )
        database_session.add(report)
        try:
            database_session.commit()
        except IntegrityError as error:
            raise ApiError(
                409, "CONFLICT", "Report exists", "You already reported this resource."
            ) from error
        return serialize_report(report)
