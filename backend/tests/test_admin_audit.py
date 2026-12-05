from __future__ import annotations

from auth_helpers import as_user
from resource_helpers import register_verified, set_role
from sqlalchemy import func, select

from app.db import session_scope
from app.models import ModerationAction
from app.services import admin_audit


def get(api, path: str, user_id: str):
    return api("GET", path, headers=as_user(user_id))


def count_actions(action: str) -> int:
    with session_scope() as database_session:
        return int(
            database_session.scalar(
                select(func.count())
                .select_from(ModerationAction)
                .where(ModerationAction.action == action)
            )
            or 0
        )


def test_audit_lists_actions_with_filters_and_pagination(api) -> None:
    admin = register_verified(api, "audit-admin@example.test")
    moderator = register_verified(api, "audit-moderator@example.test")
    student = register_verified(api, "audit-student@example.test")
    set_role("audit-admin@example.test", "admin")
    set_role("audit-moderator@example.test", "moderator")

    admin_audit.record(admin, "change_role", "student -> moderator")
    admin_audit.record(moderator, "category", "reordered categories")
    admin_audit.record(admin, "announcement", "published: Welcome")

    assert get(api, "/api/v1/admin/audit", student).status_code == 403
    assert get(api, "/api/v1/admin/audit", moderator).status_code == 403

    response = get(api, "/api/v1/admin/audit", admin)
    assert response.status_code == 200, response.get_json()
    payload = response.get_json()
    assert payload["meta"]["total"] == 3
    assert [item["action"] for item in payload["data"]] == [
        "announcement",
        "category",
        "change_role",
    ]
    assert payload["data"][0]["moderator_display_name"] == "Aisha"

    filtered = get(api, "/api/v1/admin/audit?action=change_role", admin).get_json()
    assert filtered["meta"]["total"] == 1
    assert filtered["data"][0]["notes"] == "student -> moderator"

    by_moderator = get(
        api, f"/api/v1/admin/audit?moderator_id={moderator}", admin
    ).get_json()
    assert by_moderator["meta"]["total"] == 1
    assert by_moderator["data"][0]["action"] == "category"

    paged = get(api, "/api/v1/admin/audit?page=2&page_size=2", admin).get_json()
    assert paged["meta"]["total_pages"] == 2
    assert len(paged["data"]) == 1

    assert get(api, "/api/v1/admin/audit?action=unknown", admin).status_code == 422
    assert get(api, "/api/v1/admin/audit?moderator_id=nope", admin).status_code == 422


def test_new_admin_actions_are_accepted_by_the_database(api) -> None:
    admin = register_verified(api, "audit-values@example.test")
    set_role("audit-values@example.test", "admin")

    for action in ("change_role", "revoke_sessions", "announcement", "category"):
        admin_audit.record(admin, action, f"note for {action}")

    for action in ("change_role", "revoke_sessions", "announcement", "category"):
        assert count_actions(action) == 1

    assert (
        get(api, "/api/v1/admin/audit?page_size=50", admin).get_json()["meta"]["total"]
        == 4
    )
