from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from resource_helpers import (
    DESCRIPTION,
    category_id,
    publish,
    register_verified,
    set_role,
    set_stats,
)
from sqlalchemy import select

from app.core.security import generate_token, hash_token
from app.db import session_scope
from app.models import ModerationAction, Report, Resource, Session

PASSWORD = "Password123!"


def as_user(user_id: str) -> dict:
    token = generate_token()
    with session_scope() as database_session:
        database_session.add(
            Session(
                user_id=UUID(user_id),
                token_hash=hash_token(token),
                client_type="android",
                expires_at=datetime.now(timezone.utc) + timedelta(days=1),
            )
        )
        database_session.commit()
    return {"Authorization": f"Bearer {token}"}


def get(api, path: str, user_id: str):
    return api("GET", path, headers=as_user(user_id))


def post(api, path: str, user_id: str, **payload):
    return api("POST", path, json=payload, headers=as_user(user_id))


def patch(api, path: str, user_id: str, **payload):
    return api("PATCH", path, json=payload, headers=as_user(user_id))


def expect(response, code: int) -> None:
    assert response.status_code == code, response.get_json()


def total(response) -> int:
    return response.get_json()["meta"]["total"]


def resource(item_id: str) -> Resource:
    with session_scope() as database_session:
        return database_session.get(Resource, UUID(item_id))


def actions(name: str) -> list[ModerationAction]:
    with session_scope() as database_session:
        return database_session.scalars(
            select(ModerationAction).where(ModerationAction.action == name)
        ).all()


def pending(api, owner_id: str, title: str) -> str:
    response = api(
        "POST",
        "/api/v1/resources",
        json={
            "kind": "link",
            "external_url": "https://www.youtube.com/watch?v=learnloop",
            "title": title,
            "description": DESCRIPTION,
            "category_id": category_id(),
            "grade": 10,
        },
        headers=as_user(owner_id),
    )
    expect(response, 201)
    return response.get_json()["data"]["id"]


def make_report(item_id: str, user_id: str, status: str = "open") -> str:
    with session_scope() as database_session:
        report = Report(
            resource_id=UUID(item_id),
            reporter_id=UUID(user_id),
            reason="spam",
            status=status,
        )
        database_session.add(report)
        database_session.commit()
        return str(report.id)


def get_report(report_id: str) -> Report:
    with session_scope() as database_session:
        return database_session.get(Report, UUID(report_id))


def test_queue_defaults_filters_and_role_checks(api, clean_client) -> None:
    stu = register_verified(api, "queue-student@example.test")
    mod = register_verified(api, "queue-moderator@example.test")
    adm = register_verified(api, "queue-admin@example.test")
    set_role("queue-moderator@example.test", "moderator")
    set_role("queue-admin@example.test", "admin")
    names = ("pending", "needs_changes", "rejected", "hidden", "published")
    ids = {name: pending(api, stu, f"Queue {name} Notes") for name in names}
    for name in ("needs_changes", "rejected", "hidden"):
        set_stats(ids[name], status=name)
    publish(ids["published"])
    removed = pending(api, stu, "Queue Removed Notes")
    set_stats(removed, status="hidden", deleted_at=datetime.now(timezone.utc))

    base = "/api/v1/admin/moderation"
    response = get(api, base, mod)
    expect(response, 200)
    body = response.get_json()
    assert total(response) == 4
    assert {item["id"] for item in body["data"]} == {
        ids[name] for name in names if name != "published"
    }
    assert body["data"][0]["owner_display_name"] == "Aisha"
    assert set(body["data"][0]) == {
        "id",
        "title",
        "owner_id",
        "owner_display_name",
        "status",
        "review_note",
        "created_at",
        "published_at",
    }
    assert total(get(api, f"{base}?status=pending", mod)) == 1
    expect(get(api, f"{base}?status=invalid", mod), 422)
    expect(get(api, base, stu), 403)
    expect(get(api, base, adm), 200)
    clean_client.delete_cookie("ll_session", path="/")
    expect(clean_client.get(base), 401)


