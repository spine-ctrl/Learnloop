from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from auth_helpers import as_user
from flask_smorest import Api
from resource_helpers import published_link, register_verified, set_role
from sqlalchemy import func, select

from app.api.announcements import bp as announcements_bp
from app.api.feedback import bp as feedback_bp
from app.db import session_scope
from app.models import Announcement, ModerationAction


def register_missing_blueprints(app) -> None:
    api = app.extensions.get("flask-smorest", {}).get("apis", {}).get("")
    if api is None:
        return
    ext = api.get("ext_obj")
    if not isinstance(ext, Api):
        return
    for blueprint in (announcements_bp, feedback_bp):
        if blueprint.name not in app.blueprints:
            ext.register_blueprint(blueprint)


@pytest.fixture(autouse=True)
def blueprints(clean_client) -> None:
    register_missing_blueprints(clean_client.application)


def add_announcement(
    title: str,
    audience: str = "all",
    status: str = "live",
    publish_at: datetime | None = None,
    expires_at: datetime | None = None,
) -> str:
    identifier = uuid4()
    moment = publish_at or datetime.now(timezone.utc) - timedelta(minutes=5)
    with session_scope() as database_session:
        database_session.add(
            Announcement(
                id=identifier,
                title=title,
                body=f"Body for {title}",
                audience=audience,
                status=status,
                publish_at=moment,
                expires_at=expires_at,
            )
        )
        database_session.commit()
    return str(identifier)


def announcement_count() -> int:
    with session_scope() as database_session:
        return int(
            database_session.scalar(select(func.count()).select_from(Announcement)) or 0
        )


def audit_count() -> int:
    with session_scope() as database_session:
        return int(
            database_session.scalar(
                select(func.count())
                .select_from(ModerationAction)
                .where(ModerationAction.action == "announcement")
            )
            or 0
        )


def titles(response) -> set[str]:
    return {item["title"] for item in response.get_json()["data"]}


def test_public_announcements_respect_status_and_audience(api) -> None:
    now = datetime.now(timezone.utc)
    add_announcement("Everyone", "all", publish_at=now - timedelta(minutes=1))
    add_announcement("Students", "students", publish_at=now - timedelta(minutes=2))
    add_announcement(
        "Contributors", "contributors", publish_at=now - timedelta(minutes=3)
    )
    add_announcement("Moderators", "moderators", publish_at=now - timedelta(minutes=4))
    add_announcement("Draft", "all", status="draft")
    add_announcement(
        "Not yet", "all", status="live", publish_at=now + timedelta(hours=1)
    )
    add_announcement(
        "Expired", "all", status="live", expires_at=now - timedelta(minutes=1)
    )
    add_announcement("Done", "all", status="expired")

    guest = api("GET", "/api/v1/announcements")
    assert guest.status_code == 200, guest.get_json()
    assert titles(guest) == {"Everyone"}
    assert guest.get_json()["meta"]["total"] == 1

    student_id = register_verified(api, "ann-student@example.test")
    student = {"Authorization": as_user(student_id)["Authorization"]}
    assert titles(api("GET", "/api/v1/announcements", headers=student)) == {
        "Everyone",
        "Students",
    }

    published_link(api, "Student contribution")
    assert titles(api("GET", "/api/v1/announcements", headers=student)) == {
        "Everyone",
        "Students",
        "Contributors",
    }

    staff_id = register_verified(api, "ann-moderator@example.test")
    set_role("ann-moderator@example.test", "moderator")
    staff = {"Authorization": as_user(staff_id)["Authorization"]}
    assert titles(api("GET", "/api/v1/announcements", headers=staff)) == {
        "Everyone",
        "Students",
        "Contributors",
        "Moderators",
    }


def test_public_announcements_order_by_publish_time_with_nulls_last(api) -> None:
    now = datetime.now(timezone.utc)
    add_announcement("Newer", publish_at=now - timedelta(minutes=1))
    add_announcement("Older", publish_at=now - timedelta(hours=2))
    with session_scope() as database_session:
        database_session.add(
            Announcement(
                title="Unscheduled",
                body="Available now",
                audience="all",
                status="live",
            )
        )
        database_session.commit()

    payload = api("GET", "/api/v1/announcements").get_json()
    assert [item["title"] for item in payload["data"]] == [
        "Newer",
        "Older",
        "Unscheduled",
    ]


