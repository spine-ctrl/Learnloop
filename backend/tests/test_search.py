from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from resource_helpers import (
    DESCRIPTION,
    add_link,
    publish,
    published_link,
    register_verified,
    set_stats,
    upload_pdf,
)
from sqlalchemy import select

from app.db import session_scope
from app.models import Category, Search


def cat(slug: str) -> str:
    with session_scope() as database_session:
        category = database_session.scalars(
            select(Category).where(Category.slug == slug)
        ).one()
        return str(category.id)


def make_link(api, title: str, category_slug: str = "science", **overrides) -> dict:
    overrides.setdefault("category_id", cat(category_slug))
    return published_link(api, title, **overrides)


def make_upload(
    api,
    title: str,
    category_slug: str = "science",
    filename: str = "notes.pdf",
    mime: str = "application/pdf",
    content: bytes | None = None,
    **metadata,
) -> dict:
    fields = {
        "title": title,
        "description": metadata.pop("description", DESCRIPTION),
        "category_id": metadata.pop("category_id", cat(category_slug)),
        "grade": metadata.pop("grade", 10),
        "tags": metadata.pop("tags", ""),
    }
    fields.update(metadata)
    options = {"metadata": fields, "filename": filename, "mime": mime}
    if content is not None:
        options["content"] = content
    resource = upload_pdf(api, **options)
    publish(resource["id"])
    return resource


def titles(response) -> list[str]:
    return [item["title"] for item in response.get_json()["data"]]


def test_search_matches_text_description_and_special_characters(
    api, clean_client
) -> None:
    register_verified(api, "search-text@example.test")
    make_link(
        api,
        "Cell Biology Revision",
        description="Mitosis and photosynthesis explained for the exam.",
    )
    make_link(
        api,
        "C++ Revision Guide!",
        description="A short programming syntax overview for students.",
    )

    assert titles(clean_client.get("/api/v1/resources?q=biology")) == [
        "Cell Biology Revision"
    ]
    assert titles(clean_client.get("/api/v1/resources?q=photosynthesis")) == [
        "Cell Biology Revision"
    ]
    assert titles(clean_client.get("/api/v1/resources?q=C%2B%2B")) == [
        "C++ Revision Guide!"
    ]
    assert clean_client.get("/api/v1/resources?q=a").status_code == 422


def test_each_filter_applies_and_unpublished_is_hidden(api, clean_client) -> None:
    register_verified(api, "search-filters@example.test")
    bio = make_link(api, "Biology Filter Topic", tags=["biology"], grade=10)
    maths = make_upload(
        api,
        "Algebra Filter Topic",
        category_slug="mathematics",
        grade=8,
        tags=["algebra"],
    )
    french = make_link(
        api,
        "Culture Filter Topic",
        category_slug="languages",
        grade=10,
        language="fr",
        tags=["culture"],
    )
    make_upload(
        api,
        "Chart Filter Topic",
        filename="chart.png",
        mime="image/png",
        content=b"\x89PNG\r\n\x1a\npixels",
        grade=7,
        tags=["charts"],
    )
    hidden = add_link(api, title="Hidden Pending Topic", tags=["hidden"])
    set_stats(hidden["id"], status="pending", published_at=None)
    set_stats(bio["id"], average_rating=Decimal("4.50"), rating_count=3)
    set_stats(maths["id"], average_rating=Decimal("3.00"), rating_count=2)
    set_stats(french["id"], average_rating=Decimal("2.00"), rating_count=1)

    cases = (
        ("category=languages", ["Culture Filter Topic"]),
        ("grade=10", ["Biology Filter Topic", "Culture Filter Topic"]),
        ("level=middle", ["Algebra Filter Topic", "Chart Filter Topic"]),
        ("language=fr", ["Culture Filter Topic"]),
        ("file_type=pdf", ["Algebra Filter Topic"]),
        ("file_type=image", ["Chart Filter Topic"]),
        ("file_type=video", ["Biology Filter Topic", "Culture Filter Topic"]),
        ("tag=biology", ["Biology Filter Topic"]),
        ("min_rating=4", ["Biology Filter Topic"]),
        (
            "category=science&grade=10&tag=biology&min_rating=4",
            ["Biology Filter Topic"],
        ),
    )
    for query, expected in cases:
        assert set(titles(clean_client.get(f"/api/v1/resources?{query}"))) == set(
            expected
        )

    all_titles = titles(clean_client.get("/api/v1/resources"))
    assert "Hidden Pending Topic" not in all_titles
    assert len(all_titles) == 4


