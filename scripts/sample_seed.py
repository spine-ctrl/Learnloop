# ruff: noqa: E501
"""Build the full development sample data set."""

from __future__ import annotations

from app.config import Config
from app.db import init_db, session_scope
from app.models import Category, Resource
from app.seed import seed_categories
from sample_activity import (
    replace_events,
    replace_library,
    replace_operations,
    replace_reports,
    replace_searches,
)
from sample_content import ACCOUNTS, RESOURCES
from sample_resources import (
    ensure_account,
    replace_reviews,
    replace_subjects,
    upsert_resources,
)
from sqlalchemy import func, select


def seed_sample(config: Config) -> dict[str, int]:
    init_db(config.database_url)
    seed_categories()
    with session_scope() as session:
        categories = {
            category.slug: category for category in session.scalars(select(Category)).all()
        }
        users = {}
        for email, password, name, role, grade, tint, _subjects in ACCOUNTS:
            users[email] = ensure_account(session, email, password, name, role, grade, tint)
        session.flush()
        for email, _password, _name, _role, _grade, _tint, subjects in ACCOUNTS:
            replace_subjects(session, users[email], categories, subjects)
        resources = upsert_resources(session, config, categories, users)
        replace_reviews(session, resources)
        replace_reports(session, resources)
        student = users["student@learnloop.test"]
        replace_library(session, resources, student)
        replace_events(session, resources, student)
        replace_searches(session, student)
        replace_operations(session, users)
        session.commit()
        published = int(
            session.scalar(
                select(func.count())
                .select_from(Resource)
                .where(Resource.status == "published")
            )
            or 0
        )
    return {"resources": len(RESOURCES), "published": published, "accounts": len(ACCOUNTS)}
