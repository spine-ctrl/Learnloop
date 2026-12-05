from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from resource_helpers import (
    DESCRIPTION,
    add_link,
    published_link,
    register_verified,
    set_stats,
)
from sqlalchemy import select

from app.core.security import generate_token, hash_token
from app.db import session_scope
from app.models import Comment, Rating, Resource, Session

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


def resource(resource_id: str) -> Resource:
    with session_scope() as database_session:
        return database_session.get(Resource, UUID(resource_id))


def set_comment_age(comment_id: str, minutes: int) -> None:
    with session_scope() as database_session:
        comment = database_session.get(Comment, UUID(comment_id))
        assert comment is not None
        moment = datetime.now(timezone.utc) - timedelta(minutes=minutes)
        comment.created_at = moment
        comment.updated_at = moment
        database_session.commit()


def put_rating(api, item_id: str, user_id: str, value: int, review: str | None = None):
    payload = {"rating": value}
    if review is not None:
        payload["review"] = review
    return api(
        "PUT",
        f"/api/v1/resources/{item_id}/rating",
        json=payload,
        headers=as_user(user_id),
    )


def add_comment(api, item_id: str, user_id: str, body: str):
    return api(
        "POST",
        f"/api/v1/resources/{item_id}/comments",
        json={"body": body},
        headers=as_user(user_id),
    )


def edit_comment(api, comment_id: str, user_id: str, body: str):
    return api(
        "PATCH",
        f"/api/v1/comments/{comment_id}",
        json={"body": body},
        headers=as_user(user_id),
    )


def delete_comment(api, comment_id: str, user_id: str):
    return api("DELETE", f"/api/v1/comments/{comment_id}", headers=as_user(user_id))


def report(api, item_id: str, user_id: str, reason: str, details: str | None = None):
    payload = {"reason": reason}
    if details is not None:
        payload["details"] = details
    return api(
        "POST",
        f"/api/v1/resources/{item_id}/reports",
        json=payload,
        headers=as_user(user_id),
    )


def test_rating_replace_and_average_recalculation(api, clean_client) -> None:
    owner = register_verified(api, "rating-owner@example.test")
    reviewer = register_verified(api, "rating-reviewer@example.test")
    item_id = published_link(api, "Rating Recalculation Notes")["id"]
    summary_url = f"/api/v1/resources/{item_id}/ratings"

    empty = clean_client.get(summary_url)
    assert empty.status_code == 200
    assert empty.get_json()["data"] == {"count": 0, "average": 0, "reviews": []}

    first = put_rating(api, item_id, owner, 5, "Very useful.")
    assert first.status_code == 200, first.get_json()
    assert first.get_json()["data"] == {
        "rating": 5,
        "review": "Very useful.",
        "average": 5,
        "count": 1,
    }
    listing = clean_client.get(summary_url).get_json()
    assert (listing["data"]["count"], listing["data"]["average"]) == (1, 5)
    review = listing["data"]["reviews"][0]
    assert (review["user_id"], review["display_name"]) == (owner, "Aisha")
    assert (review["rating"], review["review"]) == (5, "Very useful.")
    assert listing["meta"]["total"] == 1

    replacement = put_rating(api, item_id, owner, 3, "Updated after rereading.")
    assert replacement.status_code == 200
    assert replacement.get_json()["data"]["count"] == 1
    assert replacement.get_json()["data"]["average"] == 3
    assert resource(item_id).rating_sum == 3
    with session_scope() as database_session:
        rows = database_session.scalars(
            select(Rating).where(
                Rating.user_id == UUID(owner), Rating.resource_id == UUID(item_id)
            )
        ).all()
        assert len(rows) == 1

    second = put_rating(api, item_id, reviewer, 4)
    assert second.get_json()["data"] == {
        "rating": 4,
        "review": None,
        "average": 3.5,
        "count": 2,
    }
    assert resource(item_id).rating_sum == 7
    assert resource(item_id).rating_count == 2


def test_rating_deletion_and_visible_only_summary(api, clean_client) -> None:
    owner = register_verified(api, "delete-owner@example.test")
    reviewer = register_verified(api, "delete-reviewer@example.test")
    item_id = published_link(api, "Rating Deletion Notes")["id"]
    rating_url = f"/api/v1/resources/{item_id}/rating"
    assert put_rating(api, item_id, owner, 5).status_code == 200
    assert put_rating(api, item_id, reviewer, 3).status_code == 200

    with session_scope() as database_session:
        hidden = database_session.scalars(
            select(Rating).where(
                Rating.user_id == UUID(reviewer), Rating.resource_id == UUID(item_id)
            )
        ).one()
        hidden.status = "hidden"
        database_session.commit()
    summary = clean_client.get(f"/api/v1/resources/{item_id}/ratings").get_json()
    assert (summary["data"]["count"], summary["data"]["average"]) == (1, 5)
    assert len(summary["data"]["reviews"]) == 1

    deleted = api("DELETE", rating_url, headers=as_user(owner))
    assert deleted.status_code == 200
    assert deleted.get_json()["data"]["message"] == "Rating removed."
    after = clean_client.get(f"/api/v1/resources/{item_id}/ratings").get_json()
    assert (after["data"]["count"], after["data"]["average"]) == (0, 0)
    assert (resource(item_id).rating_sum, resource(item_id).rating_count) == (0, 0)
    assert api("DELETE", rating_url, headers=as_user(owner)).status_code == 404
    assert api("DELETE", rating_url, headers=as_user(reviewer)).status_code == 200


