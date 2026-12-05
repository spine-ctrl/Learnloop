from __future__ import annotations

from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from .common import Base, Timestamps, UUIDPrimaryKey

STUDY_STATUSES = ("not_studied", "studied")
VISIBILITIES = ("private", "public")


class SavedItem(Base):
    __tablename__ = "saved_items"
    __table_args__ = (
        Index("ix_saved_items_user", "user_id", text("saved_at DESC")),
        Index("ix_saved_items_resource", "resource_id"),
    )

    user_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    resource_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("resources.id", ondelete="CASCADE"),
        primary_key=True,
    )
    saved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )


class StudyStatus(Base):
    __tablename__ = "study_status"
    __table_args__ = (
        CheckConstraint(f"status IN {STUDY_STATUSES}", name="status_valid"),
        CheckConstraint(
            "(status = 'not_studied' AND studied_at IS NULL) OR "
            "(status = 'studied' AND studied_at IS NOT NULL)",
            name="studied_at_valid",
        ),
        ForeignKeyConstraint(
            ["user_id", "resource_id"],
            ["saved_items.user_id", "saved_items.resource_id"],
            ondelete="CASCADE",
        ),
        Index("ix_study_status_user", "user_id", "status"),
    )

    user_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True)
    resource_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default=text("'not_studied'")
    )
    studied_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )


class Collection(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "collections"
    __table_args__ = (
        CheckConstraint("char_length(name) BETWEEN 1 AND 60", name="name_length_valid"),
        CheckConstraint(f"visibility IN {VISIBILITIES}", name="visibility_valid"),
        Index("ix_collections_user", "user_id", "created_at"),
        Index("uq_collections_user_name", "user_id", text("lower(name)"), unique=True),
    )

    user_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(60), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    visibility: Mapped[str] = mapped_column(
        String(10), nullable=False, server_default=text("'private'")
    )
    share_token: Mapped[str | None] = mapped_column(String(64), unique=True)


class CollectionItem(Base):
    __tablename__ = "collection_items"
    __table_args__ = (
        CheckConstraint("position >= 0", name="position_valid"),
        Index("ix_collection_items_position", "collection_id", "position"),
        Index("ix_collection_items_resource", "resource_id"),
    )

    collection_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("collections.id", ondelete="CASCADE"),
        primary_key=True,
    )
    resource_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("resources.id", ondelete="CASCADE"),
        primary_key=True,
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    added_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )
