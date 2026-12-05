from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Computed,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from .common import Base, SoftDelete, Timestamps, UUIDPrimaryKey

STATUSES = ("pending", "published", "needs_changes", "rejected", "hidden")
KINDS = ("file", "link")
FILE_TYPES = ("pdf", "docx", "pptx", "jpg", "png", "txt", "video")
MAX_FILE_SIZE = 20 * 1024 * 1024

ACADEMIC_LEVEL_SQL = (
    "CASE "
    "WHEN grade BETWEEN 1 AND 5 THEN 'primary' "
    "WHEN grade BETWEEN 6 AND 8 THEN 'middle' "
    "WHEN grade BETWEEN 9 AND 10 THEN 'secondary' "
    "WHEN grade BETWEEN 11 AND 12 THEN 'senior_secondary' "
    "ELSE NULL END"
)
SEARCH_VECTOR_SQL = (
    "setweight(to_tsvector('english'::regconfig, coalesce(title, '')), 'A'::\"char\") "
    "|| setweight("
    "to_tsvector('english'::regconfig, coalesce(description, '')), 'B'::\"char\""
    ")"
)


class Resource(UUIDPrimaryKey, Timestamps, SoftDelete, Base):
    __tablename__ = "resources"
    __table_args__ = (
        CheckConstraint(f"status IN {STATUSES}", name="status_valid"),
        CheckConstraint(f"kind IN {KINDS}", name="kind_valid"),
        CheckConstraint("grade BETWEEN 1 AND 12 OR grade IS NULL", name="grade_valid"),
        CheckConstraint(
            "kind <> 'file' OR storage_key IS NOT NULL", name="file_has_storage_key"
        ),
        CheckConstraint(
            "kind <> 'link' OR external_url IS NOT NULL", name="link_has_url"
        ),
        CheckConstraint(
            f"kind <> 'file' OR size_bytes IS NULL OR size_bytes <= {MAX_FILE_SIZE}",
            name="file_size_valid",
        ),
        CheckConstraint(
            "average_rating >= 0 AND average_rating <= 5", name="rating_valid"
        ),
        Index("ix_resources_public", "status", text("published_at DESC")),
        Index(
            "ix_resources_category",
            "category_id",
            "status",
            text("published_at DESC"),
        ),
        Index("ix_resources_owner", "owner_id", text("created_at DESC")),
        Index("ix_resources_grade", "grade", "status"),
        Index("ix_resources_level", "academic_level", "status"),
        Index("ix_resources_file_type", "file_type", "status"),
        Index("ix_resources_language", "language", "status"),
        Index("ix_resources_search", "search_vector", postgresql_using="gin"),
        Index(
            "ix_resources_title_trgm",
            "title",
            postgresql_using="gin",
            postgresql_ops={"title": "gin_trgm_ops"},
        ),
        Index("ix_resources_checksum", "checksum_sha256"),
        Index("ix_resources_deleted", "deleted_at"),
    )

    owner_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    category_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("categories.id", ondelete="RESTRICT"),
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    grade: Mapped[int | None] = mapped_column(Integer)
    academic_level: Mapped[str | None] = mapped_column(
        String(20), Computed(ACADEMIC_LEVEL_SQL, persisted=True)
    )
    language: Mapped[str | None] = mapped_column(String(40))
    board: Mapped[str | None] = mapped_column(String(80))
    locality: Mapped[str | None] = mapped_column(String(80))
    kind: Mapped[str] = mapped_column(String(10), nullable=False)
    file_type: Mapped[str | None] = mapped_column(String(10))
    storage_key: Mapped[str | None] = mapped_column(String(255), unique=True)
    original_filename: Mapped[str | None] = mapped_column(String(255))
    mime_type: Mapped[str | None] = mapped_column(String(100))
    size_bytes: Mapped[int | None] = mapped_column(BigInteger)
    external_url: Mapped[str | None] = mapped_column(Text)
    checksum_sha256: Mapped[str | None] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    review_note: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    download_count: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0")
    )
    view_count: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0")
    )
    rating_sum: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0")
    )
    rating_count: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0")
    )
    average_rating: Mapped[Decimal] = mapped_column(
        Numeric(3, 2), nullable=False, server_default=text("0")
    )
    comment_count: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0")
    )
    search_vector: Mapped[str | None] = mapped_column(
        TSVECTOR, Computed(SEARCH_VECTOR_SQL, persisted=True)
    )
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ResourceTag(Base):
    __tablename__ = "resource_tags"
    __table_args__ = (Index("ix_resource_tags_tag", "tag_id"),)

    resource_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("resources.id", ondelete="CASCADE"),
        primary_key=True,
    )
    tag_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("tags.id", ondelete="CASCADE"),
        primary_key=True,
    )
