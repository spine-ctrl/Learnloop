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
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from .common import Base, BigSerialPrimaryKey


class View(BigSerialPrimaryKey, Base):
    __tablename__ = "views"
    __table_args__ = (
        Index("ix_views_resource", "resource_id", text("occurred_at DESC")),
        Index("ix_views_user", "user_id", text("occurred_at DESC")),
        Index(
            "uq_views_session",
            "resource_id",
            "visitor_key",
            unique=True,
            postgresql_where=text("visitor_key IS NOT NULL"),
        ),
    )

    resource_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("resources.id", ondelete="CASCADE"),
        nullable=False,
    )
    user_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    visitor_key: Mapped[str | None] = mapped_column(String(64))
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )


class Download(BigSerialPrimaryKey, Base):
    __tablename__ = "downloads"
    __table_args__ = (
        Index("ix_downloads_resource", "resource_id", text("occurred_at DESC")),
        Index("ix_downloads_user", "user_id", text("occurred_at DESC")),
    )

    resource_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("resources.id", ondelete="CASCADE"),
        nullable=False,
    )
    user_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )


class Search(BigSerialPrimaryKey, Base):
    __tablename__ = "searches"
    __table_args__ = (
        CheckConstraint("result_count >= 0", name="result_count_valid"),
        Index("ix_searches_created", text("created_at DESC")),
        Index(
            "ix_searches_query_trgm",
            "query",
            postgresql_using="gin",
            postgresql_ops={"query": "gin_trgm_ops"},
        ),
        Index("ix_searches_filters", "filters", postgresql_using="gin"),
    )

    user_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    query: Mapped[str] = mapped_column(Text, nullable=False)
    filters: Mapped[dict] = mapped_column(
        JSONB, nullable=False, server_default=text("'{}'::jsonb")
    )
    result_count: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )
