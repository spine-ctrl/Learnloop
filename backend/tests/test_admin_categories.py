from __future__ import annotations

from uuid import uuid4

import pytest
from auth_helpers import as_user
from resource_helpers import category_id, published_link, register_verified, set_role
from sqlalchemy import select

from app.api.admin_categories import admin_categories_bp
from app.db import session_scope
from app.models import Category, ModerationAction


@pytest.fixture(autouse=True)
def enable_admin_categories(clean_client):
    application = clean_client.application
    if admin_categories_bp.name not in application.blueprints:
        application.register_blueprint(admin_categories_bp)


@pytest.fixture()
def admin_headers(api):
    user_id = register_verified(api, "categories-admin@example.test")
    set_role("categories-admin@example.test", "admin")
    return as_user(user_id)


def audit_notes() -> list[str]:
    with session_scope() as database_session:
        return list(
            database_session.scalars(
                select(ModerationAction.notes).where(
                    ModerationAction.action == "category"
                )
            ).all()
        )


def category_by_slug(slug: str) -> Category | None:
    with session_scope() as database_session:
        return database_session.scalars(
            select(Category).where(Category.slug == slug)
        ).one_or_none()


def test_admin_can_create_list_and_edit_category(api, admin_headers) -> None:
    created = api(
        "POST",
        "/api/v1/admin/categories",
        headers=admin_headers,
        json={
            "name": "Astronomy & Space!",
            "description": "Stars and planets.",
            "icon": "star",
            "tint": "peach",
            "sort_order": 9,
            "active": False,
        },
    )
    assert created.status_code == 201, created.get_json()
    record = created.get_json()["data"]
    assert record["slug"] == "astronomy-space"
    assert record["tint"] == "peach"
    assert record["sort_order"] == 9
    assert record["active"] is False
    assert record["published_count"] == 0

    listing = api("GET", "/api/v1/admin/categories", headers=admin_headers)
    assert listing.status_code == 200
    payload = listing.get_json()
    assert payload["meta"]["total"] == 9
    listed = next(item for item in payload["data"] if item["id"] == record["id"])
    assert listed["active"] is False
    assert listed["published_count"] == 0

    renamed = api(
        "PATCH",
        f"/api/v1/admin/categories/{record['id']}",
        headers=admin_headers,
        json={"name": "Science", "tint": "sky", "active": True},
    )
    assert renamed.status_code == 200, renamed.get_json()
    updated = renamed.get_json()["data"]
    assert updated["name"] == "Science"
    assert updated["slug"] == "astronomy-space"
    assert updated["tint"] == "sky"
    assert updated["active"] is True

    notes = audit_notes()
    assert len(notes) == 2
    assert "created: Astronomy & Space!" in notes[0]
    assert "updated" in notes[1] and "name=" in notes[1]


def test_reorder_sets_every_sort_order_and_audits_once(api, admin_headers) -> None:
    listing = api("GET", "/api/v1/admin/categories", headers=admin_headers).get_json()
    ids = [item["id"] for item in listing["data"]]
    expected = ids[::-1]

    response = api(
        "PUT",
        "/api/v1/admin/categories/order",
        headers=admin_headers,
        json={"ids": expected},
    )
    assert response.status_code == 200, response.get_json()
    body = response.get_json()
    assert [item["id"] for item in body["data"]] == expected
    assert [item["sort_order"] for item in body["data"]] == list(range(len(ids)))

    with session_scope() as database_session:
        stored = {
            str(row.id): row.sort_order
            for row in database_session.scalars(select(Category)).all()
        }
    assert all(
        stored[category_id] == index for index, category_id in enumerate(expected)
    )
    assert audit_notes() == ["reordered categories"]


