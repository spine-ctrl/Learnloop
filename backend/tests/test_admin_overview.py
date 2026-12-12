from __future__ import annotations

from datetime import datetime, time, timedelta, timezone
from uuid import UUID

import pytest
from auth_helpers import as_user
from resource_helpers import DESCRIPTION, LINK, category_id, set_stats

from app.api.admin_overview import bp as admin_overview_bp
from app.db import session_scope
from app.models import Download, Profile, Report, Resource, Search, User, View


def register(application, blueprint) -> None:
    if blueprint.name not in application.blueprints:
        apis = application.extensions["flask-smorest"]["apis"]
        next(iter(apis.values()))["ext_obj"].register_blueprint(blueprint)


@pytest.fixture()
def admin_api(clean_client):
    register(clean_client.application, admin_overview_bp)

    def call(method: str, path: str, **kwargs):
        csrf = clean_client.get("/api/v1/auth/csrf").get_json()["data"]["csrf_token"]
        headers = dict(kwargs.pop("headers", {}))
        headers.setdefault("X-CSRF-Token", csrf)
        caller = getattr(clean_client, method.lower())
        return caller(path, headers=headers, **kwargs)

    return call


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def moment(days_ago: int, hour: int = 12) -> datetime:
    target = utcnow().date() - timedelta(days=days_ago)
    return datetime.combine(target, time(hour=hour), tzinfo=timezone.utc)


def expected_dates() -> list[str]:
    today = utcnow().date()
    return [
        (today - timedelta(days=offset)).isoformat() for offset in range(13, -1, -1)
    ]


def add_user(email: str, display_name: str, role: str = "student") -> str:
    with session_scope() as database_session:
        user = User(
            email=email,
            password_hash="test-only",
            role=role,
            status="active",
            email_verified_at=utcnow(),
        )
        database_session.add(user)
        database_session.flush()
        database_session.add(Profile(user_id=user.id, display_name=display_name))
        database_session.commit()
        return str(user.id)


def add_resource(
    owner_id: str, title: str, *, published: bool = True, deleted: bool = False
) -> str:
    with session_scope() as database_session:
        resource = Resource(
            owner_id=UUID(owner_id),
            category_id=UUID(category_id()),
            title=title,
            kind="link",
            external_url=LINK,
            description=DESCRIPTION,
            status="published" if published else "pending",
            published_at=utcnow() if published else None,
            deleted_at=utcnow() if deleted else None,
        )
        database_session.add(resource)
        database_session.commit()
        return str(resource.id)


def add_events(
    resource_id: str, views: list[datetime], downloads: list[datetime]
) -> None:
    with session_scope() as database_session:
        for occurred_at in views:
            database_session.add(
                View(resource_id=UUID(resource_id), occurred_at=occurred_at)
            )
        for occurred_at in downloads:
            database_session.add(
                Download(resource_id=UUID(resource_id), occurred_at=occurred_at)
            )
        database_session.commit()


def add_searches(rows: list[tuple[str, int]]) -> None:
    with session_scope() as database_session:
        for query, result_count in rows:
            database_session.add(Search(query=query, result_count=result_count))
        database_session.commit()


def test_overview_day_buckets_and_roles(admin_api) -> None:
    admin = add_user("overview-admin@example.test", "Admin", "admin")
    moderator = add_user("overview-moderator@example.test", "Moderator", "moderator")
    student = add_user("overview-student@example.test", "Student")
    resource = add_resource(admin, "Overview Analytics Notes")

    add_events(
        resource,
        views=[
            moment(0, 9),
            moment(0, 16),
            moment(1),
            moment(13),
            moment(14),
            moment(-1),
        ],
        downloads=[moment(0), moment(2), moment(14)],
    )

    path = "/api/v1/admin/overview"
    assert admin_api("GET", path, headers=as_user(student)).status_code == 403
    response = admin_api("GET", path, headers=as_user(moderator))
    assert response.status_code == 200, response.get_json()
    body = response.get_json()
    assert set(body) == {"data"}
    data = body["data"]
    assert data["totals"] == {
        "pending_reviews": 0,
        "open_reports": 0,
        "published_resources": 1,
        "contributors": 1,
    }

    views = data["views_over_time"]
    downloads = data["downloads_over_time"]
    assert len(views) == len(downloads) == 14
    assert [item["date"] for item in views] == expected_dates()
    assert views[-1] == {"date": expected_dates()[-1], "views": 2}
    assert views[-2]["views"] == 1
    assert views[0]["views"] == 1
    assert sum(item["views"] for item in views) == 4
    assert downloads[-1]["downloads"] == 1
    assert downloads[-3]["downloads"] == 1
    assert downloads[-2]["downloads"] == 0
    assert sum(item["downloads"] for item in downloads) == 2
    assert admin_api("GET", path, headers=as_user(admin)).status_code == 200


