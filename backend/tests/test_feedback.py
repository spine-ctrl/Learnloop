from __future__ import annotations

from uuid import UUID, uuid4

import pytest
from auth_helpers import as_user
from resource_helpers import register_verified, set_role
from sqlalchemy import select
from test_announcements import register_missing_blueprints

from app.db import session_scope
from app.models import FeedbackMessage, Profile, User


@pytest.fixture(autouse=True)
def blueprints(clean_client) -> None:
    register_missing_blueprints(clean_client.application)


def add_feedback(
    type: str = "idea",
    status: str = "new",
    user_id: str | None = None,
    message: str = "A useful suggestion",
) -> str:
    identifier = uuid4()
    with session_scope() as database_session:
        database_session.add(
            FeedbackMessage(
                id=identifier,
                user_id=UUID(user_id) if user_id else None,
                page="/me/dashboard",
                type=type,
                message=message,
                contact_email="reader@example.test",
                status=status,
            )
        )
        database_session.commit()
    return str(identifier)


def find_message(api, message_id: str, headers: dict) -> dict:
    payload = api("GET", "/api/v1/admin/feedback", headers=headers).get_json()
    return next(item for item in payload["data"] if item["id"] == message_id)


def test_public_and_authenticated_submission(api) -> None:
    response = api(
        "POST",
        "/api/v1/feedback",
        json={
            "type": "problem",
            "message": "The download button does nothing.",
            "page": "/resources/abc",
            "contact_email": "reader@example.test",
        },
    )
    assert response.status_code == 201, response.get_json()
    data = response.get_json()["data"]
    assert set(data) == {"id", "type", "status", "created_at"}
    assert data["type"] == "problem"
    assert data["status"] == "new"

    with session_scope() as database_session:
        row = database_session.get(FeedbackMessage, UUID(data["id"]))
        assert row is not None
        assert row.user_id is None
        assert row.page == "/resources/abc"
        assert row.contact_email == "reader@example.test"

    user_id = register_verified(api, "feedback-author@example.test")
    authenticated = api(
        "POST",
        "/api/v1/feedback",
        headers=as_user(user_id),
        json={"type": "praise", "message": "The dashboard is clear."},
    )
    assert authenticated.status_code == 201, authenticated.get_json()
    with session_scope() as database_session:
        row = database_session.get(
            FeedbackMessage, UUID(authenticated.get_json()["data"]["id"])
        )
        assert row is not None
        assert str(row.user_id) == user_id


def test_feedback_submission_validation_and_daily_limit(api) -> None:
    invalid = api("POST", "/api/v1/feedback", json={"type": "idea", "message": "  "})
    assert invalid.status_code == 422, invalid.get_json()
    invalid_type = api(
        "POST", "/api/v1/feedback", json={"type": "unknown", "message": "Hello"}
    )
    assert invalid_type.status_code == 422
    invalid_email = api(
        "POST",
        "/api/v1/feedback",
        json={"type": "idea", "message": "Hello", "contact_email": "not-an-email"},
    )
    assert invalid_email.status_code == 422

    for index in range(10):
        response = api(
            "POST",
            "/api/v1/feedback",
            json={"type": "idea", "message": f"Suggestion {index}"},
        )
        assert response.status_code == 201, response.get_json()
    limited = api("POST", "/api/v1/feedback", json={"type": "idea", "message": "More"})
    assert limited.status_code == 429, limited.get_json()
    assert limited.get_json()["code"] == "RATE_LIMITED"

    user_id = register_verified(api, "feedback-limited@example.test")
    authenticated = api(
        "POST",
        "/api/v1/feedback",
        headers=as_user(user_id),
        json={"type": "idea", "message": "A different rate key"},
    )
    assert authenticated.status_code == 201, authenticated.get_json()


def test_feedback_inbox_filters_and_transition_rules(api) -> None:
    moderator_id = register_verified(api, "feedback-moderator@example.test")
    set_role("feedback-moderator@example.test", "moderator")
    headers = as_user(moderator_id)

    idea_id = add_feedback("idea", "new", message="Add a dark mode later")
    add_feedback("problem", "new", message="A broken link")
    add_feedback("praise", "read", message="Thanks")
    add_feedback("idea", "done", message="Already handled")

    filtered = api(
        "GET", "/api/v1/admin/feedback?type=idea&status=new", headers=headers
    )
    assert filtered.status_code == 200, filtered.get_json()
    assert [item["id"] for item in filtered.get_json()["data"]] == [idea_id]
    assert filtered.get_json()["meta"]["total"] == 1
    assert (
        api("GET", "/api/v1/admin/feedback?type=nope", headers=headers).status_code
        == 422
    )
    assert (
        api("GET", "/api/v1/admin/feedback?status=nope", headers=headers).status_code
        == 422
    )

    assert (
        api(
            "PATCH",
            f"/api/v1/admin/feedback/{idea_id}",
            headers=headers,
            json={"status": "read"},
        ).status_code
        == 200
    )
    assert find_message(api, idea_id, headers)["status"] == "read"
    assert (
        api(
            "PATCH",
            f"/api/v1/admin/feedback/{idea_id}",
            headers=headers,
            json={"status": "done"},
        ).status_code
        == 200
    )
    assert find_message(api, idea_id, headers)["status"] == "done"
    terminal = api(
        "PATCH",
        f"/api/v1/admin/feedback/{idea_id}",
        headers=headers,
        json={"status": "read"},
    )
    assert terminal.status_code == 409, terminal.get_json()
    missing = api(
        "PATCH",
        f"/api/v1/admin/feedback/{uuid4()}",
        headers=headers,
        json={"status": "read"},
    )
    assert missing.status_code == 404, missing.get_json()


def test_feedback_access_and_display_name_fallback(api) -> None:
    user_id = register_verified(api, "feedback-name@example.test")
    student_headers = as_user(user_id)
    with session_scope() as database_session:
        profile = database_session.get(Profile, UUID(user_id))
        assert profile is not None
        profile.display_name = ""
        database_session.commit()

    guest_id = add_feedback("idea", "new")
    submitted = api(
        "POST",
        "/api/v1/feedback",
        headers=student_headers,
        json={"type": "praise", "message": "Nice work"},
    )
    assert submitted.status_code == 201, submitted.get_json()
    user_message_id = submitted.get_json()["data"]["id"]

    assert (
        api("GET", "/api/v1/admin/feedback", headers=student_headers).status_code == 403
    )
    set_role("feedback-name@example.test", "moderator")
    moderator_headers = as_user(user_id)
    assert find_message(api, guest_id, moderator_headers)["display_name"] == "Guest"
    assert (
        find_message(api, user_message_id, moderator_headers)["display_name"]
        == "feedback-name"
    )
    with session_scope() as database_session:
        assert (
            database_session.scalar(select(User.email).where(User.id == UUID(user_id)))
            == "feedback-name@example.test"
        )
