"""Create view, download and search event tables.

Revision ID: b1a05
Revises: b1a04
Create Date: 2026-11-28
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "b1a05"
down_revision = "b1a04"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "views",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "resource_id",
            UUID(as_uuid=True),
            sa.ForeignKey("resources.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
        ),
        sa.Column("visitor_key", sa.String(64)),
        sa.Column(
            "occurred_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index(
        "ix_views_resource", "views", ["resource_id", sa.text("occurred_at DESC")]
    )
    op.create_index("ix_views_user", "views", ["user_id", sa.text("occurred_at DESC")])
    op.create_index(
        "uq_views_session",
        "views",
        ["resource_id", "visitor_key"],
        unique=True,
        postgresql_where=sa.text("visitor_key IS NOT NULL"),
    )

    op.create_table(
        "downloads",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "resource_id",
            UUID(as_uuid=True),
            sa.ForeignKey("resources.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
        ),
        sa.Column(
            "occurred_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index(
        "ix_downloads_resource",
        "downloads",
        ["resource_id", sa.text("occurred_at DESC")],
    )
    op.create_index(
        "ix_downloads_user", "downloads", ["user_id", sa.text("occurred_at DESC")]
    )

    op.create_table(
        "searches",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
        ),
        sa.Column("query", sa.Text(), nullable=False),
        sa.Column(
            "filters", JSONB, server_default=sa.text("'{}'::jsonb"), nullable=False
        ),
        sa.Column(
            "result_count", sa.Integer(), server_default=sa.text("0"), nullable=False
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint("result_count >= 0", name="result_count_valid"),
    )
    op.create_index("ix_searches_created", "searches", [sa.text("created_at DESC")])
    op.create_index(
        "ix_searches_query_trgm",
        "searches",
        ["query"],
        postgresql_using="gin",
        postgresql_ops={"query": "gin_trgm_ops"},
    )
    op.create_index(
        "ix_searches_filters", "searches", ["filters"], postgresql_using="gin"
    )


def downgrade() -> None:
    op.drop_index("ix_searches_filters", table_name="searches")
    op.drop_index("ix_searches_query_trgm", table_name="searches")
    op.drop_index("ix_searches_created", table_name="searches")
    op.drop_table("searches")
    op.drop_index("ix_downloads_user", table_name="downloads")
    op.drop_index("ix_downloads_resource", table_name="downloads")
    op.drop_table("downloads")
    op.drop_index("uq_views_session", table_name="views")
    op.drop_index("ix_views_user", table_name="views")
    op.drop_index("ix_views_resource", table_name="views")
    op.drop_table("views")
