"""Extend the moderation action audit values for B6 admin actions.

Revision ID: b6a01
Revises: b1a07
Create Date: 2026-11-28
"""

from __future__ import annotations

from alembic import op

revision = "b6a01"
down_revision = "b1a07"
branch_labels = None
depends_on = None

OLD_ACTIONS = (
    "approve",
    "reject",
    "request_changes",
    "hide",
    "remove",
    "restore",
    "hide_comment",
    "remove_comment",
    "dismiss_report",
    "suspend_user",
    "unsuspend_user",
    "merge_tag",
)
NEW_ACTIONS = (
    *OLD_ACTIONS,
    "change_role",
    "revoke_sessions",
    "announcement",
    "category",
)
CONSTRAINT = "action_valid"


def expression(actions: tuple[str, ...]) -> str:
    values = ", ".join(f"'{action}'" for action in actions)
    return f"action IN ({values})"


def replace_constraint(actions: tuple[str, ...]) -> None:
    for name in (CONSTRAINT, "ck_moderation_actions_action_valid"):
        op.execute(f"ALTER TABLE moderation_actions DROP CONSTRAINT IF EXISTS {name}")
    op.execute(
        f"ALTER TABLE moderation_actions ADD CONSTRAINT {CONSTRAINT} "
        f"CHECK ({expression(actions)})"
    )


def upgrade() -> None:
    replace_constraint(NEW_ACTIONS)


def downgrade() -> None:
    removed = ", ".join(
        f"'{action}'" for action in NEW_ACTIONS if action not in OLD_ACTIONS
    )
    op.execute(f"DELETE FROM moderation_actions WHERE action IN ({removed})")
    replace_constraint(OLD_ACTIONS)
