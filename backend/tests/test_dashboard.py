from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from resource_helpers import add_link, published_link, register_verified, set_stats
from sqlalchemy import select

from app.db import session_scope
from app.models import Category, ModerationAction, Profile, UserSubject, View
from app.services.dashboard import impact


def cat(slug: str) -> str:
    with session_scope() as database_session:
        category = database_session.scalars(
            select(Category).where(Category.slug == slug)
        ).one()
        return str(category.id)


def learning_context(
    user_id: str, category_slug: str = "science", grade: int = 10
) -> None:
    with session_scope() as database_session:
        profile = database_session.get(Profile, UUID(user_id))
        assert profile is not None
        profile.grade = grade
        database_session.add(
            UserSubject(
                user_id=UUID(user_id), category_id=UUID(cat(category_slug)), position=1
            )
        )
        database_session.commit()


def ids(items: list[dict]) -> list[str]:
    return [item["id"] for item in items]


def test_dashboard_aggregates_saved_studied_views_and_uploads(api) -> None:
    user_id = register_verified(api, "dashboard-owner@example.test")
    learning_context(user_id)
    science = published_link(
        api, "Dashboard Science One", category_id=cat("science"), grade=10
    )
    science_two = published_link(
        api, "Dashboard Science Two", category_id=cat("science"), grade=10
    )
    maths = published_link(
        api, "Dashboard Maths", category_id=cat("mathematics"), grade=10
    )

    for resource in (science, science_two):
        assert api("PUT", f"/api/v1/me/saved/{resource['id']}").status_code == 200
    assert (
        api(
            "PUT",
            f"/api/v1/me/saved/{science['id']}/study-status",
            json={"status": "studied"},
        ).status_code
        == 200
    )
    for resource in (science, science_two, maths):
        response = api("POST", f"/api/v1/resources/{resource['id']}/view")
        assert response.status_code == 200, response.get_json()

    for status in ("pending", "needs_changes", "rejected"):
        resource = add_link(api, title=f"Dashboard {status}")
        set_stats(resource["id"], status=status, published_at=None)

    response = api("GET", "/api/v1/me/dashboard")
    assert response.status_code == 200, response.get_json()
    result = response.get_json()["data"]
    assert result["greeting"].startswith("Good ")
    assert "grade 10 science" in result["search_suggestion"]
    assert result["stats"] == {"saved": 2, "studied": 1, "to_study": 1}
    assert result["subject_progress"] == [
        {"category": "Science", "tint": "mint", "saved": 2, "studied": 1}
    ]
    assert ids(result["continue_studying"]) == [maths["id"], science_two["id"]]
    assert [item["saved"] for item in result["continue_studying"]] == [False, True]
    assert result["uploads"] == {
        "published": 3,
        "pending": 1,
        "needs_changes": 1,
        "rejected": 1,
        "views_this_week": 3,
    }
    assert result["impact"] == {
        "level": 2,
        "level_label": "L2",
        "approved_uploads": 3,
        "next_level_at": 5,
        "percent_to_next": 60,
    }
    assert sum(item["views"] for item in result["weekly_views"]) == 3
    assert result["weekly_views"][-1]["week"] == "W5"
    assert any(
        item["user_id"] == user_id and item["shared"] == 3
        for item in result["top_contributors"]
    )


def test_continue_studying_orders_by_most_recent_view(api) -> None:
    user_id = register_verified(api, "dashboard-recency@example.test")
    older_saved = published_link(api, "Older Saved Resource")
    newer_opened = published_link(api, "Newer Opened Resource")
    response = api("PUT", f"/api/v1/me/saved/{older_saved['id']}")
    assert response.status_code == 200

    with session_scope() as database_session:
        database_session.add_all(
            [
                View(
                    resource_id=UUID(older_saved["id"]),
                    user_id=UUID(user_id),
                    occurred_at=datetime(2026, 1, 1, 9, tzinfo=timezone.utc),
                ),
                View(
                    resource_id=UUID(newer_opened["id"]),
                    user_id=UUID(user_id),
                    occurred_at=datetime(2026, 1, 2, 9, tzinfo=timezone.utc),
                ),
            ]
        )
        database_session.commit()

    result = api("GET", "/api/v1/me/dashboard").get_json()["data"]
    assert ids(result["continue_studying"]) == [newer_opened["id"], older_saved["id"]]
    assert [item["saved"] for item in result["continue_studying"]] == [False, True]


def test_impact_thresholds_match_the_approved_levels() -> None:
    cases = {
        0: (0, 1, 0),
        1: (1, 3, 33),
        3: (2, 5, 60),
        5: (3, 10, 50),
        10: (4, 25, 40),
        25: (5, 25, 100),
        30: (5, 25, 100),
    }
    for approved, (level, next_at, percent) in cases.items():
        assert impact(approved) == {
            "level": level,
            "level_label": f"L{level}",
            "approved_uploads": approved,
            "next_level_at": next_at,
            "percent_to_next": percent,
        }


def test_hidden_uploads_do_not_count_as_approved(api) -> None:
    register_verified(api, "dashboard-hidden@example.test")
    resource = published_link(api, "Hidden Dashboard Upload")
    set_stats(resource["id"], status="hidden")

    result = api("GET", "/api/v1/me/dashboard").get_json()["data"]
    assert result["impact"]["approved_uploads"] == 0
    assert result["impact"]["level"] == 0


def test_updates_are_derived_from_moderation_actions(api) -> None:
    register_verified(api, "dashboard-updates@example.test")
    resource = published_link(api, "Reviewed Biology Notes")
    register_verified(api, "dashboard-moderator@example.test")

    with session_scope() as database_session:
        database_session.add(
            ModerationAction(
                resource_id=UUID(resource["id"]),
                action="request_changes",
                notes="Please add citations.",
            )
        )
        database_session.commit()

    assert (
        api(
            "POST",
            "/api/v1/auth/login",
            json={
                "email": "dashboard-updates@example.test",
                "password": "Password123!",
            },
        ).status_code
        == 200
    )

    response = api("GET", "/api/v1/me/updates")
    assert response.status_code == 200, response.get_json()
    payload = response.get_json()
    assert payload["meta"]["total"] == 2
    update = payload["data"][0]
    assert update["type"] == "review"
    assert update["title"] == "Changes requested on your upload"
    assert update["note"] == "Please add citations."
    assert update["resource_id"] == resource["id"]
    assert any(
        item["type"] == "milestone" and item["level"] == 1 for item in payload["data"]
    )

    dashboard = api("GET", "/api/v1/me/dashboard").get_json()["data"]
    assert dashboard["updates"][0]["title"] == update["title"]
    assert dashboard["updates"][0]["resource_id"] == resource["id"]