def test_comments_create_edit_window_and_permissions(api, clean_client) -> None:
    author = register_verified(api, "comment-author@example.test")
    other = register_verified(api, "comment-other@example.test")
    item_id = published_link(api, "Comment Permission Notes")["id"]

    invalid = add_comment(api, item_id, author, "   ")
    assert invalid.status_code == 422
    assert invalid.get_json()["errors"][0]["field"] == "body"

    created = add_comment(api, item_id, author, "This helped me revise.")
    assert created.status_code == 200, created.get_json()
    comment_id = created.get_json()["data"]["id"]
    assert created.get_json()["data"]["user_id"] == author
    assert created.get_json()["data"]["display_name"] == "Aisha"
    assert resource(item_id).comment_count == 1

    listing = clean_client.get(f"/api/v1/resources/{item_id}/comments").get_json()
    assert listing["data"][0]["body"] == "This helped me revise."
    assert "updated_at" in listing["data"][0]
    assert "can_edit" not in listing["data"][0]

    assert edit_comment(api, comment_id, other, "Not mine.").status_code == 403
    set_comment_age(comment_id, 16)
    expired = edit_comment(api, comment_id, author, "Too late.")
    assert expired.status_code == 422
    assert expired.get_json()["errors"][0]["field"] == "body"
    set_comment_age(comment_id, 5)
    edited = edit_comment(api, comment_id, author, "Even better notes.")
    assert edited.status_code == 200
    assert edited.get_json()["data"]["body"] == "Even better notes."

    assert delete_comment(api, comment_id, other).status_code == 403
    assert delete_comment(api, comment_id, author).status_code == 200
    assert resource(item_id).comment_count == 0
    assert (
        clean_client.get(f"/api/v1/resources/{item_id}/comments").get_json()["data"]
        == []
    )
    assert delete_comment(api, comment_id, author).status_code == 404


def test_report_reasons_duplicate_conflict_and_validation(api, clean_client) -> None:
    register_verified(api, "report-owner@example.test")
    reporter = register_verified(api, "report-reporter@example.test")
    reasons = "broken_file copyright inappropriate spam duplicate other".split()
    items = [published_link(api, f"Report Topic {reason}") for reason in reasons]
    for reason, item in zip(reasons, items, strict=True):
        response = report(api, item["id"], reporter, reason, "Please review.")
        assert response.status_code == 200, response.get_json()
        data = response.get_json()["data"]
        assert (data["reason"], data["status"], data["details"]) == (
            reason,
            "open",
            "Please review.",
        )

    duplicate = report(api, items[0]["id"], reporter, "spam")
    assert duplicate.status_code == 409
    assert duplicate.get_json()["code"] == "CONFLICT"
    assert report(api, items[0]["id"], reporter, "unknown").status_code == 422
    assert report(api, items[0]["id"], reporter, "spam", "x" * 2001).status_code == 422


def test_community_requires_verified_users_and_public_resource(
    api, clean_client
) -> None:
    owner = register_verified(api, "visibility-owner@example.test")
    pending_id = add_link(
        api, title="Pending Community Notes", description=DESCRIPTION
    )["id"]
    published_id = published_link(api, "Published Community Notes")["id"]
    set_stats(published_id, deleted_at=datetime.now(timezone.utc))
    unverified_signup = api(
        "POST",
        "/api/v1/auth/register",
        json={
            "email": "visibility-unverified@example.test",
            "password": PASSWORD,
            "display_name": "New Student",
        },
    )
    assert unverified_signup.status_code == 201

    for path in (
        f"/api/v1/resources/{pending_id}/ratings",
        f"/api/v1/resources/{pending_id}/comments",
        f"/api/v1/resources/{published_id}/ratings",
        f"/api/v1/resources/{uuid4()}/comments",
    ):
        assert clean_client.get(path).status_code == 404

    assert put_rating(api, pending_id, owner, 5).status_code == 404
    assert add_comment(api, pending_id, owner, "Hidden.").status_code == 404
    assert report(api, pending_id, owner, "spam").status_code == 404

    with session_scope() as database_session:
        hidden_comment = Comment(
            resource_id=UUID(pending_id),
            user_id=UUID(owner),
            body="A comment on a hidden resource.",
            status="visible",
        )
        database_session.add(hidden_comment)
        database_session.commit()
        comment_id = str(hidden_comment.id)
    assert edit_comment(api, comment_id, owner, "hidden").status_code == 404
    assert delete_comment(api, comment_id, owner).status_code == 404

    unverified = api(
        "PUT",
        f"/api/v1/resources/{pending_id}/rating",
        json={"rating": 5},
    )
    assert unverified.status_code == 403
    assert unverified.get_json()["code"] == "EMAIL_NOT_VERIFIED"

    clean_client.delete_cookie("ll_session", path="/")
    guest = api(
        "POST",
        f"/api/v1/resources/{pending_id}/comments",
        json={"body": "Guest comment."},
    )
    assert guest.status_code == 401