def test_overview_top_resources_and_contributors(admin_api) -> None:
    admin = add_user("overview-rank-admin@example.test", "Admin", "admin")
    first = add_user("overview-rank-first@example.test", "Ravi")
    second = add_user("overview-rank-second@example.test", "Mina")
    third = add_user("overview-rank-third@example.test", "Asha")
    fourth = add_user("overview-rank-fourth@example.test", "Zara")

    top = add_resource(first, "Resource B")
    set_stats(top, view_count=80, download_count=30)
    runner_up = add_resource(first, "Resource A")
    set_stats(runner_up, view_count=80, download_count=10)
    third_resource = add_resource(second, "Resource C")
    set_stats(third_resource, view_count=70, download_count=100)
    fourth_resource = add_resource(third, "Resource D")
    set_stats(fourth_resource, view_count=60, download_count=5)
    fifth_resource = add_resource(fourth, "Resource E")
    set_stats(fifth_resource, view_count=60, download_count=5)
    pending = add_resource(first, "Resource Pending", published=False)
    set_stats(pending, view_count=999, download_count=999)
    removed = add_resource(first, "Resource Removed", deleted=True)
    set_stats(removed, view_count=999, download_count=999)

    response = admin_api("GET", "/api/v1/admin/overview", headers=as_user(admin))
    assert response.status_code == 200, response.get_json()
    data = response.get_json()["data"]
    assert [item["id"] for item in data["top_resources"]] == [
        top,
        runner_up,
        third_resource,
        fourth_resource,
        fifth_resource,
    ]
    assert data["top_resources"][0]["views"] == 80
    assert data["top_resources"][0]["downloads"] == 30
    assert data["active_contributors"] == [
        {"user_id": first, "display_name": "Ravi", "shared": 2, "views": 160},
        {"user_id": second, "display_name": "Mina", "shared": 1, "views": 70},
        {"user_id": third, "display_name": "Asha", "shared": 1, "views": 60},
        {"user_id": fourth, "display_name": "Zara", "shared": 1, "views": 60},
    ]


def test_overview_searches_and_no_result_gaps(admin_api) -> None:
    admin = add_user("overview-search-admin@example.test", "Admin", "admin")
    add_searches(
        [
            ("algebra", 3),
            ("algebra", 5),
            ("biology", 8),
            ("cell", 8),
            ("gamma", 2),
            ("   ", 9),
            ("", 4),
            ("missing", 0),
            ("missing", 0),
            ("absent", 0),
            ("quantum", 0),
            ("zeta", 0),
            ("alpha", 0),
            ("beta", 0),
            ("   ", 0),
        ]
    )

    response = admin_api("GET", "/api/v1/admin/overview", headers=as_user(admin))
    assert response.status_code == 200, response.get_json()
    data = response.get_json()["data"]
    assert data["top_searches"] == [
        {"query": "algebra", "searches": 2},
        {"query": "missing", "searches": 2},
        {"query": "absent", "searches": 1},
        {"query": "alpha", "searches": 1},
        {"query": "beta", "searches": 1},
    ]
    assert data["no_result_searches"] == [
        {"query": "missing", "searches": 2},
        {"query": "absent", "searches": 1},
        {"query": "alpha", "searches": 1},
        {"query": "beta", "searches": 1},
        {"query": "quantum", "searches": 1},
    ]


def test_overview_totals_track_workload(admin_api) -> None:
    admin = add_user("overview-totals-admin@example.test", "Admin", "admin")
    contributor = add_user(
        "overview-totals-contributor@example.test", "Contributor"
    )
    published = add_resource(contributor, "Totals Published Notes")
    second = add_resource(contributor, "Totals Second Published Notes")
    add_resource(contributor, "Totals Pending Notes", published=False)
    add_resource(contributor, "Totals Removed Notes", deleted=True)

    with session_scope() as database_session:
        for resource_id, status in (
            (published, "open"),
            (second, "reviewing"),
            (published, "resolved"),
        ):
            database_session.add(
                Report(
                    resource_id=UUID(resource_id),
                    reporter_id=UUID(admin),
                    reason="spam",
                    status=status,
                )
            )
        database_session.commit()

    response = admin_api("GET", "/api/v1/admin/overview", headers=as_user(admin))
    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["totals"] == {
        "pending_reviews": 1,
        "open_reports": 2,
        "published_resources": 2,
        "contributors": 1,
    }
