from __future__ import annotations

from sqlalchemy import select

from app.db import session_scope
from app.models import Category, User

PASSWORD = "Password123!"


def register(api, email: str) -> None:
    response = api(
        "POST",
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD, "display_name": "Student"},
    )
    assert response.status_code == 201


def promote(email: str, role: str) -> None:
    with session_scope() as database_session:
        user = database_session.scalars(select(User).where(User.email == email)).one()
        user.role = role
        database_session.commit()


def category_ids() -> list[str]:
    with session_scope() as database_session:
        rows = database_session.scalars(
            select(Category).order_by(Category.sort_order).limit(4)
        ).all()
        return [str(row.id) for row in rows]


def bearer_token(api, email: str) -> str:
    response = api(
        "POST", "/api/v1/auth/token", json={"email": email, "password": PASSWORD}
    )
    assert response.status_code == 200
    return response.get_json()["data"]["access_token"]


def test_profile_update_appears_in_me(api) -> None:
    register(api, "profile@example.test")
    response = api(
        "PATCH",
        "/api/v1/auth/me",
        json={
            "display_name": "Ravi",
            "grade": 10,
            "language": "en",
            "board": "CBSE",
            "locality": "Pune",
            "school": "Central School",
        },
    )

    assert response.status_code == 200
    me = api("GET", "/api/v1/auth/me").get_json()["data"]
    assert me["profile"]["display_name"] == "Ravi"
    assert me["profile"]["grade"] == 10
    assert me["onboarding_complete"] is False


def test_subjects_are_capped_at_three(api) -> None:
    register(api, "subjects@example.test")
    api("PATCH", "/api/v1/auth/me", json={"grade": 10})
    ids = category_ids()

    updated = api("PUT", "/api/v1/auth/me/subjects", json={"category_ids": ids[:3]})
    assert updated.status_code == 200
    me = api("GET", "/api/v1/auth/me").get_json()["data"]
    assert [str(item["id"]) for item in me["subjects"]] == ids[:3]
    assert me["onboarding_complete"] is True

    rejected = api(
        "PUT",
        "/api/v1/auth/me/subjects",
        json={"category_ids": ids},
    )
    assert rejected.status_code == 422


def test_sessions_can_be_listed_and_revoked(api, clean_client) -> None:
    register(api, "sessions@example.test")
    android_token = bearer_token(api, "sessions@example.test")

    listed = api("GET", "/api/v1/auth/sessions")
    assert listed.status_code == 200
    records = listed.get_json()["data"]
    assert len(records) == 2
    other = next(record for record in records if not record["current"])

    revoked = api("DELETE", f"/api/v1/auth/sessions/{other['id']}")
    assert revoked.status_code == 200
    blocked = clean_client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {android_token}"}
    )
    assert blocked.status_code == 401


def test_revoke_all_keeps_current_session(api, clean_client) -> None:
    register(api, "revoke@example.test")
    android_token = bearer_token(api, "revoke@example.test")

    response = api("POST", "/api/v1/auth/sessions/revoke-all")
    assert response.status_code == 200
    assert api("GET", "/api/v1/auth/me").status_code == 200
    blocked = clean_client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {android_token}"}
    )
    assert blocked.status_code == 401


def test_data_export_hides_secrets(api) -> None:
    register(api, "export@example.test")
    response = api("GET", "/api/v1/auth/export")

    assert response.status_code == 200
    text = response.get_data(as_text=True)
    assert "password_hash" not in text
    assert "token_hash" not in text
    assert "export@example.test" in text


def test_delete_account_anonymises_and_revokes(api) -> None:
    register(api, "delete@example.test")
    response = api("DELETE", "/api/v1/auth/account")

    assert response.status_code == 200
    assert api("GET", "/api/v1/auth/me").status_code == 401
    with session_scope() as database_session:
        user = database_session.scalars(
            select(User).where(User.email.like("deleted-%@example.invalid"))
        ).one()
        assert user.deleted_at is not None
        assert user.status == "suspended"


def test_admin_can_suspend_and_unsuspend(api, clean_client) -> None:
    register(api, "admin@example.test")
    register(api, "student2@example.test")
    promote("admin@example.test", "admin")
    admin_token = bearer_token(api, "admin@example.test")
    student_token = bearer_token(api, "student2@example.test")
    headers = {"Authorization": f"Bearer {admin_token}"}

    with session_scope() as database_session:
        target = database_session.scalars(
            select(User).where(User.email == "student2@example.test")
        ).one()
        target_id = str(target.id)

    suspended = clean_client.patch(
        f"/api/v1/admin/users/{target_id}/status",
        json={"status": "suspended"},
        headers=headers,
    )
    assert suspended.status_code == 200
    blocked = clean_client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {student_token}"}
    )
    assert blocked.status_code == 403

    restored = clean_client.patch(
        f"/api/v1/admin/users/{target_id}/status",
        json={"status": "active"},
        headers=headers,
    )
    assert restored.status_code == 200
    allowed = clean_client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {student_token}"}
    )
    assert allowed.status_code == 200


def test_moderator_cannot_change_user_status(api, clean_client) -> None:
    register(api, "moderator@example.test")
    promote("moderator@example.test", "moderator")
    token = bearer_token(api, "moderator@example.test")

    response = clean_client.patch(
        "/api/v1/admin/users/00000000-0000-0000-0000-000000000000/status",
        json={"status": "suspended"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert response.get_json()["code"] == "FORBIDDEN"
