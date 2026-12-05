from __future__ import annotations

from uuid import UUID

import pytest
from resource_helpers import register_verified, set_role
from sqlalchemy import select

from app.db import session_scope
from app.models import ModerationAction, User
from app.services import admin_users


def role_and_actions(user_id: str) -> tuple[str, list[str]]:
    with session_scope() as database_session:
        role = database_session.get(User, UUID(user_id)).role
        actions = list(database_session.scalars(select(ModerationAction.action)).all())
    return role, actions


def test_failed_audit_rolls_back_the_user_change(api, monkeypatch) -> None:
    admin_email = "atomic-admin@example.test"
    target_email = "atomic-target@example.test"
    admin = register_verified(api, admin_email)
    target = register_verified(api, target_email)
    set_role(admin_email, "admin")

    def unavailable(*args, **kwargs):
        raise RuntimeError("audit unavailable")

    monkeypatch.setattr(admin_users.admin_audit, "record", unavailable)
    with pytest.raises(RuntimeError, match="audit unavailable"):
        admin_users.update_user(UUID(admin), UUID(target), {"role": "moderator"})

    role, actions = role_and_actions(target)
    assert role == "student"
    assert "change_role" not in actions
