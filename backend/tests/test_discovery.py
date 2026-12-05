from __future__ import annotations

from resource_helpers import (
    category_id,
    published_link,
    register_verified,
    set_category_active,
    set_role,
)
from sqlalchemy import func, select

from app.db import session_scope
from app.models import ModerationAction, Resource, ResourceTag, Tag

LEVELS = {"primary", "middle", "secondary", "senior_secondary"}


def test_meta_reports_upload_rules_and_categories(clean_client) -> None:
    response = clean_client.get("/api/v1/meta")

    assert response.status_code == 200
    data = response.get_json()["data"]
    assert data["max_upload_bytes"] == 20 * 1024 * 1024
    assert "pdf" in data["file_types"]
    assert "video" in data["file_types"]
    assert "youtube.com" in data["video_hosts"]
    assert data["grades"] == list(range(1, 13))
    assert set(data["levels"]) == LEVELS
    assert len(data["categories"]) == 8
    assert data["capabilities"]["inline_preview"] == ["pdf", "jpg", "png"]


def test_categories_include_inactive_for_filtering_but_not_uploads(
    api, clean_client
) -> None:
    register_verified(api, "category@example.test")
    published_link(api, "Inactive Category Topic")
    set_category_active("science", False)

    all_categories = clean_client.get("/api/v1/categories").get_json()["data"]
    science = next(item for item in all_categories if item["slug"] == "science")
    assert science["active"] is False
    assert science["published_count"] == 1

    active_only = clean_client.get("/api/v1/categories?active=true").get_json()["data"]
    assert all(item["slug"] != "science" for item in active_only)
    detail = clean_client.get("/api/v1/categories/science")
    assert detail.status_code == 200
    assert detail.get_json()["data"]["slug"] == "science"
    assert clean_client.get("/api/v1/categories?active=maybe").status_code == 422

    filtered = clean_client.get("/api/v1/resources?category=science")
    assert [item["title"] for item in filtered.get_json()["data"]] == [
        "Inactive Category Topic"
    ]

    upload = api(
        "POST",
        "/api/v1/resources",
        json={
            "kind": "link",
            "external_url": "https://youtu.be/inactive-category",
            "title": "Inactive Category Video",
            "description": "A video that should not accept an inactive subject.",
            "category_id": category_id(),
            "grade": 9,
        },
    )
    assert upload.status_code == 422
    assert upload.get_json()["errors"][0]["field"] == "category_id"


def test_tag_autocomplete_escapes_special_characters(api, clean_client) -> None:
    register_verified(api, "tags@example.test")
    published_link(api, "Cell Biology Video", tags=["cell biology"])
    published_link(api, "Algebra II Video", tags=["algebra ii"])

    response = clean_client.get("/api/v1/tags?q=cell%20bio")
    assert response.status_code == 200
    data = response.get_json()["data"]
    assert any(item["slug"] == "cell-biology" for item in data)
    assert (
        next(item for item in data if item["slug"] == "cell-biology")["resource_count"]
        == 1
    )

    assert clean_client.get("/api/v1/tags?q=%25").get_json()["data"] == []
    assert clean_client.get("/api/v1/tags").get_json()["data"] == []
    assert clean_client.get("/api/v1/tags?limit=21").status_code == 422


def test_admin_merge_moves_links_dedupes_and_logs(api, clean_client) -> None:
    register_verified(api, "merge-admin@example.test")
    set_role("merge-admin@example.test", "admin")
    first = published_link(api, "Merge Source Topic", tags=["old-tag", "new-tag"])
    second = published_link(api, "Merge Other Topic", tags=["old-tag"])

    assert (
        api(
            "POST",
            "/api/v1/admin/tags/merge",
            json={"source_slug": "old-tag", "target_slug": "old-tag"},
        ).status_code
        == 422
    )

    response = api(
        "POST",
        "/api/v1/admin/tags/merge",
        json={"source_slug": "old-tag", "target_slug": "new-tag"},
    )
    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"] == {
        "merged_from": "old-tag",
        "merged_into": "new-tag",
        "resources_moved": 2,
    }

    with session_scope() as database_session:
        slugs = database_session.scalars(
            select(Tag.slug).where(Tag.slug.in_(("old-tag", "new-tag")))
        ).all()
        assert slugs == ["new-tag"]
        links = database_session.execute(
            select(Resource.title, func.count())
            .join(ResourceTag, ResourceTag.resource_id == Resource.id)
            .join(Tag, Tag.id == ResourceTag.tag_id)
            .where(Resource.id.in_((first["id"], second["id"])))
            .group_by(Resource.title)
        ).all()
        assert dict(links) == {"Merge Source Topic": 1, "Merge Other Topic": 1}
        actions = database_session.scalars(
            select(ModerationAction).where(ModerationAction.action == "merge_tag")
        ).all()
        assert len(actions) == 1
        assert "old-tag" in actions[0].notes

    missing = api(
        "POST",
        "/api/v1/admin/tags/merge",
        json={"source_slug": "old-tag", "target_slug": "new-tag"},
    )
    assert missing.status_code == 404


def test_moderator_cannot_merge_tags(api) -> None:
    register_verified(api, "merge-moderator@example.test")
    set_role("merge-moderator@example.test", "moderator")

    response = api(
        "POST",
        "/api/v1/admin/tags/merge",
        json={"source_slug": "one", "target_slug": "two"},
    )
    assert response.status_code == 403
    assert response.get_json()["code"] == "FORBIDDEN"
