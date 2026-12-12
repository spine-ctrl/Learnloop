from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import Comment, ModerationAction, Report, Resource
from app.services.community import recalculate_comment_count, serialize_report
from app.services.serializers import owner_display_name

QUEUE_STATUSES = ("pending", "needs_changes", "rejected", "hidden")
REPORT_STATUSES = ("open", "reviewing", "resolved", "dismissed")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def get_resource(database_session, resource_id: UUID) -> Resource:
    resource = database_session.get(Resource, resource_id)
    if resource is None:
        raise ApiError(404, "NOT_FOUND", "Resource not found", "No such resource.")
    return resource


def conflict(detail: str) -> ApiError:
    return ApiError(409, "CONFLICT", "Invalid state transition", detail)


def record_action(
    database_session,
    moderator_id: UUID,
    action: str,
    *,
    resource_id: UUID | None = None,
    report_id: UUID | None = None,
    comment_id: UUID | None = None,
    notes: str | None = None,
) -> None:
    database_session.add(
        ModerationAction(
            moderator_id=moderator_id,
            action=action,
            resource_id=resource_id,
            report_id=report_id,
            comment_id=comment_id,
            notes=notes,
        )
    )


def decision_notes(reason: str | None, note: str) -> str:
    if reason:
        return f"reason={reason}; note={note}"
    return f"note={note}"


