# ruff: noqa: E501
"""Create sample reports, library items, events, searches and operations rows."""

from __future__ import annotations

from datetime import timedelta

from app.models import (
    Announcement,
    Collection,
    CollectionItem,
    Download,
    FeedbackMessage,
    ModerationAction,
    Report,
    Resource,
    SavedItem,
    Search,
    StudyStatus,
    User,
    View,
)
from sample_common import stable_id, utcnow
from sample_content import FEEDBACK, REPORTS
from sqlalchemy import delete, select


def replace_reports(session, resources: dict[str, Resource]) -> None:
    report_ids = [stable_id(f"report:{key}:{email}") for key, email, _, _ in REPORTS]
    session.execute(delete(Report).where(Report.id.in_(report_ids)))
    users = {user.email: user for user in session.scalars(select(User)).all()}
    for key, email, reason, details in REPORTS:
        session.add(
            Report(
                id=stable_id(f"report:{key}:{email}"),
                resource_id=resources[key].id,
                reporter_id=users[email].id,
                reason=reason,
                details=details,
                status="open",
            )
        )


def replace_library(session, resources: dict[str, Resource], student: User) -> None:
    collection_ids = [
        stable_id("collection:science-path"),
        stable_id("collection:maths-warmups"),
    ]
    session.execute(delete(StudyStatus).where(StudyStatus.user_id == student.id))
    session.execute(delete(SavedItem).where(SavedItem.user_id == student.id))
    session.execute(delete(CollectionItem).where(CollectionItem.collection_id.in_(collection_ids)))
    session.execute(delete(Collection).where(Collection.id.in_(collection_ids)))
    science = Collection(
        id=collection_ids[0],
        user_id=student.id,
        name="Science revision path",
        description="A two-week route through cells, plants and forces.",
        visibility="public",
        share_token="sample-science-path",
    )
    maths = Collection(
        id=collection_ids[1],
        user_id=student.id,
        name="Maths warm-ups",
        description="Short practice before homework.",
        visibility="private",
    )
    session.add_all([science, maths])
    session.flush()
    science_keys = ("cell-notes", "photosynthesis", "periodic-table", "forces-motion", "water-cycle")
    for position, key in enumerate(science_keys):
        session.add(
            CollectionItem(
                collection_id=science.id,
                resource_id=resources[key].id,
                position=position,
            )
        )
    for position, key in enumerate(("algebra-basics", "fractions", "statistics-intro")):
        session.add(
            CollectionItem(
                collection_id=maths.id,
                resource_id=resources[key].id,
                position=position,
            )
        )
    saved = (
        "cell-notes",
        "photosynthesis",
        "periodic-table",
        "forces-motion",
        "water-cycle",
        "algebra-basics",
        "fractions",
        "statistics-intro",
        "trigonometry",
        "python-loops",
        "exam-timetable",
        "pending-lab",
    )
    for index, key in enumerate(saved):
        session.add(
            SavedItem(
                user_id=student.id,
                resource_id=resources[key].id,
                saved_at=utcnow() - timedelta(days=index),
            )
        )
        session.add(
            StudyStatus(
                user_id=student.id,
                resource_id=resources[key].id,
                status="studied" if index < 2 else "not_studied",
                studied_at=utcnow() - timedelta(days=index) if index < 2 else None,
            )
        )


def replace_events(session, resources: dict[str, Resource], student: User) -> None:
    resource_ids = [resource.id for resource in resources.values()]
    session.execute(delete(View).where(View.resource_id.in_(resource_ids)))
    session.execute(delete(Download).where(Download.resource_id.in_(resource_ids)))
    now = utcnow()
    for index, resource in enumerate(resources.values()):
        if resource.status != "published":
            continue
        for offset in range(4):
            session.add(
                View(
                    resource_id=resource.id,
                    user_id=student.id if offset == 0 else None,
                    visitor_key=f"sample-{resource.id}-{offset}",
                    occurred_at=now - timedelta(days=offset * 2 + index % 7),
                )
            )
        for offset in range(2):
            session.add(
                Download(
                    resource_id=resource.id,
                    user_id=student.id if offset == 0 else None,
                    occurred_at=now - timedelta(days=offset * 4 + index % 9),
                )
            )


def replace_searches(session, student: User) -> None:
    queries = (
        ("photosynthesis", 3),
        ("python loops", 5),
        ("algebra", 9),
        ("past paper", 12),
        ("moon phases", 0),
        ("quantum knitting", 0),
        ("cell biology", 4),
        ("hindi verbs", 2),
    )
    session.execute(delete(Search).where(Search.query.in_([query for query, _ in queries])))
    now = utcnow()
    for index, (query, count) in enumerate(queries):
        session.add(
            Search(
                user_id=student.id,
                query=query,
                filters={},
                result_count=count,
                created_at=now - timedelta(days=index % 5),
            )
        )


def replace_operations(session, users: dict[str, User]) -> None:
    for index, (kind, status, email, page, message) in enumerate(FEEDBACK):
        message_id = stable_id(f"feedback:{index}:{message[:20]}")
        row = session.get(FeedbackMessage, message_id)
        if row is None:
            row = FeedbackMessage(id=message_id)
            session.add(row)
        row.user_id = users[email].id
        row.type = kind
        row.status = status
        row.page = page
        row.message = message
        row.contact_email = email
    announcements = (
        ("welcome", "Welcome to the LearnLoop library", "Browse a subject, save what helps and pass on a resource of your own.", "all", "live", 2),
        ("exam-tip", "A calmer exam season", "Our revision timetable template is ready in Exam Preparation.", "students", "live", 1),
        ("draft", "Draft contributor meet-up", "A local study club meet-up is being planned for next month.", "contributors", "draft", 0),
    )
    for key, title, body, audience, status, days in announcements:
        row = session.get(Announcement, stable_id(f"announcement:{key}"))
        if row is None:
            row = Announcement(id=stable_id(f"announcement:{key}"))
            session.add(row)
        row.title = title
        row.body = body
        row.audience = audience
        row.status = status
        row.publish_at = utcnow() - timedelta(days=days) if status == "live" else None
        row.created_by = users["admin@learnloop.test"].id
    actions = (
        ("cell-notes", "approve", "First upload checked and approved."),
        ("rejected-copy", "reject", "Original source was not credited."),
    )
    for key, action, note in actions:
        row = session.get(ModerationAction, stable_id(f"moderation:{key}:{action}"))
        if row is None:
            row = ModerationAction(
                id=stable_id(f"moderation:{key}:{action}"),
                action=action,
                notes=note,
                moderator_id=users["moderator@learnloop.test"].id,
                resource_id=stable_id(f"resource:{key}"),
            )
            session.add(row)
