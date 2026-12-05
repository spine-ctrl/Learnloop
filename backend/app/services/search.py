from __future__ import annotations

import re
from collections.abc import Mapping
from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import cast, func, nullslast, or_, select
from sqlalchemy.dialects.postgresql import REGCONFIG

from app.core.errors import ApiError
from app.core.limits import FILE_EXTENSION_ALIASES, FILE_MIMES
from app.core.pagination import pagination_meta, parse_paging
from app.db import session_scope
from app.models import Category, Resource, ResourceTag, Search, Tag
from app.services.serializers import serialize_resource
from app.services.taxonomy import LEVELS

SORTS = ("relevance", "newest", "most_viewed", "most_downloaded", "top_rated")
MIN_RATINGS_FOR_TOP = 3
FILE_TYPES = {
    **{name: (name,) for name in FILE_MIMES},
    **{name: (mapped,) for name, mapped in FILE_EXTENSION_ALIASES.items()},
    "image": ("jpg", "png"),
    "jpeg": ("jpg",),
    "video": ("video",),
}


@dataclass(frozen=True, slots=True)
class SearchParams:
    query: str
    category: str
    grade: int | None
    level: str
    language: str
    file_types: tuple[str, ...]
    tags: tuple[str, ...]
    min_rating: int | None
    owner_id: UUID | None
    sort: str
    page: int
    page_size: int


def invalid(field: str, message: str) -> ApiError:
    return ApiError(
        422,
        "VALIDATION_FAILED",
        "Validation failed",
        "Check the search parameters.",
        errors=[{"field": field, "message": message}],
    )


def values_for(args: Mapping[str, str], name: str) -> list[str]:
    getter = getattr(args, "getlist", None)
    raw = getter(name) if getter else [args.get(name)]
    values: list[str] = []
    for item in raw or []:
        for part in str(item or "").split(","):
            value = part.strip()
            if value and value not in values:
                values.append(value)
    return values


def optional_int(args: Mapping[str, str], name: str, low: int, high: int) -> int | None:
    raw = args.get(name)
    if raw in (None, ""):
        return None
    try:
        value = int(raw)
    except TypeError, ValueError:
        raise invalid(name, f"Use a whole number from {low} to {high}.") from None
    if not low <= value <= high:
        raise invalid(name, f"Use a whole number from {low} to {high}.")
    return value


def parse_params(args: Mapping[str, str]) -> SearchParams:
    query = str(args.get("q") or "").strip()
    if 0 < len(query) < 2:
        raise invalid("q", "Use at least 2 characters.")
    grade = optional_int(args, "grade", 1, 12)
    min_rating = optional_int(args, "min_rating", 1, 5)
    level = str(args.get("level") or "").strip()
    if level and level not in LEVELS:
        raise invalid("level", "Choose a valid academic level.")
    sort = str(args.get("sort") or "newest").strip() or "newest"
    if sort not in SORTS:
        raise invalid("sort", "Choose a valid sort order.")

    file_types: list[str] = []
    for value in values_for(args, "file_type"):
        mapped = FILE_TYPES.get(value.lower())
        if mapped is None:
            raise invalid("file_type", "Choose a supported file type.")
        for name in mapped:
            if name not in file_types:
                file_types.append(name)

    tags: list[str] = []
    for value in values_for(args, "tag"):
        slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")[:40]
        if slug and slug not in tags:
            tags.append(slug)
    if len(tags) > 8:
        raise invalid("tag", "Use at most 8 tags.")

    owner_raw = str(args.get("owner_id") or "").strip()
    try:
        owner_id = UUID(owner_raw) if owner_raw else None
    except ValueError:
        raise invalid("owner_id", "Choose a valid contributor.") from None

    page, page_size = parse_paging(args)
    return SearchParams(
        query=query,
        category=str(args.get("category") or "").strip(),
        grade=grade,
        level=level,
        language=str(args.get("language") or "").strip().lower(),
        file_types=tuple(file_types),
        tags=tuple(tags),
        min_rating=min_rating,
        owner_id=owner_id,
        sort=sort,
        page=page,
        page_size=page_size,
    )


