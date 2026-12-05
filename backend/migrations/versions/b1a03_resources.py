"""Create resources and resource tags.

Revision ID: b1a03
Revises: b1a02
Create Date: 2026-11-28
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import TSVECTOR, UUID

revision = "b1a03"
down_revision = "b1a02"
branch_labels = None
depends_on = None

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


def upgrade() -> None:
    op.create_table(
        "resources",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column(
            "owner_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "category_id",
            UUID(as_uuid=True),
            sa.ForeignKey("categories.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("grade", sa.Integer()),
        sa.Column(
            "academic_level",
            sa.String(20),
            sa.Computed(ACADEMIC_LEVEL_SQL, persisted=True),
        ),
        sa.Column("language", sa.String(40)),
        sa.Column("board", sa.String(80)),
        sa.Column("locality", sa.String(80)),
        sa.Column("kind", sa.String(10), nullable=False),
        sa.Column("file_type", sa.String(10)),
        sa.Column("storage_key", sa.String(255)),
        sa.Column("original_filename", sa.String(255)),
        sa.Column("mime_type", sa.String(100)),
        sa.Column("size_bytes", sa.BigInteger()),
        sa.Column("external_url", sa.Text()),
        sa.Column("checksum_sha256", sa.String(64)),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("review_note", sa.Text()),
        sa.Column(
            "reviewed_by",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
        ),
        sa.Column("reviewed_at", sa.DateTime(timezone=True)),
        sa.Column(
            "download_count", sa.Integer(), server_default=sa.text("0"), nullable=False
        ),
        sa.Column(
            "view_count", sa.Integer(), server_default=sa.text("0"), nullable=False
        ),
        sa.Column(
            "rating_sum", sa.Integer(), server_default=sa.text("0"), nullable=False
        ),
        sa.Column(
            "rating_count", sa.Integer(), server_default=sa.text("0"), nullable=False
        ),
        sa.Column(
            "average_rating",
            sa.Numeric(3, 2),
            server_default=sa.text("0"),
            nullable=False,
        ),
        sa.Column(
            "comment_count", sa.Integer(), server_default=sa.text("0"), nullable=False
        ),
        sa.Column(
            "search_vector", TSVECTOR, sa.Computed(SEARCH_VECTOR_SQL, persisted=True)
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("published_at", sa.DateTime(timezone=True)),
        sa.Column("deleted_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint(
            "status IN ('pending', 'published', 'needs_changes', 'rejected', 'hidden')",
            name="status_valid",
        ),
        sa.CheckConstraint("kind IN ('file', 'link')", name="kind_valid"),
        sa.CheckConstraint(
            "grade BETWEEN 1 AND 12 OR grade IS NULL", name="grade_valid"
        ),
        sa.CheckConstraint(
            "kind <> 'file' OR storage_key IS NOT NULL", name="file_has_storage_key"
        ),
        sa.CheckConstraint(
            "kind <> 'link' OR external_url IS NOT NULL", name="link_has_url"
        ),
        sa.CheckConstraint(
            "kind <> 'file' OR size_bytes IS NULL OR size_bytes <= 20971520",
            name="file_size_valid",
        ),
        sa.CheckConstraint(
            "average_rating >= 0 AND average_rating <= 5", name="rating_valid"
        ),
        sa.UniqueConstraint("storage_key", name="uq_resources_storage_key"),
    )
    op.create_index(
        "ix_resources_public", "resources", ["status", sa.text("published_at DESC")]
    )
    op.create_index(
        "ix_resources_category",
        "resources",
        ["category_id", "status", sa.text("published_at DESC")],
    )
    op.create_index(
        "ix_resources_owner", "resources", ["owner_id", sa.text("created_at DESC")]
    )
    op.create_index("ix_resources_grade", "resources", ["grade", "status"])
    op.create_index("ix_resources_level", "resources", ["academic_level", "status"])
    op.create_index("ix_resources_file_type", "resources", ["file_type", "status"])
    op.create_index("ix_resources_language", "resources", ["language", "status"])
    op.create_index(
        "ix_resources_search", "resources", ["search_vector"], postgresql_using="gin"
    )
    op.create_index(
        "ix_resources_title_trgm",
        "resources",
        ["title"],
        postgresql_using="gin",
        postgresql_ops={"title": "gin_trgm_ops"},
    )
    op.create_index("ix_resources_checksum", "resources", ["checksum_sha256"])
    op.create_index("ix_resources_deleted", "resources", ["deleted_at"])

    op.create_table(
        "resource_tags",
        sa.Column(
            "resource_id",
            UUID(as_uuid=True),
            sa.ForeignKey("resources.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "tag_id",
            UUID(as_uuid=True),
            sa.ForeignKey("tags.id", ondelete="CASCADE"),
            primary_key=True,
        ),
    )
    op.create_index("ix_resource_tags_tag", "resource_tags", ["tag_id"])


def downgrade() -> None:
    op.drop_index("ix_resource_tags_tag", table_name="resource_tags")
    op.drop_table("resource_tags")
    for name in (
        "ix_resources_deleted",
        "ix_resources_checksum",
        "ix_resources_title_trgm",
        "ix_resources_search",
        "ix_resources_language",
        "ix_resources_file_type",
        "ix_resources_level",
        "ix_resources_grade",
        "ix_resources_owner",
        "ix_resources_category",
        "ix_resources_public",
    ):
        op.drop_index(name, table_name="resources")
    op.drop_table("resources")
