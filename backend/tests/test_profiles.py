from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID, uuid4

import pytest
from resource_helpers import add_link, category_id, published_link, register_verified

from app.api.profiles import profiles_bp
from app.db import session_scope
from app.models import User


@pytest.fixture(autouse=True)
def enable_profiles(clean_client):
    application = clean_client.application
    if profiles_bp.name not in application.blueprints:
        application.register_blueprint(profiles_bp)


def soft_delete(user_id: str) -> None:
    with session_scope() as database_session:
        user = database_session.get(User, UUID(user_id))
        assert user is not None
        user.deleted_at = datetime.now(timezone.utc)
        database_session.commit()


def test_public_profile_has_only_public_fields(api, clean_client) -> None:
    user_id = register_verified(api, "profile-owner@example.test")
    published_link(api, "Profile Resource")
    add_link(api, title="Pending Profile Resource")
    response = api(
        "PUT", "/api/v1/auth/me/subjects", json={"category_ids": [category_id()]}
    )
    assert response.status_code == 200, response.get_json()

    result = clean_client.get(f"/api/v1/users/{user_id}")
    assert result.status_code == 200, result.get_json()
    profile = result.get_json()["data"]
    assert set(profile) == {
        "id",
        "display_name",
        "bio",
        "grade",
        "avatar_tint",
        "main_subject",
        "published_count",
        "joined_at",
    }
    assert profile["id"] == user_id
    assert profile["display_name"] == "Aisha"
    assert profile["main_subject"] == "Science"
    assert profile["published_count"] == 1
    assert profile["joined_at"]
    body = result.get_data(as_text=True)
    assert "email" not in body
    assert "password" not in body
    assert "status" not in body


def test_profile_returns_404_for_missing_and_deleted_users(api, clean_client) -> None:
    user_id = register_verified(api, "deleted-profile@example.test")
    assert clean_client.get(f"/api/v1/users/{uuid4()}").status_code == 404

    soft_delete(user_id)
    assert clean_client.get(f"/api/v1/users/{user_id}").status_code == 404
    assert clean_client.get(f"/api/v1/users/{user_id}/resources").status_code == 404


def test_user_resources_are_public_published_and_paginated(api, clean_client) -> None:
    owner_id = register_verified(api, "resource-owner@example.test")
    first = published_link(api, "First Public Resource")
    second = published_link(api, "Second Public Resource")
    add_link(api, title="Hidden Pending Resource")

    first_page = clean_client.get(
        f"/api/v1/users/{owner_id}/resources?page=1&page_size=1"
    )
    assert first_page.status_code == 200, first_page.get_json()
    body = first_page.get_json()
    assert body["meta"] == {
        "page": 1,
        "page_size": 1,
        "total": 2,
        "total_pages": 2,
    }
    assert len(body["data"]) == 1
    assert body["data"][0]["id"] == second["id"]
    assert body["data"][0]["title"] == "Second Public Resource"
    assert body["data"][0]["category"]["name"] == "Science"
    assert body["data"][0]["status"] == "published"
    assert "email" not in first_page.get_data(as_text=True)

    second_page = clean_client.get(
        f"/api/v1/users/{owner_id}/resources?page=2&page_size=1"
    ).get_json()
    assert [item["id"] for item in second_page["data"]] == [first["id"]]
    assert all(item["status"] == "published" for item in second_page["data"])

    assert clean_client.get(f"/api/v1/users/{uuid4()}/resources").status_code == 404
    assert (
        clean_client.get(f"/api/v1/users/{owner_id}/resources?page=0").status_code
        == 422
    )


def test_top_contributors_is_public_limited_and_validated(api, clean_client) -> None:
    first = register_verified(api, "top-first@example.test")
    published_link(api, "Top Contributor One")
    second = register_verified(api, "top-second@example.test")
    published_link(api, "Top Contributor Two")
    register_verified(api, "top-pending@example.test")
    add_link(api, title="Pending Contribution")

    response = clean_client.get("/api/v1/contributors/top?limit=5")
    assert response.status_code == 200, response.get_json()
    body = response.get_json()
    assert len(body["data"]) == 2
    assert {item["user_id"] for item in body["data"]} == {first, second}
    assert body["meta"]["page_size"] == 5
    assert set(body["data"][0]) == {
        "user_id",
        "display_name",
        "main_subject",
        "grade",
        "shared",
    }
    assert all(item["shared"] == 1 for item in body["data"])

    single = clean_client.get("/api/v1/contributors/top?limit=1").get_json()
    assert len(single["data"]) == 1

    for value in ("0", "21", "many", "-1"):
        invalid = clean_client.get(f"/api/v1/contributors/top?limit={value}")
        assert invalid.status_code == 422
        assert invalid.get_json()["errors"][0]["field"] == "limit"
