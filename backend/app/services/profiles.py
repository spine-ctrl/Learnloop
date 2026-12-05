from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, select

from app.core.errors import ApiError
from app.core.pagination import pagination_meta
from app.db import session_scope
from app.models import Category, Profile, Resource, User, UserSubject
from app.services import dashboard
from app.services.serializers import serialize_resource


def missing() -> ApiError:
    return ApiError(404, "NOT_FOUND", "Contributor not found", "No such contributor.")


def find_user(database_session, user_id: UUID) -> User:
    user = database_session.scalars(
        select(User).where(User.id == user_id, User.deleted_at.is_(None))
    ).one_or_none()
    if user is None:
        raise missing()
    return user


def public_profile(user_id: UUID) -> dict:
    with session_scope() as database_session:
        user = find_user(database_session, user_id)
        profile = database_session.get(Profile, user_id)
        subject = database_session.scalars(
            select(Category.name)
            .join(UserSubject, UserSubject.category_id == Category.id)
            .where(UserSubject.user_id == user_id)
            .order_by(UserSubject.position)
            .limit(1)
        ).first()
        published = int(
            database_session.scalar(
                select(func.count())
                .select_from(Resource)
                .where(
                    Resource.owner_id == user_id,
                    Resource.status == "published",
                    Resource.deleted_at.is_(None),
                )
            )
            or 0
        )
        return {
            "id": str(user.id),
            "display_name": profile.display_name if profile else "Deleted user",
            "bio": profile.bio if profile else None,
            "grade": profile.grade if profile else None,
            "avatar_tint": profile.avatar_tint if profile else "sky",
            "main_subject": subject,
            "published_count": published,
            "joined_at": user.created_at,
        }


def resources(user_id: UUID, page: int, page_size: int) -> tuple[list[dict], dict]:
    conditions = (
        Resource.owner_id == user_id,
        Resource.status == "published",
        Resource.deleted_at.is_(None),
    )
    with session_scope() as database_session:
        find_user(database_session, user_id)
        total = int(
            database_session.scalar(
                select(func.count()).select_from(Resource).where(*conditions)
            )
            or 0
        )
        rows = database_session.scalars(
            select(Resource)
            .where(*conditions)
            .order_by(
                Resource.published_at.desc().nullslast(), Resource.created_at.desc()
            )
            .limit(page_size)
            .offset((page - 1) * page_size)
        ).all()
        data = [serialize_resource(database_session, row) for row in rows]
    return data, pagination_meta(page, page_size, total)


def top(limit: int) -> list[dict]:
    return dashboard.top_contributors(limit)
