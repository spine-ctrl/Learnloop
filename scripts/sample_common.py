"""Shared helpers for the development sample data modules."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import NAMESPACE_URL, UUID, uuid5

NAMESPACE = uuid5(NAMESPACE_URL, "https://learnloop.test/dev-sample/v1")


def stable_id(value: str) -> UUID:
    return uuid5(NAMESPACE, value)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def tag_slug(value: str) -> str:
    return "".join(
        character if character.isalnum() else "-" for character in value.lower()
    ).strip("-")
