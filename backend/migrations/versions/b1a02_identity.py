"""Create identity tables.

Revision ID: b1a02
Revises: b1a01
Create Date: 2026-11-28
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "b1a02"
down_revision = "b1a01"
branch_labels = None
depends_on = None


SUBJECT_LIMIT_FUNCTION = """
CREATE FUNCTION enforce_user_subjects_limit() RETURNS trigger AS $$
BEGIN
    IF (SELECT count(*) FROM user_subjects WHERE user_id = NEW.user_id) > 3 THEN
        RAISE EXCEPTION 'a user may choose at most 3 subjects';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
"""


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column(
            "id",
            UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column(
            "role", sa.String(20), server_default=sa.text("'student'"), nullable=False
        ),
        sa.Column(
            "status", sa.String(20), server_default=sa.text("'active'"), nullable=False
        ),
        sa.Column("email_verified_at", sa.DateTime(timezone=True)),
        sa.Column(
            "failed_login_count",
            sa.Integer(),
            server_default=sa.text("0"),
            nullable=False,
        ),
        sa.Column("locked_until", sa.DateTime(timezone=True)),
        sa.Column("last_login_at", sa.DateTime(timezone=True)),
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
        sa.Column("deleted_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint(
            "role IN ('student', 'moderator', 'admin')", name="role_valid"
        ),
        sa.CheckConstraint("status IN ('active', 'suspended')", name="status_valid"),
        sa.CheckConstraint("email = lower(email)", name="email_lowercase"),
        sa.UniqueConstraint("email", name="uq_users_email"),
    )
    op.create_index("ix_users_role_status", "users", ["role", "status"])
    op.create_index("ix_users_created", "users", ["created_at"])

    op.create_table(
        "profiles",
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("display_name", sa.String(80), nullable=False),
        sa.Column("bio", sa.String(500)),
        sa.Column("grade", sa.Integer()),
        sa.Column("language", sa.String(20)),
        sa.Column("board", sa.String(80)),
        sa.Column("locality", sa.String(80)),
        sa.Column("school", sa.String(120)),
        sa.Column(
            "avatar_tint",
            sa.String(20),
            server_default=sa.text("'sky'"),
            nullable=False,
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
            "grade BETWEEN 1 AND 12 OR grade IS NULL", name="grade_valid"
        ),
        sa.CheckConstraint(
            "avatar_tint IN ('sky', 'mint', 'lilac', 'butter', 'peach')",
            name="avatar_tint_valid",
        ),
    )

    op.create_table(
        "user_subjects",
        sa.Column(
            "user_id",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "category_id",
            UUID(as_uuid=True),
            sa.ForeignKey("categories.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint("position BETWEEN 1 AND 3", name="position_valid"),
    )
    op.create_index(
        "ix_user_subjects_user_position",
        "user_subjects",
        ["user_id", "position"],
        unique=True,
    )
    op.execute(SUBJECT_LIMIT_FUNCTION)
    op.execute(
        "CREATE TRIGGER trg_user_subjects_limit "
        "BEFORE INSERT OR UPDATE ON user_subjects "
        "FOR EACH ROW EXECUTE FUNCTION enforce_user_subjects_limit()"
    )

    op.create_table(
        "sessions",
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
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("client_type", sa.String(20), nullable=False),
        sa.Column("user_agent", sa.String(500)),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("last_used_at", sa.DateTime(timezone=True)),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint(
            "client_type IN ('web', 'android')", name="client_type_valid"
        ),
        sa.UniqueConstraint("token_hash", name="uq_sessions_token_hash"),
    )
    op.create_index("ix_sessions_user_expiry", "sessions", ["user_id", "expires_at"])
    op.create_index("ix_sessions_expiry", "sessions", ["expires_at"])

    op.create_table(
        "email_verifications",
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
        sa.Column("new_email", sa.String(320)),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True)),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint("token_hash", name="uq_email_verifications_token_hash"),
    )
    op.create_index(
        "ix_email_verifications_user", "email_verifications", ["user_id", "expires_at"]
    )

    op.create_table(
        "password_resets",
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
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True)),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint("token_hash", name="uq_password_resets_token_hash"),
    )
    op.create_index(
        "ix_password_resets_user", "password_resets", ["user_id", "expires_at"]
    )


def downgrade() -> None:
    op.drop_index("ix_password_resets_user", table_name="password_resets")
    op.drop_table("password_resets")
    op.drop_index("ix_email_verifications_user", table_name="email_verifications")
    op.drop_table("email_verifications")
    op.drop_index("ix_sessions_expiry", table_name="sessions")
    op.drop_index("ix_sessions_user_expiry", table_name="sessions")
    op.drop_table("sessions")
    op.execute("DROP TRIGGER IF EXISTS trg_user_subjects_limit ON user_subjects")
    op.execute("DROP FUNCTION IF EXISTS enforce_user_subjects_limit()")
    op.drop_index("ix_user_subjects_user_position", table_name="user_subjects")
    op.drop_table("user_subjects")
    op.drop_table("profiles")
    op.drop_index("ix_users_created", table_name="users")
    op.drop_index("ix_users_role_status", table_name="users")
    op.drop_table("users")