def test_approve_reject_and_request_changes_audit(api) -> None:
    own = register_verified(api, "decision-owner@example.test")
    mod = register_verified(api, "decision-moderator@example.test")
    set_role("decision-moderator@example.test", "moderator")
    rb = "/api/v1/admin/resources"
    approved = pending(api, own, "Decision Approve Notes")
    rejected = pending(api, own, "Decision Reject Notes")
    changes = pending(api, own, "Decision Changes Notes")

    expect(post(api, f"{rb}/{approved}/approve", mod), 200)
    item = resource(approved)
    assert item.status == "published" and item.published_at is not None
    assert item.review_note is None
    assert str(item.reviewed_by) == mod and item.reviewed_at is not None
    assert len(actions("approve")) == 1
    expect(post(api, f"{rb}/{approved}/approve", mod), 409)

    response = post(
        api,
        f"{rb}/{rejected}/reject",
        mod,
        reason="copyright",
        note="Scanned textbook chapter.",
    )
    expect(response, 200)
    item = resource(rejected)
    assert (item.status, item.review_note) == ("rejected", "Scanned textbook chapter.")
    assert str(item.reviewed_by) == mod and item.reviewed_at is not None
    notes = actions("reject")[0].notes
    assert "copyright" in notes and "Scanned textbook chapter." in notes

    expect(
        post(api, f"{rb}/{changes}/request-changes", mod, note="Add your sources."), 200
    )
    item = resource(changes)
    assert (item.status, item.review_note) == ("needs_changes", "Add your sources.")
    assert len(actions("request_changes")) == 1

    expect(post(api, f"{rb}/{rejected}/reject", mod, reason="spam"), 422)
    expect(
        post(
            api,
            f"{rb}/{rejected}/reject",
            mod,
            reason="spam",
            note="Still a scanned chapter.",
        ),
        409,
    )
    assert len(actions("reject")) == 1
    expect(post(api, f"{rb}/{rejected}/request-changes", mod, note="  "), 422)
    expect(post(api, f"{rb}/{approved}/request-changes", mod, note="Late"), 409)


def test_hide_remove_and_admin_only_restore(api) -> None:
    own = register_verified(api, "restore-owner@example.test")
    mod = register_verified(api, "restore-moderator@example.test")
    adm = register_verified(api, "restore-admin@example.test")
    set_role("restore-moderator@example.test", "moderator")
    set_role("restore-admin@example.test", "admin")
    rb = "/api/v1/admin/resources"
    hidden = pending(api, own, "Hide Notes")
    removed = pending(api, own, "Remove Notes")
    publish(hidden)
    publish(removed)

    expect(post(api, f"{rb}/{hidden}/hide", mod, reason="bad language"), 200)
    item = resource(hidden)
    assert (item.status, item.review_note) == ("hidden", "bad language")
    assert len(actions("hide")) == 1
    expect(post(api, f"{rb}/{hidden}/hide", mod, reason="again"), 409)

    expect(post(api, f"{rb}/{removed}/remove", mod, reason="copyright"), 200)
    item = resource(removed)
    assert item.status == "hidden" and item.deleted_at is not None
    assert len(actions("remove")) == 1
    expect(post(api, f"{rb}/{removed}/restore", mod), 403)

    expect(post(api, f"{rb}/{removed}/restore", adm), 200)
    item = resource(removed)
    assert item.status == "published" and item.deleted_at is None
    assert item.published_at is not None and item.review_note is None
    assert len(actions("restore")) == 1
    expect(post(api, f"{rb}/{removed}/restore", adm), 409)
    expect(post(api, f"{rb}/{hidden}/remove", mod), 422)

    owner_deleted = pending(api, own, "Owner Deleted Notes")
    publish(owner_deleted)
    set_stats(owner_deleted, deleted_at=datetime.now(timezone.utc))
    expect(post(api, f"{rb}/{owner_deleted}/restore", adm), 409)
    assert len(actions("restore")) == 1


def test_report_inbox_and_decisions(api) -> None:
    own = register_verified(api, "report-admin-owner@example.test")
    mod = register_verified(api, "report-moderator@example.test")
    set_role("report-moderator@example.test", "moderator")
    rb = "/api/v1/admin/reports"
    first_item = pending(api, own, "Moderated Report One")
    second_item = pending(api, own, "Moderated Report Two")
    publish(first_item)
    publish(second_item)
    first = make_report(first_item, own)
    second = make_report(second_item, own, "reviewing")

    response = get(api, f"{rb}?status=open", mod)
    expect(response, 200)
    body = response.get_json()
    assert total(response) == 1
    assert body["data"][0]["resource_title"] == "Moderated Report One"
    assert body["data"][0]["reporter_display_name"] == "Aisha"
    expect(get(api, f"{rb}?status=unknown", mod), 422)

    expect(patch(api, f"{rb}/{first}", mod, status="dismissed"), 422)
    expect(patch(api, f"{rb}/{first}", mod, status="dismissed", note="   "), 422)
    decision = patch(
        api, f"{rb}/{first}", mod, status="dismissed", note="Not a problem."
    )
    expect(decision, 200)
    assert decision.get_json()["data"]["resolved_by_display_name"] == "Aisha"
    report = get_report(first)
    assert (report.status, report.resolution_note) == ("dismissed", "Not a problem.")
    assert str(report.resolved_by) == mod and report.resolved_at is not None
    assert len(actions("dismiss_report")) == 1

    expect(patch(api, f"{rb}/{second}", mod, status="resolved", note="Fixed."), 200)
    report = get_report(second)
    assert (report.status, report.resolution_note) == ("resolved", "Fixed.")
    assert len(actions("dismiss_report")) == 1
    expect(patch(api, f"{rb}/{second}", mod, status="resolved"), 409)
    expect(patch(api, f"{rb}/{uuid4()}", mod, status="resolved"), 404)