def test_delete_unused_category_but_conflict_for_used_ones(api, admin_headers) -> None:
    created = api(
        "POST",
        "/api/v1/admin/categories",
        headers=admin_headers,
        json={"name": "Unused Topic", "tint": "mint"},
    ).get_json()["data"]

    deleted = api(
        "DELETE",
        f"/api/v1/admin/categories/{created['id']}",
        headers=admin_headers,
    )
    assert deleted.status_code == 200
    assert category_by_slug("unused-topic") is None
    assert audit_notes()[-1] == "deleted: Unused Topic"
    assert len(audit_notes()) == 2

    register_verified(api, "category-owner@example.test")
    published_link(api, "Resource in science")
    response = api(
        "DELETE",
        f"/api/v1/admin/categories/{category_id()}",
        headers=admin_headers,
    )
    assert response.status_code == 409
    assert response.get_json()["code"] == "CONFLICT"
    assert len(audit_notes()) == 2

    subject_category = api(
        "POST",
        "/api/v1/admin/categories",
        headers=admin_headers,
        json={"name": "Subject Topic", "tint": "lilac"},
    ).get_json()["data"]
    chosen = api(
        "PUT",
        "/api/v1/auth/me/subjects",
        json={"category_ids": [subject_category["id"]]},
    )
    assert chosen.status_code == 200, chosen.get_json()
    response = api(
        "DELETE",
        f"/api/v1/admin/categories/{subject_category['id']}",
        headers=admin_headers,
    )
    assert response.status_code == 409
    assert len(audit_notes()) == 3


def test_create_validation_and_slug_conflict(api, admin_headers) -> None:
    invalid_tint = api(
        "POST",
        "/api/v1/admin/categories",
        headers=admin_headers,
        json={"name": "New Topic", "tint": "navy"},
    )
    assert invalid_tint.status_code == 422
    assert invalid_tint.get_json()["errors"][0]["field"] == "tint"

    blank = api(
        "POST",
        "/api/v1/admin/categories",
        headers=admin_headers,
        json={"name": "   ", "tint": "sky"},
    )
    assert blank.status_code == 422

    conflict = api(
        "POST",
        "/api/v1/admin/categories",
        headers=admin_headers,
        json={"name": "Science", "tint": "sky"},
    )
    assert conflict.status_code == 409
    assert conflict.get_json()["code"] == "CONFLICT"
    assert audit_notes() == []


def test_order_validation_rejects_duplicate_missing_and_unknown_ids(
    api, admin_headers
) -> None:
    listing = api("GET", "/api/v1/admin/categories", headers=admin_headers).get_json()
    ids = [item["id"] for item in listing["data"]]

    duplicate = api(
        "PUT",
        "/api/v1/admin/categories/order",
        headers=admin_headers,
        json={"ids": ids + [ids[0]]},
    )
    assert duplicate.status_code == 422
    assert duplicate.get_json()["errors"][0]["field"] == "ids"

    missing = api(
        "PUT",
        "/api/v1/admin/categories/order",
        headers=admin_headers,
        json={"ids": ids[:-1]},
    )
    assert missing.status_code == 422

    unknown = api(
        "PUT",
        "/api/v1/admin/categories/order",
        headers=admin_headers,
        json={
            "ids": [
                str(uuid4()) if index == 0 else value for index, value in enumerate(ids)
            ]
        },
    )
    assert unknown.status_code == 422

    malformed = api(
        "PUT",
        "/api/v1/admin/categories/order",
        headers=admin_headers,
        json={"ids": ["not-a-uuid", *ids[1:]]},
    )
    assert malformed.status_code == 422
    assert audit_notes() == []


def test_missing_category_returns_404(api, admin_headers) -> None:
    missing_id = str(uuid4())
    patch = api(
        "PATCH",
        f"/api/v1/admin/categories/{missing_id}",
        headers=admin_headers,
        json={"active": False},
    )
    delete = api(
        "DELETE",
        f"/api/v1/admin/categories/{missing_id}",
        headers=admin_headers,
    )
    assert patch.status_code == 404
    assert delete.status_code == 404


@pytest.mark.parametrize("role", ["moderator", "student"])
def test_non_admins_cannot_use_category_routes(api, role) -> None:
    email = f"category-{role}@example.test"
    user_id = register_verified(api, email)
    set_role(email, role)
    headers = as_user(user_id)
    body = {"name": "Forbidden Topic", "tint": "sky"}

    category = category_id()
    forbidden = (
        api("GET", "/api/v1/admin/categories", headers=headers),
        api("POST", "/api/v1/admin/categories", headers=headers, json=body),
        api(
            "PATCH",
            f"/api/v1/admin/categories/{category}",
            headers=headers,
            json={"active": False},
        ),
        api(
            "PUT",
            "/api/v1/admin/categories/order",
            headers=headers,
            json={"ids": []},
        ),
        api("DELETE", f"/api/v1/admin/categories/{category}", headers=headers),
    )
    assert all(response.status_code == 403 for response in forbidden)
    assert audit_notes() == []
