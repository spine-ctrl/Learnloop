from __future__ import annotations

from decimal import Decimal
from uuid import UUID

from resource_helpers import add_link, published_link, register_verified, set_stats

from app.db import session_scope
from app.models import Rating, Resource


def data(response) -> dict | list:
    assert response.status_code < 400, response.get_json()
    return response.get_json()["data"]


def saved_titles(api) -> list[str]:
    return [item["title"] for item in data(api("GET", "/api/v1/me/saved"))]


def test_saved_items_study_status_and_detail_fields(api, clean_client) -> None:
    user_id = UUID(register_verified(api, "library-saved@example.test"))
    resource = published_link(api, "Saved Biology Notes")
    resource_id = resource["id"]

    guest_client = clean_client.application.test_client()
    guest = guest_client.get(f"/api/v1/resources/{resource_id}")
    assert guest.status_code == 200
    guest_data = guest.get_json()["data"]
    assert guest_data["share_url"] == f"/resources/{resource_id}"
    assert "saved" not in guest_data
    assert "study_status" not in guest_data
    assert "my_rating" not in guest_data

    assert api("PUT", f"/api/v1/me/saved/{resource_id}").status_code == 200
    assert api("PUT", f"/api/v1/me/saved/{resource_id}").status_code == 200
    assert saved_titles(api) == ["Saved Biology Notes"]

    detail = data(api("GET", f"/api/v1/resources/{resource_id}"))
    assert detail["saved"] is True
    assert detail["study_status"] == "not_studied"
    assert detail["my_rating"] is None

    with session_scope() as database_session:
        target = database_session.get(Resource, UUID(resource_id))
        assert target is not None
        database_session.add(
            Rating(user_id=user_id, resource_id=target.id, rating=4, review="Useful")
        )
        target.rating_sum = 4
        target.rating_count = 1
        target.average_rating = Decimal("4.00")
        database_session.commit()

    detail = data(api("GET", f"/api/v1/resources/{resource_id}"))
    assert detail["my_rating"] == 4

    response = api(
        "PUT",
        f"/api/v1/me/saved/{resource_id}/study-status",
        json={"status": "studied"},
    )
    assert response.status_code == 200
    assert response.get_json()["data"]["studied_at"] is not None
    assert data(api("GET", "/api/v1/me/library/stats")) == {
        "saved": 1,
        "studied": 1,
        "to_study": 0,
    }

    set_stats(resource_id, status="hidden")
    saved = data(api("GET", "/api/v1/me/saved"))[0]
    assert saved["availability"] == "unavailable"

    assert (
        api(
            "PUT",
            f"/api/v1/me/saved/{resource_id}/study-status",
            json={"status": "not_studied"},
        ).status_code
        == 200
    )
    assert data(api("GET", "/api/v1/me/library/stats"))["to_study"] == 1

    assert api("DELETE", f"/api/v1/me/saved/{resource_id}").status_code == 200
    assert saved_titles(api) == []
    assert data(api("GET", "/api/v1/me/library/stats")) == {
        "saved": 0,
        "studied": 0,
        "to_study": 0,
    }
    assert (
        api(
            "PUT",
            f"/api/v1/me/saved/{resource_id}/study-status",
            json={"status": "studied"},
        ).status_code
        == 404
    )

    pending = add_link(api, title="Pending Save Target")
    assert api("PUT", f"/api/v1/me/saved/{pending['id']}").status_code == 404
    assert guest_client.get("/api/v1/me/saved").status_code == 401


