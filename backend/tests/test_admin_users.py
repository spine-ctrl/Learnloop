from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import pytest
from auth_helpers import as_user
from resource_helpers import DESCRIPTION, LINK, category_id
from sqlalchemy import select

from app.api.admin_users import bp as admin_users_bp
from app.core.security import generate_token, hash_token
from app.db import session_scope
from app.models import ModerationAction, Profile, Resource, Session, User

USER_FIELDS = {
    "id",
    "email",
    "display_name",
    "role",
    "status",
    "email_verified_at",
    "created_at",
    "published_count",
    "session_count",
}


def register(application, blueprint) -> None:
    if blueprint.name not in application.blueprints:
        apis = application.extensions["flask-smorest"]["apis"]
        next(iter(apis.values()))["ext_obj"].register_blueprint(blueprint)


@pytest.fixture()
def admin_api(clean_client):
    register(clean_client.application, admin_users_bp)

    def call(method: str, path: str, **kwargs):
        csrf = clean_client.get("/api/v1/auth/csrf").get_json()["data"]["csrf_token"]
        headers = dict(kwargs.pop("headers", {}))
        headers.setdefault("X-CSRF-Token", csrf)
        caller = getattr(clean_client, method.lower())
        return caller(path, headers=headers, **kwargs)

    return call


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def add_user(email: str, display_name: str, role: str = "student") -> str:
    with session_scope() as database_session:
        user = User(
            email=email,
            password_hash="test-only",
            role=role,
            status="active",
            email_verified_at=utcnow(),
        )
        database_session.add(user)
        database_session.flush()
        database_session.add(Profile(user_id=user.id, display_name=display_name))
        database_session.commit()
        return str(user.id)


def add_resource(
    owner_id: str, title: str, *, published: bool = True, deleted: bool = False
) -> str:
    with session_scope() as database_session:
        resource = Resource(
            owner_id=UUID(owner_id),
            category_id=UUID(category_id()),
            title=title,
            kind="link",
            external_url=LINK,
            description=DESCRIPTION,
            status="published" if published else "pending",
            published_at=utcnow() if published else None,
            deleted_at=utcnow() if deleted else None,
        )
        database_session.add(resource)
        database_session.commit()
        return str(resource.id)


def add_session(user_id: str, *, expired: bool, revoked: bool) -> None:
    expiry = utcnow() - timedelta(days=1) if expired else utcnow() + timedelta(days=1)
    with session_scope() as database_session:
        database_session.add(
            Session(
                user_id=UUID(user_id),
                token_hash=hash_token(generate_token()),
                client_type="android",
                expires_at=expiry,
                revoked_at=utcnow() if revoked else None,
            )
        )
        database_session.commit()


def audit_notes(action: str) -> list[str | None]:
    with session_scope() as database_session:
        rows = database_session.scalars(
            select(ModerationAction).where(ModerationAction.action == action)
        ).all()
        return [row.notes for row in rows]


def get(api, path: str, user_id: str):
    return api("GET", path, headers=as_user(user_id))


def patch(api, path: str, user_id: str, **payload):
    return api("PATCH", path, json=payload, headers=as_user(user_id))


def post(api, path: str, user_id: str):
    return api("POST", path, headers=as_user(user_id))


def test_user_list_filters_counts_and_roles(admin_api) -> None:
    admin = add_user("users-admin@example.test", "Admin A", "admin")
    moderator = add_user("users-moderator@example.test", "Moderator M", "moderator")
    student = add_user("users-student@example.test", "Study Hall")
    add_user("users-other@example.test", "Zoe")

    add_resource(student, "Published One")
    add_resource(student, "Published Two")
    add_resource(student, "Pending", published=False)
    add_resource(student, "Removed", deleted=True)
    as_user(student)
    as_user(student)
    add_session(student, expired=True, revoked=False)
    add_session(student, expired=False, revoked=True)

    base = "/api/v1/admin/users"
    response = get(admin_api, base, admin)
    assert response.status_code == 200, response.get_json()
    payload = response.get_json()
    assert payload["meta"] == {
        "page": 1,
        "page_size": 20,
        "total": 4,
        "total_pages": 1,
    }
    item = next(row for row in payload["data"] if row["id"] == student)
    assert set(item) == USER_FIELDS
    assert item["display_name"] == "Study Hall"
    assert item["published_count"] == 2
    assert item["session_count"] == 2
    assert get(admin_api, base, student).status_code == 403
    assert get(admin_api, base, moderator).status_code == 403

    by_name = get(admin_api, f"{base}?q=STUDY", admin).get_json()
    assert [row["id"] for row in by_name["data"]] == [student]
    by_email = get(admin_api, f"{base}?q=USERS-ADMIN@", admin).get_json()
    assert [row["id"] for row in by_email["data"]] == [admin]
    assert [
        row["id"]
        for row in get(admin_api, f"{base}?role=moderator", admin).get_json()["data"]
    ] == [moderator]
    assert (
        get(admin_api, f"{base}?status=active", admin).get_json()["meta"]["total"] == 4
    )
    assert (
        get(admin_api, f"{base}?role=admin&status=suspended", admin).get_json()["meta"][
            "total"
        ]
        == 0
    )
    assert (
        get(admin_api, f"{base}?page=2&page_size=2", admin).get_json()["meta"][
            "total_pages"
        ]
        == 2
    )

    for invalid in ("?role=owner", "?status=banned"):
        failure = get(admin_api, f"{base}{invalid}", admin)
        assert failure.status_code == 422, failure.get_json()
        assert failure.get_json()["errors"][0]["field"] in ("role", "status")