def test_admin_crud_writes_one_audit_row_per_action(api) -> None:
    admin_id = register_verified(api, "ann-admin@example.test")
    set_role("ann-admin@example.test", "admin")
    headers = as_user(admin_id)

    created = api(
        "POST",
        "/api/v1/admin/announcements",
        headers=headers,
        json={
            "title": "Scheduled maintenance",
            "body": "The library is briefly unavailable.",
            "audience": "students",
            "status": "scheduled",
            "publish_at": (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=2)).isoformat(),
        },
    )
    assert created.status_code == 201, created.get_json()
    data = created.get_json()["data"]
    assert data["status"] == "scheduled"
    assert data["created_by"] == admin_id
    assert data["publish_at"] is not None

    listing = api("GET", "/api/v1/admin/announcements", headers=headers)
    assert listing.status_code == 200
    assert listing.get_json()["meta"]["total"] == 1

    published = api(
        "PATCH",
        f"/api/v1/admin/announcements/{data['id']}",
        headers=headers,
        json={"status": "live", "publish_at": None},
    )
    assert published.status_code == 200, published.get_json()
    live = published.get_json()["data"]
    assert live["status"] == "live"
    assert datetime.fromisoformat(live["publish_at"]) <= datetime.now(timezone.utc)
    assert audit_count() == 2

    staff_id = register_verified(api, "ann-staff@example.test")
    set_role("ann-staff@example.test", "moderator")
    staff_headers = as_user(staff_id)
    assert titles(api("GET", "/api/v1/announcements", headers=staff_headers)) == {
        "Scheduled maintenance"
    }

    removed = api(
        "DELETE",
        f"/api/v1/admin/announcements/{data['id']}",
        headers=headers,
    )
    assert removed.status_code == 200, removed.get_json()
    assert removed.get_json()["data"] == {"message": "Announcement deleted."}
    assert announcement_count() == 0
    assert audit_count() == 3
    assert (
        api("GET", "/api/v1/admin/announcements", headers=headers).get_json()["meta"][
            "total"
        ]
        == 0
    )


def test_announcement_validation_rejects_bad_payloads(api) -> None:
    admin_id = register_verified(api, "ann-validator@example.test")
    set_role("ann-validator@example.test", "admin")
    headers = as_user(admin_id)
    now = datetime.now(timezone.utc)

    cases = [
        {"title": "   ", "body": "Valid body"},
        {"title": "Valid", "body": "x" * 5001},
        {"title": "Valid", "body": "Valid body", "audience": "teachers"},
        {"title": "Valid", "body": "Valid body", "status": "live"},
        {
            "title": "Valid",
            "body": "Valid body",
            "status": "scheduled",
            "publish_at": (now - timedelta(hours=1)).isoformat(),
        },
        {
            "title": "Valid",
            "body": "Valid body",
            "publish_at": (now + timedelta(hours=2)).isoformat(),
            "expires_at": (now + timedelta(hours=1)).isoformat(),
        },
    ]
    for payload in cases:
        response = api(
            "POST", "/api/v1/admin/announcements", headers=headers, json=payload
        )
        assert response.status_code == 422, response.get_json()
        assert response.get_json()["code"] == "VALIDATION_FAILED"

    assert announcement_count() == 0
    assert audit_count() == 0


def test_announcement_admin_routes_reject_non_admins(api) -> None:
    user_id = register_verified(api, "ann-guard@example.test")
    headers = as_user(user_id)

    def denied() -> None:
        assert (
            api("GET", "/api/v1/admin/announcements", headers=headers).status_code
            == 403
        )
        assert (
            api(
                "POST",
                "/api/v1/admin/announcements",
                headers=headers,
                json={"title": "No", "body": "Not allowed"},
            ).status_code
            == 403
        )

    denied()
    set_role("ann-guard@example.test", "moderator")
    denied()


def test_announcement_missing_id_returns_404(api) -> None:
    admin_id = register_verified(api, "ann-missing@example.test")
    set_role("ann-missing@example.test", "admin")
    headers = as_user(admin_id)
    missing = uuid4()

    patched = api(
        "PATCH",
        f"/api/v1/admin/announcements/{missing}",
        headers=headers,
        json={"title": "No such announcement"},
    )
    assert patched.status_code == 404, patched.get_json()
    deleted = api("DELETE", f"/api/v1/admin/announcements/{missing}", headers=headers)
    assert deleted.status_code == 404, deleted.get_json()
    assert audit_count() == 0