def test_collections_visibility_order_share_and_saved_items(api, clean_client) -> None:
    register_verified(api, "library-collections@example.test")
    first = published_link(api, "Collection First")
    second = published_link(api, "Collection Second")
    third = published_link(api, "Collection Third")

    created = api("POST", "/api/v1/me/collections", json={"name": "Exam Prep"})
    assert created.status_code == 201, created.get_json()
    collection_id = created.get_json()["data"]["id"]
    assert created.get_json()["data"]["visibility"] == "private"
    assert (
        api("POST", "/api/v1/me/collections", json={"name": "exam prep"}).status_code
        == 409
    )
    assert (
        api("POST", "/api/v1/me/collections", json={"name": "   "}).status_code == 422
    )

    for resource in (first, second):
        assert (
            api(
                "PUT",
                f"/api/v1/me/collections/{collection_id}/items/{resource['id']}",
            ).status_code
            == 200
        )
    assert (
        api(
            "PUT",
            f"/api/v1/me/collections/{collection_id}/items/{first['id']}",
        ).status_code
        == 200
    )

    detail = data(api("GET", f"/api/v1/me/collections/{collection_id}"))
    assert detail["progress"] == {"total": 2, "studied": 0}
    assert [item["title"] for item in detail["items"]] == [
        "Collection First",
        "Collection Second",
    ]
    assert all(item["study_status"] == "not_studied" for item in detail["items"])

    api(
        "PUT",
        f"/api/v1/me/saved/{first['id']}/study-status",
        json={"status": "studied"},
    )
    detail = data(api("GET", f"/api/v1/me/collections/{collection_id}"))
    assert detail["progress"]["studied"] == 1

    order = [second["id"], first["id"]]
    assert (
        api(
            "PUT",
            f"/api/v1/me/collections/{collection_id}/order",
            json={"resource_ids": order},
        ).status_code
        == 200
    )
    assert [
        item["resource_id"]
        for item in data(api("GET", f"/api/v1/me/collections/{collection_id}"))["items"]
    ] == order
    assert (
        api(
            "PUT",
            f"/api/v1/me/collections/{collection_id}/order",
            json={"resource_ids": [third["id"]]},
        ).status_code
        == 422
    )

    share = data(api("POST", f"/api/v1/me/collections/{collection_id}/share"))
    share_url = share["share_url"]
    public = data(clean_client.get(share_url))
    assert public["name"] == "Exam Prep"
    assert public["progress"] == {"total": 2}
    assert "share_url" not in public
    assert "study_status" not in public["items"][0]

    register_verified(api, "library-other@example.test")
    assert (
        clean_client.get(f"/api/v1/me/collections/{collection_id}").status_code == 404
    )
    assert clean_client.get(share_url).status_code == 200

    assert (
        api(
            "POST",
            "/api/v1/auth/login",
            json={
                "email": "library-collections@example.test",
                "password": "Password123!",
            },
        ).status_code
        == 200
    )
    assert api("DELETE", f"/api/v1/me/saved/{first['id']}").status_code == 200
    detail = data(api("GET", f"/api/v1/me/collections/{collection_id}"))
    assert [item["title"] for item in detail["items"]] == ["Collection Second"]
    assert "Collection First" not in saved_titles(api)

    assert (
        api("DELETE", f"/api/v1/me/collections/{collection_id}/share").status_code
        == 200
    )
    assert clean_client.get(share_url).status_code == 404

    assert api("DELETE", f"/api/v1/me/collections/{collection_id}").status_code == 200
    assert saved_titles(api) == ["Collection Second"]


def test_collection_limit_is_twenty(api) -> None:
    register_verified(api, "library-limit@example.test")
    for index in range(20):
        assert (
            api(
                "POST",
                "/api/v1/me/collections",
                json={"name": f"List {index + 1}"},
            ).status_code
            == 201
        )
    assert (
        api("POST", "/api/v1/me/collections", json={"name": "Too many"}).status_code
        == 409
    )
    assert len(data(api("GET", "/api/v1/me/collections?page_size=50"))) == 20


def test_collection_patch_visibility_and_delete_keep_saved_items(api) -> None:
    register_verified(api, "library-patch@example.test")
    resource = published_link(api, "Patch Collection Resource")
    created = api("POST", "/api/v1/me/collections", json={"name": "Reading list"})
    collection_id = created.get_json()["data"]["id"]
    api("PUT", f"/api/v1/me/collections/{collection_id}/items/{resource['id']}")

    patched = api(
        "PATCH",
        f"/api/v1/me/collections/{collection_id}",
        json={
            "name": "Study list",
            "description": "Weekly plan",
            "visibility": "public",
        },
    )
    assert patched.status_code == 200, patched.get_json()
    assert patched.get_json()["data"]["name"] == "Study list"
    assert patched.get_json()["data"]["share_url"] is not None

    private = api(
        "PATCH",
        f"/api/v1/me/collections/{collection_id}",
        json={"visibility": "private"},
    )
    assert private.get_json()["data"]["share_url"] is None

    assert api("DELETE", f"/api/v1/me/collections/{collection_id}").status_code == 200
    assert saved_titles(api) == ["Patch Collection Resource"]
    assert data(api("GET", "/api/v1/me/collections")) == []


def test_saved_items_filter_by_study_status(api) -> None:
    register_verified(api, "library-filter@example.test")
    first = published_link(api, "Filter First")
    second = published_link(api, "Filter Second")
    for resource in (first, second):
        assert api("PUT", f"/api/v1/me/saved/{resource['id']}").status_code == 200
    assert (
        api(
            "PUT",
            f"/api/v1/me/saved/{second['id']}/study-status",
            json={"status": "studied"},
        ).status_code
        == 200
    )

    studied = api("GET", "/api/v1/me/saved?study_status=studied")
    assert studied.status_code == 200
    assert [item["title"] for item in data(studied)] == ["Filter Second"]
    assert studied.get_json()["meta"]["total"] == 1

    to_study = api("GET", "/api/v1/me/saved?study_status=not_studied")
    assert [item["title"] for item in data(to_study)] == ["Filter First"]
    assert to_study.get_json()["meta"]["total"] == 1

    invalid = api("GET", "/api/v1/me/saved?study_status=unknown")
    assert invalid.status_code == 422
    assert invalid.get_json()["errors"][0]["field"] == "study_status"
