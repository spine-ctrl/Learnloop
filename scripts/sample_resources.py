# ruff: noqa: E501
"""Create sample accounts, their subjects, resources, tags and reviews."""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from app.config import Config
from app.core.security import hash_password
from app.models import (
    Category,
    Comment,
    Profile,
    Rating,
    Resource,
    ResourceTag,
    Tag,
    User,
    UserSubject,
)
from sample_common import stable_id, tag_slug, utcnow
from sample_content import RESOURCES, REVIEWS
from sample_files import sample_bytes, write_file
from sqlalchemy import delete, select

MIME_TYPES = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "png": "image/png",
    "jpg": "image/jpeg",
    "txt": "text/plain",
}


def ensure_account(session, email, password, name, role, grade, tint) -> User:
    account_id = stable_id(f"user:{email}")
    user = session.scalars(select(User).where(User.email == email)).one_or_none()
    if user is None:
        user = session.get(User, account_id)
    if user is None:
        user = User(
            id=account_id,
            email=email,
            password_hash=hash_password(password),
        )
        session.add(user)
    user.email = email
    user.password_hash = hash_password(password)
    user.role = role
    user.status = "active"
    user.email_verified_at = utcnow()
    user.failed_login_count = 0
    user.locked_until = None
    user.deleted_at = None
    session.flush()
    profile = session.get(Profile, user.id)
    if profile is None:
        profile = Profile(user_id=user.id, display_name=name)
        session.add(profile)
    profile.display_name = name
    profile.grade = grade
    profile.language = "English"
    profile.avatar_tint = tint
    profile.bio = f"{name} shares learning resources on LearnLoop."
    return user


def replace_subjects(session, user, categories: dict[str, Category], slugs) -> None:
    session.execute(delete(UserSubject).where(UserSubject.user_id == user.id))
    for position, category_slug in enumerate(slugs, start=1):
        session.add(
            UserSubject(
                user_id=user.id,
                category_id=categories[category_slug].id,
                position=position,
            )
        )


def get_tag(session, name: str) -> Tag:
    value = tag_slug(name)[:80]
    tag = session.scalars(select(Tag).where(Tag.slug == value)).one_or_none()
    if tag is None:
        tag = Tag(id=stable_id(f"tag:{value}"), name=name.title(), slug=value)
        session.add(tag)
        session.flush()
    return tag


def review_map() -> dict[str, list[tuple[str, int, str]]]:
    values: dict[str, list[tuple[str, int, str]]] = {}
    for key, email, rating, review in REVIEWS:
        values.setdefault(key, []).append((email, rating, review))
    return values


def upsert_resources(session, config: Config, categories, users) -> dict[str, Resource]:
    resources: dict[str, Resource] = {}
    reviews = review_map()
    now = utcnow()
    for row in RESOURCES:
        (
            key,
            title,
            category_slug,
            grade,
            language,
            file_type,
            status,
            owner_email,
            description,
            views,
            downloads,
            days_ago,
            tags,
        ) = row
        resource = session.get(Resource, stable_id(f"resource:{key}"))
        if resource is None:
            resource = Resource(
                id=stable_id(f"resource:{key}"),
                owner_id=users[owner_email].id,
                category_id=categories[category_slug].id,
                title=title,
                kind="file",
                status=status,
            )
            session.add(resource)
        resource.owner_id = users[owner_email].id
        resource.category_id = categories[category_slug].id
        resource.title = title
        resource.description = description
        resource.grade = grade
        resource.language = language
        resource.board = "CBSE" if grade >= 6 else None
        resource.locality = "Pune" if key.endswith("notes") else None
        resource.status = status
        resource.kind = "link" if file_type == "video" else "file"
        resource.file_type = file_type
        resource.mime_type = "video/mp4" if file_type == "video" else MIME_TYPES.get(file_type)
        resource.original_filename = f"{key}.{file_type}" if file_type != "video" else None
        resource.external_url = (
            f"https://www.youtube.com/watch?v=learnloop-{key}" if file_type == "video" else None
        )
        resource.storage_key = None if file_type == "video" else f"dev-samples/{key}.{file_type}"
        content = None if file_type == "video" else sample_bytes(file_type, title)
        resource.size_bytes = len(content) if content is not None else None
        resource.checksum_sha256 = None
        resource.view_count = views
        resource.download_count = downloads
        resource.published_at = now - timedelta(days=days_ago) if status == "published" else None
        resource.created_at = now - timedelta(days=days_ago + 1)
        resource.reviewed_at = now - timedelta(days=days_ago) if status != "pending" else None
        resource.review_note = (
            "Add a brighter title and credit the source."
            if status == "needs_changes"
            else ("Credit the original author before uploading." if status == "rejected" else None)
        )
        ratings = reviews.get(key, [])
        resource.rating_sum = sum(rating for _, rating, _ in ratings)
        resource.rating_count = len(ratings)
        resource.average_rating = Decimal(
            str(round(resource.rating_sum / resource.rating_count, 2)) if ratings else "0"
        )
        resource.comment_count = len(ratings)
        if content is not None:
            write_file(config, resource.storage_key, content)
        session.flush()
        resources[key] = resource

        session.execute(delete(ResourceTag).where(ResourceTag.resource_id == resource.id))
        for name in tags:
            session.add(ResourceTag(resource_id=resource.id, tag_id=get_tag(session, name).id))
    return resources


def replace_reviews(session, resources: dict[str, Resource]) -> None:
    resource_ids = [resource.id for resource in resources.values()]
    for model in (Rating, Comment):
        session.execute(delete(model).where(model.resource_id.in_(resource_ids)))
    users = {user.email: user for user in session.scalars(select(User)).all()}
    for key, email, rating, review in REVIEWS:
        resource = resources[key]
        session.add(
            Rating(
                id=stable_id(f"rating:{key}:{email}"),
                resource_id=resource.id,
                user_id=users[email].id,
                rating=rating,
                review=review,
            )
        )
        session.add(
            Comment(
                id=stable_id(f"comment:{key}:{email}"),
                resource_id=resource.id,
                user_id=users[email].id,
                body="Thanks for sharing this — it helped my revision.",
            )
        )