def moderation_queue(
    status: str | None, page: int, page_size: int
) -> tuple[list, dict]:
    statuses = QUEUE_STATUSES if status is None else (status,)
    with session_scope() as database_session:
        conditions = (Resource.status.in_(statuses), Resource.deleted_at.is_(None))
        total = int(
            database_session.scalar(
                select(func.count()).select_from(Resource).where(*conditions)
            )
            or 0
        )
        resources = database_session.scalars(
            select(Resource)
            .where(*conditions)
            .order_by(Resource.created_at.desc(), Resource.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        data = [
            {
                "id": str(resource.id),
                "title": resource.title,
                "owner_id": str(resource.owner_id),
                "owner_display_name": owner_display_name(
                    database_session, resource.owner_id
                ),
                "status": resource.status,
                "review_note": resource.review_note,
                "created_at": resource.created_at,
                "published_at": resource.published_at,
            }
            for resource in resources
        ]
    return data, pagination_meta(page, page_size, total)


def approve(actor_id: UUID, resource_id: UUID) -> None:
    with session_scope() as database_session:
        resource = get_resource(database_session, resource_id)
        if resource.status != "pending" or resource.deleted_at is not None:
            raise conflict("Only a pending resource can be approved.")
        now = utcnow()
        resource.status, resource.published_at = "published", now
        resource.review_note, resource.reviewed_by = None, actor_id
        resource.reviewed_at = now
        record_action(database_session, actor_id, "approve", resource_id=resource_id)
        database_session.commit()


def reject(actor_id: UUID, resource_id: UUID, payload: dict) -> None:
    note = payload["note"].strip()
    reason = payload.get("reason")
    with session_scope() as database_session:
        resource = get_resource(database_session, resource_id)
        if resource.status not in ("pending", "needs_changes"):
            raise conflict("This resource cannot be rejected.")
        now = utcnow()
        resource.status, resource.review_note = "rejected", note
        resource.reviewed_by, resource.reviewed_at = actor_id, now
        record_action(
            database_session,
            actor_id,
            "reject",
            resource_id=resource_id,
            notes=decision_notes(reason, note),
        )
        database_session.commit()


def request_changes(actor_id: UUID, resource_id: UUID, payload: dict) -> None:
    note = payload["note"].strip()
    with session_scope() as database_session:
        resource = get_resource(database_session, resource_id)
        if resource.status != "pending" or resource.deleted_at is not None:
            raise conflict("Only a pending resource can return for changes.")
        now = utcnow()
        resource.status, resource.review_note = "needs_changes", note
        resource.reviewed_by, resource.reviewed_at = actor_id, now
        record_action(
            database_session,
            actor_id,
            "request_changes",
            resource_id=resource_id,
            notes=f"note={note}",
        )
        database_session.commit()


def hide(actor_id: UUID, resource_id: UUID, payload: dict) -> None:
    reason = payload["reason"].strip()
    with session_scope() as database_session:
        resource = get_resource(database_session, resource_id)
        if resource.status != "published" or resource.deleted_at is not None:
            raise conflict("Only a published resource can be hidden.")
        now = utcnow()
        resource.status, resource.review_note = "hidden", reason
        resource.reviewed_by, resource.reviewed_at = actor_id, now
        record_action(
            database_session,
            actor_id,
            "hide",
            resource_id=resource_id,
            notes=f"reason={reason}",
        )
        database_session.commit()


def remove(actor_id: UUID, resource_id: UUID, payload: dict) -> None:
    reason = payload["reason"].strip()
    with session_scope() as database_session:
        resource = get_resource(database_session, resource_id)
        if resource.deleted_at is not None:
            raise conflict("This resource is already removed.")
        now = utcnow()
        resource.status, resource.deleted_at = "hidden", now
        resource.review_note, resource.reviewed_by = reason, actor_id
        resource.reviewed_at = now
        record_action(
            database_session,
            actor_id,
            "remove",
            resource_id=resource_id,
            notes=f"reason={reason}",
        )
        database_session.commit()


def restore(actor_id: UUID, resource_id: UUID) -> None:
    with session_scope() as database_session:
        resource = get_resource(database_session, resource_id)
        if resource.status != "hidden":
            raise conflict("Only hidden or removed resources can be restored.")
        now = utcnow()
        resource.status, resource.deleted_at = "published", None
        resource.published_at, resource.review_note = now, None
        resource.reviewed_by, resource.reviewed_at = actor_id, now
        record_action(database_session, actor_id, "restore", resource_id=resource_id)
        database_session.commit()


def serialize_admin_report(database_session, report: Report) -> dict:
    resource = database_session.get(Resource, report.resource_id)
    return {
        **serialize_report(report),
        "resource_title": resource.title if resource is not None else "Unknown",
        "reporter_display_name": owner_display_name(
            database_session, report.reporter_id
        ),
        "resolved_by": report.resolved_by,
        "resolved_by_display_name": owner_display_name(
            database_session, report.resolved_by
        )
        if report.resolved_by
        else None,
        "resolved_at": report.resolved_at,
        "resolution_note": report.resolution_note,
    }


def list_reports(status: str | None, page: int, page_size: int) -> tuple[list, dict]:
    with session_scope() as database_session:
        conditions = () if status is None else (Report.status == status,)
        total = int(
            database_session.scalar(
                select(func.count()).select_from(Report).where(*conditions)
            )
            or 0
        )
        reports = database_session.scalars(
            select(Report)
            .where(*conditions)
            .order_by(Report.created_at.desc(), Report.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        data = [serialize_admin_report(database_session, item) for item in reports]
    return data, pagination_meta(page, page_size, total)


def decide_report(actor_id: UUID, report_id: UUID, payload: dict) -> dict:
    target = payload["status"]
    note = payload.get("note")
    if target == "dismissed" and not (note or "").strip():
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "A dismissal needs a note.",
            errors=[{"field": "note", "message": "Note is required."}],
        )
    with session_scope() as database_session:
        report = database_session.get(Report, report_id)
        if report is None:
            raise ApiError(404, "NOT_FOUND", "Report not found", "No such report.")
        if report.status not in ("open", "reviewing"):
            raise conflict("This report has already been decided.")
        report.status = target
        report.resolved_by = actor_id
        report.resolved_at = utcnow()
        report.resolution_note = note.strip() or None if isinstance(note, str) else None
        if target == "dismissed":
            record_action(
                database_session,
                actor_id,
                "dismiss_report",
                report_id=report_id,
                notes=f"note={report.resolution_note}",
            )
        database_session.commit()
        return serialize_admin_report(database_session, report)


def moderate_comment(actor_id: UUID, comment_id: UUID, payload: dict) -> None:
    target = payload["status"]
    reason = payload["reason"].strip()
    with session_scope() as database_session:
        comment = database_session.get(Comment, comment_id)
        if comment is None:
            raise ApiError(404, "NOT_FOUND", "Comment not found", "No such comment.")
        if comment.status != "visible":
            raise conflict("This comment has already been moderated.")
        resource = get_resource(database_session, comment.resource_id)
        comment.status = target
        recalculate_comment_count(database_session, resource)
        action = "hide_comment" if target == "hidden" else "remove_comment"
        record_action(
            database_session,
            actor_id,
            action,
            resource_id=resource.id,
            comment_id=comment.id,
            notes=f"reason={reason}",
        )
        database_session.commit()
