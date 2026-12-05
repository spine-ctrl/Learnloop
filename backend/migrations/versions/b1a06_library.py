"""Create saved items, study status and collections.

Revision ID: b1a06
Revises: b1a05
Create Date: 2026-11-28
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "b1a06"
down_revision = "b1a05"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "saved_items",
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "resource_id",
            UUID(as_uuid=True),
            sa.ForeignKey("resources.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "saved_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index(
        "ix_saved_items_user", "saved_items", ["user_id", sa.text("saved_at DESC")]
    )
    op.create_index("ix_saved_items_resource", "saved_items", ["resource_id"])

    op.create_table(
        "study_status",
        sa.Column("user_id", UUID(as_uuid=True), primary_key=True),
        sa.Column("resource_id", UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "status",
            sa.String(20),
            server_default=sa.text("'not_studied'"),
            nullable=False,
        ),
        sa.Column("studied_at", sa.DateTime(timezone=True)),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint("status IN ('not_studied', 'studied')", name="status_valid"),
        sa.CheckConstraint(
            "(status = 'not_studied' AND studied_at IS NULL) OR "
            "(status = 'studied' AND studied_at IS NOT NULL)",
            name="studied_at_valid",
        ),
        sa.ForeignKeyConstraint(
            ["user_id", "resource_id"],
            ["saved_items.user_id", "saved_items.resource_id"],
            name="fk_study_status_user_id_resource_id_saved_items",
            ondelete="CASCADE",
        ),
    )
    op.create_index("ix_study_status_user", "study_status", ["user_id", "status"])

    op.create_table(
        "collections",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(60), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column(
            "visibility",
            sa.String(10),
            server_default=sa.text("'private'"),
            nullable=False,
        ),
        sa.Column("share_token", sa.String(64)),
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
        sa.CheckConstraint(
            "char_length(name) BETWEEN 1 AND 60", name="name_length_valid"
        ),
        sa.CheckConstraint(
            "visibility IN ('private', 'public')", name="visibility_valid"
        ),
        sa.UniqueConstraint("share_token", name="uq_collections_share_token"),
    )
    op.create_index("ix_collections_user", "collections", ["user_id", "created_at"])
    op.create_index(
        "uq_collections_user_name",
        "collections",
        ["user_id", sa.text("lower(name)")],
        unique=True,
    )

    op.create_table(
        "collection_items",
        sa.Column(
            "collection_id",
            UUID(as_uuid=True),
            sa.ForeignKey("collections.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "resource_id",
            UUID(as_uuid=True),
            sa.ForeignKey("resources.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column(
            "added_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint("position >= 0", name="position_valid"),
    )
    op.create_index(
        "ix_collection_items_position",
        "collection_items",
        ["collection_id", "position"],
    )
    op.create_index("ix_collection_items_resource", "collection_items", ["resource_id"])


def downgrade() -> None:
    op.drop_index("ix_collection_items_resource", table_name="collection_items")
    op.drop_index("ix_collection_items_position", table_name="collection_items")
    op.drop_table("collection_items")
    op.drop_index("uq_collections_user_name", table_name="collections")
    op.drop_index("ix_collections_user", table_name="collections")
    op.drop_table("collections")
    op.drop_index("ix_study_status_user", table_name="study_status")
    op.drop_table("study_status")
    op.drop_index("ix_saved_items_resource", table_name="saved_items")
    op.drop_index("ix_saved_items_user", table_name="saved_items")
    op.drop_table("saved_items")
