from __future__ import annotations

from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from .common import Base, Timestamps, UUIDPrimaryKey

VISIBILITIES = ("visible", "hidden")
COMMENT_STATUSES = ("visible", "hidden", "removed")
REPORT_REASONS = (
    "broken_file",
    "copyright",
    "inappropriate",
    "spam",
    "duplicate",
    "other",
)
REPORT_STATUSES = ("open", "reviewing", "resolved", "dismissed")
MODERATION_ACTIONS = (
    "approve",
    "reject",
    "request_changes",
    "hide",
    "remove",
    "restore",
    "hide_comment",
    "remove_comment",
    "dismiss_report",
    "suspend_user",
    "unsuspend_user",
    "merge_tag",
    "change_role",
    "revoke_sessions",
    "announcement",
    "category",
)


class Rating(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "ratings"
    __table_args__ = (
        CheckConstraint("rating BETWEEN 1 AND 5", name="rating_valid"),
        CheckConstraint(f"status IN {VISIBILITIES}", name="status_valid"),
        UniqueConstraint("user_id", "resource_id", name="uq_ratings_user_resource"),
        Index("ix_ratings_resource", "resource_id", "status"),
        Index("ix_ratings_user", "user_id", text("created_at DESC")),
    )

    resource_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("resources.id", ondelete="CASCADE"),
        nullable=False,
    )
    user_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    review: Mapped[str | None] = mapped_column(String(1000))
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'visible'")
    )


class Comment(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "comments"
    __table_args__ = (
        CheckConstraint(f"status IN {COMMENT_STATUSES}", name="status_valid"),
        Index("ix_comments_resource", "resource_id", "status", "created_at"),
        Index("ix_comments_user", "user_id", text("created_at DESC")),
    )

    resource_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("resources.id", ondelete="CASCADE"),
        nullable=False,
    )
    user_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    body: Mapped[str] = mapped_column(String(2000), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'visible'")
    )


class Report(UUIDPrimaryKey, Base):
    __tablename__ = "reports"
    __table_args__ = (
        CheckConstraint(f"reason IN {REPORT_REASONS}", name="reason_valid"),
        CheckConstraint(f"status IN {REPORT_STATUSES}", name="status_valid"),
        Index("ix_reports_status", "status", "created_at"),
        Index("ix_reports_resource", "resource_id"),
        Index(
            "uq_reports_open",
            "resource_id",
            "reporter_id",
            unique=True,
            postgresql_where=text("status IN ('open', 'reviewing')"),
        ),
    )

    resource_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("resources.id", ondelete="CASCADE"),
        nullable=False,
    )
    reporter_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    reason: Mapped[str] = mapped_column(String(30), nullable=False)
    details: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'open'")
    )
    resolved_by: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    resolution_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )


class ModerationAction(UUIDPrimaryKey, Base):
    __tablename__ = "moderation_actions"
    __table_args__ = (
        CheckConstraint(f"action IN {MODERATION_ACTIONS}", name="action_valid"),
        Index("ix_moderation_resource", "resource_id", text("created_at DESC")),
        Index("ix_moderation_comment", "comment_id", text("created_at DESC")),
        Index("ix_moderation_moderator", "moderator_id", text("created_at DESC")),
        Index("ix_moderation_created", "created_at"),
    )

    moderator_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    resource_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("resources.id", ondelete="SET NULL")
    )
    report_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("reports.id", ondelete="SET NULL")
    )
    comment_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("comments.id", ondelete="SET NULL")
    )
    action: Mapped[str] = mapped_column(String(30), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )
