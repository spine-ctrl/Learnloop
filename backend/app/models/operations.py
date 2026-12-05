from __future__ import annotations

from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from .common import Base, Timestamps, UUIDPrimaryKey

AUDIENCES = ("all", "students", "contributors", "moderators")
ANNOUNCEMENT_STATUSES = ("draft", "scheduled", "live", "expired")
FEEDBACK_TYPES = ("idea", "problem", "praise")
FEEDBACK_STATUSES = ("new", "read", "done")


class Announcement(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "announcements"
    __table_args__ = (
        CheckConstraint(f"audience IN {AUDIENCES}", name="audience_valid"),
        CheckConstraint(f"status IN {ANNOUNCEMENT_STATUSES}", name="status_valid"),
        CheckConstraint(
            "expires_at IS NULL OR publish_at IS NULL OR expires_at > publish_at",
            name="schedule_valid",
        ),
        Index("ix_announcements_live", "status", text("publish_at DESC")),
        Index("ix_announcements_audience", "audience", "status"),
    )

    title: Mapped[str] = mapped_column(String(120), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    audience: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'all'")
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'draft'")
    )
    publish_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_by: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )


class FeedbackMessage(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "feedback_messages"
    __table_args__ = (
        CheckConstraint(f"type IN {FEEDBACK_TYPES}", name="type_valid"),
        CheckConstraint(f"status IN {FEEDBACK_STATUSES}", name="status_valid"),
        Index("ix_feedback_status", "status", text("created_at DESC")),
        Index("ix_feedback_type", "type", text("created_at DESC")),
    )

    user_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    page: Mapped[str | None] = mapped_column(String(200))
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    contact_email: Mapped[str | None] = mapped_column(String(320))
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'new'")
    )
