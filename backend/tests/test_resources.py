from __future__ import annotations

from uuid import UUID

from resource_helpers import (
    DESCRIPTION,
    add_link,
    category_id,
    pdf_content,
    publish,
    register_verified,
    upload_fields,
    upload_pdf,
    verify_email,
)
from sqlalchemy import select

from app.db import session_scope
from app.models import Resource


def test_upload_requires_verified_email(api) -> None:
    response = api(
        "POST",
        "/api/v1/auth/register",
        json={
            "email": "unverified@example.test",
            "password": "Password123!",
            "display_name": "Sam",
        },
    )
    assert response.status_code == 201
    response = api(
        "POST",
        "/api/v1/resources",
        data=upload_fields(),
        files={"file": ("notes.pdf", pdf_content(), "application/pdf")},
    )
    assert response.status_code == 403
    assert response.get_json()["code"] == "EMAIL_NOT_VERIFIED"

    verify_email("unverified@example.test")
    response = api(
        "POST",
        "/api/v1/resources",
        data=upload_fields(),
        files={"file": ("notes.pdf", pdf_content(), "application/pdf")},
    )
    assert response.status_code == 201
    assert response.get_json()["data"]["status"] == "pending"


def test_upload_validates_type_content_and_size(api) -> None:
    register_verified(api, "uploads@example.test")
    base = upload_fields()

    bad_extension = api(
        "POST",
        "/api/v1/resources",
        data=base,
        files={"file": ("notes.exe", pdf_content(), "application/pdf")},
    )
    assert bad_extension.status_code == 415

    wrong_mime = api(
        "POST",
        "/api/v1/resources",
        data=base,
        files={"file": ("notes.pdf", pdf_content(), "text/plain")},
    )
    assert wrong_mime.status_code == 415

    fake_pdf = api(
        "POST",
        "/api/v1/resources",
        data=base,
        files={"file": ("notes.pdf", b"not really a pdf", "application/pdf")},
    )
    assert fake_pdf.status_code == 415

    too_large = api(
        "POST",
        "/api/v1/resources",
        data=base,
        files={
            "file": (
                "notes.pdf",
                b"%PDF-" + b"x" * (21 * 1024 * 1024),
                "application/pdf",
            )
        },
    )
    assert too_large.status_code == 413

    missing_title = api(
        "POST",
        "/api/v1/resources",
        data=upload_fields(title="x"),
        files={"file": ("notes.pdf", pdf_content(), "application/pdf")},
    )
    assert missing_title.status_code == 422
    assert missing_title.get_json()["errors"][0]["field"] == "title"


def test_first_three_uploads_are_reviewed_then_trusted(api) -> None:
    register_verified(api, "trusted@example.test")
    first = add_link(api, title="First Algebra Video")
    assert first["status"] == "pending"
    second = add_link(api, title="Second Algebra Video")
    assert second["status"] == "pending"
    third = add_link(api, title="Third Algebra Video")
    assert third["status"] == "pending"

    for resource in (first, second, third):
        publish(resource["id"])

    fourth = add_link(api, title="Fourth Algebra Video")
    assert fourth["status"] == "published"
    assert fourth["published_at"] is not None


def test_video_links_use_allowlisted_hosts(api) -> None:
    register_verified(api, "links@example.test")
    invalid = api(
        "POST",
        "/api/v1/resources",
        json={
            "kind": "link",
            "external_url": "http://example.com/video",
            "title": "Unsafe Video Link",
            "description": DESCRIPTION,
            "category_id": category_id(),
            "grade": 8,
        },
    )
    assert invalid.status_code == 422
    assert invalid.get_json()["errors"][0]["field"] == "external_url"

    resource = add_link(api)
    assert resource["kind"] == "link"
    assert resource["file_type"] == "video"
    assert resource["link_url"] == "https://www.youtube.com/watch?v=learnloop"

    publish(resource["id"])
    download = api("GET", f"/api/v1/resources/{resource['id']}/download")
    assert download.status_code == 409
    assert download.get_json()["code"] == "LINK_RESOURCE"


def test_duplicate_file_and_title_warn_but_do_not_block(api) -> None:
    register_verified(api, "duplicates@example.test")
    first = upload_pdf(api)
    assert first["warnings"] == []

    second = upload_pdf(api)
    assert len(second["warnings"]) == 2
    assert "exact file" in second["warnings"][0]
    assert "similar title" in second["warnings"][1]


