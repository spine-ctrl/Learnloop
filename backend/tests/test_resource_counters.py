from __future__ import annotations

from uuid import UUID

from resource_helpers import (
    DESCRIPTION,
    category_id,
    pdf_content,
    publish,
    register_verified,
)

from app.db import session_scope
from app.models import Resource


def counts(resource_id: str) -> tuple[int, int]:
    with session_scope() as database_session:
        resource = database_session.get(Resource, UUID(resource_id))
        assert resource is not None
        return resource.view_count, resource.download_count


def published_pdf(api) -> str:
    register_verified(api, "counters@example.test")
    response = api(
        "POST",
        "/api/v1/resources",
        data={
            "title": "Counter Test Notes",
            "description": DESCRIPTION,
            "category_id": category_id(),
            "grade": 9,
        },
        files={"file": ("counter-notes.pdf", pdf_content(), "application/pdf")},
    )
    assert response.status_code == 201, response.get_json()
    resource_id = response.get_json()["data"]["id"]
    publish(resource_id)
    return resource_id


def test_view_counts_once_per_session(api) -> None:
    resource_id = published_pdf(api)

    first = api("POST", f"/api/v1/resources/{resource_id}/view")
    second = api("POST", f"/api/v1/resources/{resource_id}/view")
    assert first.status_code == 200
    assert second.status_code == 200
    assert first.get_json()["data"]["counted"] is True
    assert second.get_json()["data"]["counted"] is False
    assert counts(resource_id) == (1, 0)

    assert api("POST", "/api/v1/auth/logout").status_code == 200
    login = api(
        "POST",
        "/api/v1/auth/login",
        json={"email": "counters@example.test", "password": "Password123!"},
    )
    assert login.status_code == 200
    third = api("POST", f"/api/v1/resources/{resource_id}/view")
    assert third.get_json()["data"]["counted"] is True
    assert counts(resource_id) == (2, 0)


def test_download_url_is_signed_and_served_safely(api, clean_client) -> None:
    resource_id = published_pdf(api)

    download = api("GET", f"/api/v1/resources/{resource_id}/download")
    assert download.status_code == 200
    data = download.get_json()["data"]
    assert data["url"].startswith("/api/v1/files/")
    assert data["filename"] == "counter-notes.pdf"
    assert counts(resource_id) == (0, 1)

    response = clean_client.get(data["url"])
    assert response.status_code == 200
    assert response.data.startswith(b"%PDF-")
    assert response.headers["Content-Type"].startswith("application/pdf")
    assert response.headers["Content-Disposition"].startswith(
        'attachment; filename="counter-notes.pdf"'
    )
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert "no-store" in response.headers["Cache-Control"]

    assert clean_client.get(data["url"] + "x").status_code == 403


def test_signed_url_stops_working_when_resource_is_hidden(api, clean_client) -> None:
    resource_id = published_pdf(api)
    url = api("GET", f"/api/v1/resources/{resource_id}/download").get_json()["data"][
        "url"
    ]

    with session_scope() as database_session:
        resource = database_session.get(Resource, UUID(resource_id))
        assert resource is not None
        resource.status = "hidden"
        database_session.commit()

    assert clean_client.get(url).status_code == 404


def test_preview_url_is_inline_for_supported_files(api, clean_client) -> None:
    resource_id = published_pdf(api)

    preview = api("GET", f"/api/v1/resources/{resource_id}/preview")
    assert preview.status_code == 200
    response = clean_client.get(preview.get_json()["data"]["url"])
    assert response.status_code == 200
    assert response.headers["Content-Disposition"].startswith("inline;")

    text_upload = api(
        "POST",
        "/api/v1/resources",
        data={
            "title": "Plain Text Notes",
            "description": DESCRIPTION,
            "category_id": category_id(),
            "grade": 9,
        },
        files={"file": ("notes.txt", b"Line one\nLine two\n", "text/plain")},
    )
    assert text_upload.status_code == 201
    text_id = text_upload.get_json()["data"]["id"]
    publish(text_id)
    unavailable = api("GET", f"/api/v1/resources/{text_id}/preview")
    assert unavailable.status_code == 409
    assert unavailable.get_json()["code"] == "PREVIEW_UNAVAILABLE"


def test_download_requires_published_resource(api) -> None:
    register_verified(api, "pending@example.test")
    response = api(
        "POST",
        "/api/v1/resources",
        data={
            "title": "Pending Counter Notes",
            "description": DESCRIPTION,
            "category_id": category_id(),
            "grade": 9,
        },
        files={"file": ("pending.pdf", pdf_content(), "application/pdf")},
    )
    resource_id = response.get_json()["data"]["id"]

    assert api("GET", f"/api/v1/resources/{resource_id}/download").status_code == 404
    assert api("POST", f"/api/v1/resources/{resource_id}/view").status_code == 404
