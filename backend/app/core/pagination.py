from __future__ import annotations

from collections.abc import Mapping

from app.core.errors import ApiError

DEFAULT_PAGE = 1
DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 50


def invalid_paging(field: str, message: str) -> ApiError:
    return ApiError(
        422,
        "VALIDATION_FAILED",
        "Validation failed",
        "Check the paging parameters.",
        errors=[{"field": field, "message": message}],
    )


def parse_paging(args: Mapping[str, str]) -> tuple[int, int]:
    try:
        page = int(args.get("page", DEFAULT_PAGE))
        page_size = int(args.get("page_size", DEFAULT_PAGE_SIZE))
    except TypeError, ValueError:
        raise invalid_paging(
            "page", "Page and page_size must be whole numbers."
        ) from None
    if page < 1:
        raise invalid_paging("page", "Page must be 1 or greater.")
    if not 1 <= page_size <= MAX_PAGE_SIZE:
        raise invalid_paging("page_size", "page_size must be between 1 and 50.")
    return page, page_size


def pagination_meta(page: int, page_size: int, total: int) -> dict:
    return {
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": (total + page_size - 1) // page_size,
    }