def test_all_sorts_use_the_expected_order(api, clean_client) -> None:
    register_verified(api, "search-sorts@example.test")
    now = datetime.now(timezone.utc)
    resources = {
        "Alpha Notes": (3, 1, Decimal("3.00"), 3, now - timedelta(days=3)),
        "Beta Notes": (20, 2, Decimal("4.00"), 3, now - timedelta(days=2)),
        "Gamma Notes": (10, 30, Decimal("5.00"), 1, now - timedelta(days=1)),
        "Delta Notes": (1, 0, Decimal("4.50"), 5, now),
    }
    for title, (views, downloads, rating, count, published_at) in resources.items():
        resource = make_link(api, title)
        set_stats(
            resource["id"],
            view_count=views,
            download_count=downloads,
            average_rating=rating,
            rating_count=count,
            published_at=published_at,
        )

    expected = {
        "newest": ["Delta Notes", "Gamma Notes", "Beta Notes", "Alpha Notes"],
        "most_viewed": ["Beta Notes", "Gamma Notes", "Alpha Notes", "Delta Notes"],
        "most_downloaded": ["Gamma Notes", "Beta Notes", "Alpha Notes", "Delta Notes"],
        "top_rated": ["Delta Notes", "Beta Notes", "Alpha Notes"],
    }
    for sort, order in expected.items():
        assert titles(clean_client.get(f"/api/v1/resources?sort={sort}")) == order
    assert titles(clean_client.get("/api/v1/resources?q=delta&sort=relevance"))[0] == (
        "Delta Notes"
    )
    assert clean_client.get("/api/v1/resources?sort=oldest").status_code == 422


def test_pagination_and_no_result_search_logging(api, clean_client) -> None:
    user_id = register_verified(api, "search-log@example.test")
    for index in range(3):
        make_link(api, f"Pagination Topic {index}")
    pending = add_link(api, title="Pagination Pending", description=DESCRIPTION)
    set_stats(pending["id"], status="pending", published_at=None)

    first = clean_client.get("/api/v1/resources?q=pagination&page=1&page_size=2")
    second = clean_client.get("/api/v1/resources?q=pagination&page=2&page_size=2")
    assert len(first.get_json()["data"]) == 2
    assert len(second.get_json()["data"]) == 1
    assert first.get_json()["meta"] == {
        "page": 1,
        "page_size": 2,
        "total": 3,
        "total_pages": 2,
    }
    assert all("Pending" not in title for title in titles(first) + titles(second))

    clean_client.get("/api/v1/resources?category=science")
    clean_client.get("/api/v1/resources?q=no-such-topic-xyz")
    with session_scope() as database_session:
        rows = database_session.scalars(select(Search).order_by(Search.id)).all()
    assert len(rows) == 4
    assert rows[-2].filters == {"category": "science"}
    assert rows[-2].result_count == 3
    assert rows[-1].query == "no-such-topic-xyz"
    assert rows[-1].filters == {}
    assert rows[-1].result_count == 0
    assert str(rows[-1].user_id) == user_id


def test_related_recent_and_popular_lists(api, clean_client) -> None:
    register_verified(api, "discovery@example.test")
    now = datetime.now(timezone.utc)
    core = make_link(api, "Related Biology Core", tags=["biology", "cells"])
    extra = make_link(api, "Related Biology Extra", tags=["biology"])
    maths = make_link(
        api, "Related Maths Extra", category_slug="mathematics", tags=["biology"]
    )
    other = make_link(
        api, "Unrelated Other", category_slug="mathematics", tags=["history"]
    )
    set_stats(
        core["id"], view_count=1, download_count=0, published_at=now - timedelta(days=1)
    )
    set_stats(
        extra["id"],
        view_count=5,
        download_count=2,
        published_at=now - timedelta(days=2),
    )
    set_stats(
        maths["id"],
        view_count=9,
        download_count=1,
        published_at=now - timedelta(days=3),
    )
    set_stats(
        other["id"],
        view_count=100,
        download_count=50,
        published_at=now - timedelta(days=4),
    )

    related = clean_client.get(f"/api/v1/resources/{core['id']}/related")
    assert related.status_code == 200
    assert titles(related) == [
        "Related Biology Extra",
        "Related Maths Extra",
        "Unrelated Other",
    ]
    assert titles(clean_client.get("/api/v1/resources/recent")) == [
        "Related Biology Core",
        "Related Biology Extra",
        "Related Maths Extra",
        "Unrelated Other",
    ]
    assert titles(clean_client.get("/api/v1/resources/popular")) == [
        "Unrelated Other",
        "Related Biology Extra",
        "Related Maths Extra",
        "Related Biology Core",
    ]
    assert len(titles(clean_client.get("/api/v1/resources/popular?limit=2"))) == 2


def test_invalid_search_parameters(api, clean_client) -> None:
    register_verified(api, "search-invalid@example.test")
    cases = (
        "q=a",
        "grade=13",
        "level=invalid",
        "file_type=exe",
        "min_rating=6",
        "owner_id=not-a-uuid",
        "page_size=51",
        "tag=one&tag=two&tag=three&tag=four&tag=five&tag=six&tag=seven&tag=eight&tag=nine",
    )
    for query in cases:
        assert clean_client.get(f"/api/v1/resources?{query}").status_code == 422