def test_admin_updates_role_status_and_audit(admin_api) -> None:
    admin = add_user("users-update-admin@example.test", "Admin", "admin")
    moderator = add_user(
        "users-update-moderator@example.test", "Moderator", "moderator"
    )
    student = add_user("users-update-student@example.test", "Student")
    target = add_user("users-update-target@example.test", "Target")
    base = "/api/v1/admin/users"

    response = patch(admin_api, f"{base}/{target}", admin, role="moderator")
    assert response.status_code == 200, response.get_json()
    item = response.get_json()["data"]
    assert set(item) == USER_FIELDS
    assert item["role"] == "moderator"
    assert audit_notes("change_role") == ["student -> moderator"]
    patch(admin_api, f"{base}/{target}", admin, role="moderator")
    assert len(audit_notes("change_role")) == 1

    response = patch(
        admin_api,
        f"{base}/{target}",
        admin,
        status="suspended",
        reason="Repeated spam",
    )
    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["status"] == "suspended"
    assert audit_notes("suspend_user") == ["suspended; reason=Repeated spam"]

    response = patch(
        admin_api, f"{base}/{target}", admin, status="active", reason="Appeal accepted"
    )
    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["status"] == "active"
    assert audit_notes("unsuspend_user") == ["active; reason=Appeal accepted"]

    with session_scope() as database_session:
        user = database_session.get(User, UUID(target))
        assert user is not None
        assert (user.role, user.status) == ("moderator", "active")

    assert patch(admin_api, f"{base}/{target}", admin).status_code == 422
    assert patch(admin_api, f"{base}/{target}", admin, role="owner").status_code == 422
    assert (
        patch(admin_api, f"{base}/{target}", admin, status="banned").status_code == 422
    )
    assert (
        patch(
            admin_api, f"{base}/{target}", admin, role="admin", reason="x" * 501
        ).status_code
        == 422
    )
    assert patch(admin_api, f"{base}/{uuid4()}", admin, role="admin").status_code == 404
    self_role = patch(admin_api, f"{base}/{admin}", admin, role="student")
    assert self_role.status_code == 422
    assert self_role.get_json()["errors"][0]["field"] == "role"
    self_status = patch(admin_api, f"{base}/{admin}", admin, status="suspended")
    assert self_status.status_code == 422
    assert self_status.get_json()["errors"][0]["field"] == "status"
    assert (
        patch(admin_api, f"{base}/{target}", moderator, role="student").status_code
        == 403
    )
    assert (
        patch(admin_api, f"{base}/{target}", student, role="student").status_code == 403
    )


def test_admin_sign_out_everywhere(admin_api) -> None:
    moderator = add_user(
        "users-revoke-moderator@example.test", "Moderator", "moderator"
    )
    student = add_user("users-revoke-student@example.test", "Student")
    target = add_user("users-revoke-target@example.test", "Target")
    admin = add_user("users-revoke-admin@example.test", "Admin", "admin")
    first = as_user(target)
    second = as_user(target)
    admin_headers = as_user(admin)

    assert admin_api("GET", "/api/v1/auth/me", headers=first).status_code == 200
    assert admin_api("GET", "/api/v1/auth/me", headers=second).status_code == 200

    path = f"/api/v1/admin/users/{target}/sign-out-everywhere"
    response = admin_api("POST", path, headers=admin_headers)
    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"] == {
        "message": "Sessions revoked.",
        "revoked": 2,
    }
    assert audit_notes("revoke_sessions") == ["revoked=2"]
    assert admin_api("GET", "/api/v1/auth/me", headers=first).status_code == 401
    assert admin_api("GET", "/api/v1/auth/me", headers=second).status_code == 401
    assert admin_api("GET", "/api/v1/auth/me", headers=admin_headers).status_code == 200

    again = admin_api("POST", path, headers=admin_headers)
    assert again.get_json()["data"]["revoked"] == 0
    assert (
        post(
            admin_api, f"/api/v1/admin/users/{uuid4()}/sign-out-everywhere", admin
        ).status_code
        == 404
    )
    for user in (moderator, student):
        denied = post(
            admin_api, f"/api/v1/admin/users/{target}/sign-out-everywhere", user
        )
        assert denied.status_code == 403