def test_owner_can_edit_and_delete(api, clean_client) -> None:
    register_verified(api, "owner@example.test")
    resource = upload_pdf(api)
    resource_id = resource["id"]

    patched = api(
        "PATCH",
        f"/api/v1/resources/{resource_id}",
        data={
            "title": "Updated Biology Notes",
            "tags": "biology,revision,cells",
        },
    )
    assert patched.status_code == 200, patched.get_json()
    assert patched.get_json()["data"]["title"] == "Updated Biology Notes"
    assert patched.get_json()["data"]["tags"] == ["biology", "cells", "revision"]

    deleted = api("DELETE", f"/api/v1/resources/{resource_id}")
    assert deleted.status_code == 200
    assert clean_client.get(f"/api/v1/resources/{resource_id}").status_code == 404
    uploads = api("GET", "/api/v1/me/uploads")
    assert uploads.get_json()["meta"]["total"] == 0


def test_replacing_published_file_reopens_review(api, clean_client) -> None:
    register_verified(api, "replace@example.test")
    resource = upload_pdf(api)
    publish(resource["id"])
    old_key = resource["id"]

    storage = clean_client.application.extensions["storage"]
    with session_scope() as database_session:
        row = database_session.get(Resource, UUID(resource["id"]))
        old_storage_key = row.storage_key
    assert storage.exists(old_storage_key)

    replaced = api(
        "PATCH",
        f"/api/v1/resources/{resource['id']}",
        files={
            "file": (
                "new-notes.pdf",
                b"%PDF-1.7\nnew version\n%%EOF\n",
                "application/pdf",
            )
        },
    )
    assert replaced.status_code == 200, replaced.get_json()
    data = replaced.get_json()["data"]
    assert data["status"] == "pending"
    assert data["published_at"] is None
    assert not storage.exists(old_storage_key)

    with session_scope() as database_session:
        row = database_session.get(Resource, UUID(old_key))
        assert row.storage_key != old_storage_key


def test_other_user_cannot_edit_or_delete(api, clean_client) -> None:
    register_verified(api, "first@example.test")
    resource = upload_pdf(api)
    register_verified(api, "second@example.test")

    token = api(
        "POST",
        "/api/v1/auth/token",
        json={"email": "second@example.test", "password": "Password123!"},
    ).get_json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    patch = clean_client.patch(
        f"/api/v1/resources/{resource['id']}",
        json={"title": "Stolen Notes"},
        headers=headers,
    )
    assert patch.status_code == 403
    delete = clean_client.delete(f"/api/v1/resources/{resource['id']}", headers=headers)
    assert delete.status_code == 403


def test_public_list_hides_unpublished_and_paginates(api, clean_client) -> None:
    register_verified(api, "paging@example.test")
    for title in ("First Public Notes", "Second Public Notes", "Private Notes"):
        resource = upload_pdf(api, metadata={"title": title})
        if title != "Private Notes":
            publish(resource["id"])

    page_one = clean_client.get("/api/v1/resources?page=1&page_size=2")
    assert page_one.status_code == 200
    body = page_one.get_json()
    assert len(body["data"]) == 2
    assert body["meta"] == {"page": 1, "page_size": 2, "total": 2, "total_pages": 1}
    assert clean_client.get("/api/v1/resources?page_size=51").status_code == 422

    with session_scope() as database_session:
        hidden = database_session.scalars(
            select(Resource).where(Resource.title == "Private Notes")
        ).one()
    detail = api("GET", f"/api/v1/resources/{hidden.id}")
    assert detail.status_code == 200
    assert detail.get_json()["data"]["status"] == "pending"


def test_my_uploads_filters_by_status(api) -> None:
    register_verified(api, "status-filter@example.test")
    pending = upload_pdf(api, metadata={"title": "Waiting For Review"})
    live = upload_pdf(api, metadata={"title": "Live Notes"})
    publish(live["id"])

    all_uploads = api("GET", "/api/v1/me/uploads?page_size=50")
    assert all_uploads.status_code == 200
    assert all_uploads.get_json()["meta"]["total"] == 2

    pending_only = api("GET", "/api/v1/me/uploads?status=pending")
    assert pending_only.status_code == 200
    body = pending_only.get_json()
    assert [item["id"] for item in body["data"]] == [pending["id"]]
    assert body["meta"]["total"] == 1

    live_only = api("GET", "/api/v1/me/uploads?status=published")
    assert [item["id"] for item in live_only.get_json()["data"]] == [live["id"]]

    empty = api("GET", "/api/v1/me/uploads?status=rejected")
    assert empty.get_json()["data"] == []

    bad = api("GET", "/api/v1/me/uploads?status=everything")
    assert bad.status_code == 422
    assert bad.get_json()["errors"][0]["field"] == "status"
