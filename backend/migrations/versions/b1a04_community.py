"""Create ratings, comments, reports and moderation actions.

Revision ID: b1a04
Revises: b1a03
Create Date: 2026-11-28
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "b1a04"
down_revision = "b1a03"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "ratings",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column(
            "resource_id",
            UUID(as_uuid=True),
            sa.ForeignKey("resources.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("rating", sa.Integer(), nullable=False),
        sa.Column("review", sa.String(1000)),
        sa.Column(
            "status", sa.String(20), server_default=sa.text("'visible'"), nullable=False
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
        sa.CheckConstraint("rating BETWEEN 1 AND 5", name="rating_valid"),
        sa.CheckConstraint("status IN ('visible', 'hidden')", name="status_valid"),
        sa.UniqueConstraint("user_id", "resource_id", name="uq_ratings_user_resource"),
    )
    op.create_index("ix_ratings_resource", "ratings", ["resource_id", "status"])
    op.create_index(
        "ix_ratings_user", "ratings", ["user_id", sa.text("created_at DESC")]
    )

    op.create_table(
        "comments",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column(
            "resource_id",
            UUID(as_uuid=True),
            sa.ForeignKey("resources.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("body", sa.String(2000), nullable=False),
        sa.Column(
            "status", sa.String(20), server_default=sa.text("'visible'"), nullable=False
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
        sa.CheckConstraint(
            "status IN ('visible', 'hidden', 'removed')", name="status_valid"
        ),
    )
    op.create_index(
        "ix_comments_resource", "comments", ["resource_id", "status", "created_at"]
    )
    op.create_index(
        "ix_comments_user", "comments", ["user_id", sa.text("created_at DESC")]
    )

    op.create_table(
        "reports",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column(
            "resource_id",
            UUID(as_uuid=True),
            sa.ForeignKey("resources.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "reporter_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("reason", sa.String(30), nullable=False),
        sa.Column("details", sa.Text()),
        sa.Column(
            "status", sa.String(20), server_default=sa.text("'open'"), nullable=False
        ),
        sa.Column(
            "resolved_by",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
        ),
        sa.Column("resolved_at", sa.DateTime(timezone=True)),
        sa.Column("resolution_note", sa.Text()),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "reason IN ('broken_file', 'copyright', 'inappropriate', "
            "'spam', 'duplicate', 'other')",
            name="reason_valid",
        ),
        sa.CheckConstraint(
            "status IN ('open', 'reviewing', 'resolved', 'dismissed')",
            name="status_valid",
        ),
    )
    op.create_index("ix_reports_status", "reports", ["status", "created_at"])
    op.create_index("ix_reports_resource", "reports", ["resource_id"])
    op.create_index(
        "uq_reports_open",
        "reports",
        ["resource_id", "reporter_id"],
        unique=True,
        postgresql_where=sa.text("status IN ('open', 'reviewing')"),
    )

    op.create_table(
        "moderation_actions",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column(
            "moderator_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
        ),
        sa.Column(
            "resource_id",
            UUID(as_uuid=True),
            sa.ForeignKey("resources.id", ondelete="SET NULL"),
        ),
        sa.Column(
            "report_id",
            UUID(as_uuid=True),
            sa.ForeignKey("reports.id", ondelete="SET NULL"),
        ),
        sa.Column(
            "comment_id",
            UUID(as_uuid=True),
            sa.ForeignKey("comments.id", ondelete="SET NULL"),
        ),
        sa.Column("action", sa.String(30), nullable=False),
        sa.Column("notes", sa.Text()),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "action IN ('approve', 'reject', 'request_changes', 'hide', 'remove', "
            "'restore', 'hide_comment', 'remove_comment', 'dismiss_report', "
            "'suspend_user', 'unsuspend_user', 'merge_tag')",
            name="action_valid",
        ),
    )
    op.create_index(
        "ix_moderation_resource",
        "moderation_actions",
        ["resource_id", sa.text("created_at DESC")],
    )
    op.create_index(
        "ix_moderation_comment",
        "moderation_actions",
        ["comment_id", sa.text("created_at DESC")],
    )
    op.create_index(
        "ix_moderation_moderator",
        "moderation_actions",
        ["moderator_id", sa.text("created_at DESC")],
    )
    op.create_index("ix_moderation_created", "moderation_actions", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_moderation_created", table_name="moderation_actions")
    op.drop_index("ix_moderation_moderator", table_name="moderation_actions")
    op.drop_index("ix_moderation_comment", table_name="moderation_actions")
    op.drop_index("ix_moderation_resource", table_name="moderation_actions")
    op.drop_table("moderation_actions")
    op.drop_index("uq_reports_open", table_name="reports")
    op.drop_index("ix_reports_resource", table_name="reports")
    op.drop_index("ix_reports_status", table_name="reports")
    op.drop_table("reports")
    op.drop_index("ix_comments_user", table_name="comments")
    op.drop_index("ix_comments_resource", table_name="comments")
    op.drop_table("comments")
    op.drop_index("ix_ratings_user", table_name="ratings")
    op.drop_index("ix_ratings_resource", table_name="ratings")
    op.drop_table("ratings")
