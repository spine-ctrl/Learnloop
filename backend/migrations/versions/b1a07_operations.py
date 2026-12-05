"""Create announcements and feedback messages.

Revision ID: b1a07
Revises: b1a06
Create Date: 2026-11-28
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "b1a07"
down_revision = "b1a06"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "announcements",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column(
            "audience", sa.String(20), server_default=sa.text("'all'"), nullable=False
        ),
        sa.Column(
            "status", sa.String(20), server_default=sa.text("'draft'"), nullable=False
        ),
        sa.Column("publish_at", sa.DateTime(timezone=True)),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
        sa.Column(
            "created_by",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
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
            "audience IN ('all', 'students', 'contributors', 'moderators')",
            name="audience_valid",
        ),
        sa.CheckConstraint(
            "status IN ('draft', 'scheduled', 'live', 'expired')", name="status_valid"
        ),
        sa.CheckConstraint(
            "expires_at IS NULL OR publish_at IS NULL OR expires_at > publish_at",
            name="schedule_valid",
        ),
    )
    op.create_index(
        "ix_announcements_live", "announcements", ["status", sa.text("publish_at DESC")]
    )
    op.create_index(
        "ix_announcements_audience", "announcements", ["audience", "status"]
    )

    op.create_table(
        "feedback_messages",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
        ),
        sa.Column("page", sa.String(200)),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("contact_email", sa.String(320)),
        sa.Column(
            "status", sa.String(20), server_default=sa.text("'new'"), nullable=False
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
        sa.CheckConstraint("type IN ('idea', 'problem', 'praise')", name="type_valid"),
        sa.CheckConstraint("status IN ('new', 'read', 'done')", name="status_valid"),
    )
    op.create_index(
        "ix_feedback_status",
        "feedback_messages",
        ["status", sa.text("created_at DESC")],
    )
    op.create_index(
        "ix_feedback_type", "feedback_messages", ["type", sa.text("created_at DESC")]
    )


def downgrade() -> None:
    op.drop_index("ix_feedback_type", table_name="feedback_messages")
    op.drop_index("ix_feedback_status", table_name="feedback_messages")
    op.drop_table("feedback_messages")
    op.drop_index("ix_announcements_audience", table_name="announcements")
    op.drop_index("ix_announcements_live", table_name="announcements")
    op.drop_table("announcements")
