from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

import pytest
from auth_helpers import as_user
from resource_helpers import add_link, published_link, register_verified, set_stats
from test_announcements import add_announcement, register_missing_blueprints

from app.db import session_scope
from app.models import ModerationAction


@pytest.fixture(autouse=True)
def blueprints(clean_client) -> None:
    register_missing_blueprints(clean_client.application)


def moment(day: int) -> datetime:
    return datetime(2026, 1, day, tzinfo=timezone.utc)


def add_review(user_id: str, resource_id: str, created_at: datetime) -> None:
    with session_scope() as database_session:
        database_session.add(
            ModerationAction(
                resource_id=UUID(resource_id),
                action="request_changes",
                notes="Please add citations.",
                created_at=created_at,
            )
        )
        database_session.commit()


def updates(api, user_id: str, query: str = "") -> dict:
    response = api("GET", f"/api/v1/me/updates{query}", headers=as_user(user_id))
    assert response.status_code == 200, response.get_json()
    return response.get_json()


def of_type(items: list[dict], kind: str) -> list[dict]:
    return [item for item in items if item["type"] == kind]


def test_updates_include_live_announcements_for_the_viewer(api) -> None:
    user_id = register_verified(api, "updates-announcement@example.test")
    add_announcement(
        "Library back online",
        "all",
        publish_at=datetime(2026, 2, 1, tzinfo=timezone.utc),
    )
    add_announcement(
        "Draft note",
        "all",
        status="draft",
        publish_at=datetime(2026, 2, 2, tzinfo=timezone.utc),
    )

    payload = updates(api, user_id)
    assert payload["meta"]["total"] == 1
    item = payload["data"][0]
    assert item["type"] == "announcement"
    assert item["title"] == "Library back online"
    assert item["body"] == "Body for Library back online"
    assert item["date"] == "2026-02-01"
    assert item["announcement_id"] is not None
    assert item["resource_id"] is None
    assert item["resource_title"] is None

    dashboard = api("GET", "/api/v1/me/dashboard", headers=as_user(user_id)).get_json()[
        "data"
    ]
    assert dashboard["updates"][0]["title"] == "Library back online"


def test_milestones_are_derived_with_publication_and_creation_dates(api) -> None:
    user_id = register_verified(api, "updates-milestones@example.test")
    resources = [
        published_link(api, f"Milestone upload {index}") for index in range(1, 4)
    ]
    set_stats(
        resources[0]["id"],
        published_at=None,
        created_at=moment(1),
    )
    set_stats(resources[1]["id"], published_at=moment(2))
    set_stats(resources[2]["id"], published_at=moment(3))

    milestones = of_type(updates(api, user_id)["data"], "milestone")
    assert [
        (item["title"], item["body"], item["date"], item["level"])
        for item in milestones
    ] == [
        ("Reached L2", "3 approved uploads", "2026-01-03", 2),
        ("Reached L1", "1 approved uploads", "2026-01-01", 1),
    ]
    assert all(item["resource_id"] is None for item in milestones)


def test_hidden_and_unpublished_uploads_do_not_raise_the_level(api) -> None:
    user_id = register_verified(api, "updates-hidden@example.test")
    resources = [
        published_link(api, f"Counted upload {index}") for index in range(1, 4)
    ]
    for index, resource in enumerate(resources, start=1):
        set_stats(resource["id"], published_at=moment(index))
    set_stats(resources[2]["id"], status="hidden")
    rejected = add_link(api, title="Rejected upload")
    set_stats(rejected["id"], status="rejected", published_at=None)

    items = updates(api, user_id)["data"]
    assert [item["title"] for item in of_type(items, "milestone")] == ["Reached L1"]
    assert all(item["level"] == 1 for item in of_type(items, "milestone"))


def test_updates_panel_and_page_share_pagination_and_order(api) -> None:
    user_id = register_verified(api, "updates-paging@example.test")
    add_announcement(
        "Exam timetable",
        "all",
        publish_at=datetime(2026, 2, 1, tzinfo=timezone.utc),
    )
    resource = published_link(api, "Reviewed upload")
    add_review(user_id, resource["id"], datetime(2026, 1, 4, tzinfo=timezone.utc))
    links = [published_link(api, f"Paged upload {index}") for index in range(1, 4)]
    for index, link in enumerate(links, start=1):
        set_stats(link["id"], published_at=moment(index))

    first = updates(api, user_id, "?page=1&page_size=2")
    second = updates(api, user_id, "?page=2&page_size=2")
    assert first["meta"] == {
        "page": 1,
        "page_size": 2,
        "total": 4,
        "total_pages": 2,
    }
    assert [item["title"] for item in first["data"]] == [
        "Exam timetable",
        "Changes requested on your upload",
    ]
    assert [item["title"] for item in second["data"]] == [
        "Reached L2",
        "Reached L1",
    ]
    assert [item["type"] for item in first["data"]] == ["announcement", "review"]
    assert [item["type"] for item in second["data"]] == ["milestone", "milestone"]

    dashboard = api("GET", "/api/v1/me/dashboard", headers=as_user(user_id)).get_json()[
        "data"
    ]["updates"]
    assert dashboard[:2] == first["data"]


def test_updates_can_be_filtered_by_type(api) -> None:
    user_id = register_verified(api, "updates-filter@example.test")
    add_announcement(
        "Filtered announcement",
        "all",
        publish_at=datetime(2026, 2, 1, tzinfo=timezone.utc),
    )
    resource = published_link(api, "Filtered review")
    add_review(user_id, resource["id"], datetime(2026, 2, 2, tzinfo=timezone.utc))
    links = [published_link(api, f"Filtered upload {index}") for index in range(1, 3)]
    set_stats(links[0]["id"], published_at=moment(3))

    announcements = updates(api, user_id, "?type=announcement")
    assert [item["title"] for item in announcements["data"]] == [
        "Filtered announcement"
    ]
    assert announcements["meta"]["total"] == 1

    reviews = updates(api, user_id, "?type=review")
    assert [item["type"] for item in reviews["data"]] == ["review"]

    milestones = updates(api, user_id, "?type=milestone")
    assert {item["type"] for item in milestones["data"]} == {"milestone"}

    rejected = api(
        "GET", "/api/v1/me/updates?type=nope", headers=as_user(user_id)
    )
    assert rejected.status_code == 422
    assert rejected.get_json()["errors"][0]["field"] == "type"


def test_update_count_tracks_marking_updates_seen(api) -> None:
    user_id = register_verified(api, "updates-count@example.test")
    add_announcement(
        "Counted announcement",
        "all",
        publish_at=datetime(2026, 2, 1, tzinfo=timezone.utc),
    )
    resource = published_link(api, "Counted upload")
    add_review(user_id, resource["id"], datetime(2026, 2, 2, tzinfo=timezone.utc))

    def count() -> int:
        response = api("GET", "/api/v1/me/updates/count", headers=as_user(user_id))
        assert response.status_code == 200, response.get_json()
        return response.get_json()["data"]["count"]

    assert count() == 3
    seen = api("POST", "/api/v1/me/updates/seen", headers=as_user(user_id))
    assert seen.status_code == 200
    assert seen.get_json()["data"]["count"] == 0
    assert count() == 0
