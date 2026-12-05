from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy.orm import Session

from app.models import (
    Category,
    Collection,
    Report,
    Resource,
    SavedItem,
    StudyStatus,
    User,
    UserSubject,
)


@pytest.fixture()
def session(migrated_database: str):
    engine = create_engine(migrated_database)
    with Session(engine) as db_session:
        yield db_session
    engine.dispose()


def make_user(session: Session) -> User:
    user = User(
        email=f"constraint-{uuid4().hex}@example.test",
        password_hash="not-a-real-hash",
    )
    session.add(user)
    session.commit()
    return user


def make_resource(session: Session, **overrides) -> Resource:
    user = make_user(session)
    category = session.query(Category).filter(Category.slug == "mathematics").one()
    values = {
        "owner_id": user.id,
        "category_id": category.id,
        "title": f"Notes {uuid4().hex[:8]}",
        "kind": "file",
        "storage_key": f"file-{uuid4().hex}",
        "status": "published",
        "published_at": datetime.now(timezone.utc),
    }
    values.update(overrides)
    resource = Resource(**values)
    session.add(resource)
    session.commit()
    return resource


def test_user_role_check_rejects_unknown_role(session: Session) -> None:
    session.add(
        User(
            email=f"bad-role-{uuid4().hex}@example.test",
            password_hash="not-a-real-hash",
            role="owner",
        )
    )

    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_user_subjects_allow_at_most_three(session: Session) -> None:
    user = make_user(session)
    categories = session.query(Category).order_by(Category.sort_order).limit(4).all()
    for position, category in enumerate(categories[:3], start=1):
        session.add(
            UserSubject(user_id=user.id, category_id=category.id, position=position)
        )
    session.commit()

    session.add(UserSubject(user_id=user.id, category_id=categories[3].id, position=4))
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_file_resource_requires_a_storage_key(session: Session) -> None:
    user = make_user(session)
    category = session.query(Category).filter(Category.slug == "mathematics").one()
    session.add(
        Resource(
            owner_id=user.id,
            category_id=category.id,
            title="Missing file",
            kind="file",
            status="pending",
        )
    )

    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_link_resource_requires_an_external_url(session: Session) -> None:
    user = make_user(session)
    category = session.query(Category).filter(Category.slug == "mathematics").one()
    session.add(
        Resource(
            owner_id=user.id,
            category_id=category.id,
            title="Missing link",
            kind="link",
            file_type="video",
            status="pending",
        )
    )

    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_file_size_limit_is_enforced(session: Session) -> None:
    with pytest.raises(IntegrityError):
        make_resource(session, size_bytes=20 * 1024 * 1024 + 1)
    session.rollback()


def test_study_status_requires_a_saved_item(session: Session) -> None:
    resource = make_resource(session)
    user = make_user(session)
    session.add(
        StudyStatus(
            user_id=user.id,
            resource_id=resource.id,
            status="studied",
            studied_at=datetime.now(timezone.utc),
        )
    )

    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_study_status_requires_studied_at_when_studied(session: Session) -> None:
    resource = make_resource(session)
    user = make_user(session)
    session.add(SavedItem(user_id=user.id, resource_id=resource.id))
    session.flush()
    session.add(StudyStatus(user_id=user.id, resource_id=resource.id, status="studied"))

    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_collection_name_length_is_enforced(session: Session) -> None:
    user = make_user(session)
    session.add(Collection(user_id=user.id, name="x" * 61, visibility="private"))

    with pytest.raises((DataError, IntegrityError)):
        session.flush()
    session.rollback()


def test_one_open_report_per_resource_and_reporter(session: Session) -> None:
    resource = make_resource(session)
    user = make_user(session)
    session.add(
        Report(
            resource_id=resource.id,
            reporter_id=user.id,
            reason="spam",
            status="open",
        )
    )
    session.commit()

    session.add(
        Report(
            resource_id=resource.id,
            reporter_id=user.id,
            reason="duplicate",
            status="reviewing",
        )
    )
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()