def filters_for_log(params: SearchParams) -> dict:
    values = {
        "category": params.category,
        "grade": params.grade,
        "level": params.level,
        "language": params.language,
        "file_type": list(params.file_types),
        "tag": list(params.tags),
        "min_rating": params.min_rating,
        "owner_id": str(params.owner_id) if params.owner_id else None,
        "sort": params.sort if params.sort != "newest" else None,
    }
    return {key: value for key, value in values.items() if value not in (None, "", [])}


def build_conditions(params: SearchParams):
    conditions = [Resource.status == "published", Resource.deleted_at.is_(None)]
    rank = None
    if params.query:
        tsquery = func.websearch_to_tsquery(cast("english", REGCONFIG), params.query)
        rank = func.ts_rank_cd(Resource.search_vector, tsquery)
        conditions.append(
            or_(
                Resource.search_vector.op("@@")(tsquery),
                Resource.title.op("%")(params.query),
            )
        )
    if params.category:
        conditions.append(
            Resource.category_id.in_(
                select(Category.id).where(Category.slug == params.category)
            )
        )
    if params.grade is not None:
        conditions.append(Resource.grade == params.grade)
    if params.level:
        conditions.append(Resource.academic_level == params.level)
    if params.language:
        conditions.append(func.lower(Resource.language) == params.language)
    if params.file_types:
        conditions.append(Resource.file_type.in_(params.file_types))
    if params.min_rating is not None:
        conditions.append(Resource.average_rating >= params.min_rating)
    if params.owner_id is not None:
        conditions.append(Resource.owner_id == params.owner_id)
    if params.tags:
        tagged = (
            select(ResourceTag.resource_id)
            .join(Tag, Tag.id == ResourceTag.tag_id)
            .where(Tag.slug.in_(params.tags))
            .group_by(ResourceTag.resource_id)
            .having(func.count(func.distinct(Tag.slug)) == len(params.tags))
        )
        conditions.append(Resource.id.in_(tagged))
    if params.sort == "top_rated":
        conditions.append(Resource.rating_count >= MIN_RATINGS_FOR_TOP)
    return conditions, rank


def ordering(sort: str, rank):
    recent = nullslast(Resource.published_at.desc())
    if sort == "relevance" and rank is not None:
        return (rank.desc(), recent, Resource.created_at.desc())
    if sort == "most_viewed":
        return (Resource.view_count.desc(), recent, Resource.created_at.desc())
    if sort == "most_downloaded":
        return (Resource.download_count.desc(), recent, Resource.created_at.desc())
    if sort == "top_rated":
        return (
            Resource.average_rating.desc(),
            Resource.rating_count.desc(),
            recent,
        )
    return (recent, Resource.created_at.desc())


def search_resources(
    args: Mapping[str, str], user_id: UUID | None
) -> tuple[list[dict], dict]:
    params = parse_params(args)
    with session_scope() as database_session:
        conditions, rank = build_conditions(params)
        total = int(
            database_session.scalar(
                select(func.count()).select_from(Resource).where(*conditions)
            )
            or 0
        )
        rows = database_session.scalars(
            select(Resource)
            .where(*conditions)
            .order_by(*ordering(params.sort, rank))
            .offset((params.page - 1) * params.page_size)
            .limit(params.page_size)
        ).all()
        data = [serialize_resource(database_session, row) for row in rows]
        filters = filters_for_log(params)
        if params.query or filters:
            database_session.add(
                Search(
                    user_id=user_id,
                    query=params.query,
                    filters=filters,
                    result_count=total,
                )
            )
            database_session.commit()
    return data, pagination_meta(params.page, params.page_size, total)
