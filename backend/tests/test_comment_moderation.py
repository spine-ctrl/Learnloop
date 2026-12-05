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
from app.models import Comment, ModerationAction, Resource, Session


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


def expect(response, code: int) -> None:
    assert response.status_code == code, response.get_json()


def resource(item_id: str) -> Resource:
    with session_scope() as database_session:
        return database_session.get(Resource, UUID(item_id))


def actions(name: str) -> list[ModerationAction]:
    with session_scope() as database_session:
        return database_session.scalars(
            select(ModerationAction).where(ModerationAction.action == name)
        ).all()


def make_comment(item_id: str, user_id: str) -> str:
    with session_scope() as database_session:
        comment = Comment(
            resource_id=UUID(item_id),
            user_id=UUID(user_id),
            body="Useful notes.",
            status="visible",
        )
        database_session.add(comment)
        database_session.commit()
        return str(comment.id)


def test_comment_moderation_keeps_count_and_writes_audit(api) -> None:
    own = register_verified(api, "comment-mod-owner@example.test")
    mod = register_verified(api, "comment-mod-moderator@example.test")
    set_role("comment-mod-moderator@example.test", "moderator")
    cb = "/api/v1/admin/comments"
    response = api(
        "POST",
        "/api/v1/resources",
        json={
            "kind": "link",
            "external_url": "https://www.youtube.com/watch?v=learnloop",
            "title": "Comment Moderation Notes",
            "description": DESCRIPTION,
            "category_id": category_id(),
            "grade": 10,
        },
        headers=as_user(own),
    )
    expect(response, 201)
    item_id = response.get_json()["data"]["id"]
    publish(item_id)
    first = make_comment(item_id, own)
    second = make_comment(item_id, own)
    set_stats(item_id, comment_count=2)

    def patch(comment_id: str, moderator_id: str, **payload):
        return api(
            "PATCH",
            f"{cb}/{comment_id}",
            json=payload,
            headers=as_user(moderator_id),
        )

    expect(patch(first, mod, status="hidden", reason="off topic"), 200)
    assert resource(item_id).comment_count == 1
    assert "off topic" in actions("hide_comment")[0].notes
    expect(patch(second, mod, status="removed", reason="abusive"), 200)
    assert resource(item_id).comment_count == 0
    assert len(actions("remove_comment")) == 1

    expect(patch(first, mod, status="visible", reason="why"), 422)
    expect(patch(first, mod, status="removed"), 422)
    expect(patch(str(uuid4()), mod, status="hidden", reason="why"), 404)
