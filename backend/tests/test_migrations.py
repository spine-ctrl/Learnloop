from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

import psycopg
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.models import Category, Resource, User
from tests.conftest import psycopg_url, run_backend_command

EXPECTED_CATEGORIES = (
    "Mathematics",
    "Science",
    "Languages",
    "Computer Science",
    "Social Studies",
    "Exam Preparation",
    "Skills and Vocational",
    "Other",
)


def make_rows(session: Session) -> tuple[str, str]:
    suffix = uuid4().hex[:8]
    user = User(
        email=f"migration-{suffix}@example.test",
        password_hash="not-a-real-hash",
    )
    session.add(user)
    session.flush()
    category = session.query(Category).filter(Category.slug == "mathematics").one()
    resource = Resource(
        owner_id=user.id,
        category_id=category.id,
        title="Algebra practice",
        description="Linear equations and worked examples.",
        grade=8,
        kind="file",
        file_type="pdf",
        storage_key=f"algebra-{suffix}",
        status="published",
        published_at=datetime.now(timezone.utc),
    )
    session.add(resource)
    session.commit()
    return str(user.id), str(resource.id)


def test_migrations_apply_to_empty_database(migrated_database: str) -> None:
    with psycopg.connect(psycopg_url(migrated_database)) as connection:
        tables = {
            row[0]
            for row in connection.execute(
                "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
            ).fetchall()
        }

    assert {
        "users",
        "resources",
        "ratings",
        "views",
        "saved_items",
        "collections",
        "announcements",
    } <= tables


def test_upgrade_head_is_safe_to_rerun(migrated_database: str) -> None:
    output = run_backend_command(
        migrated_database, "alembic", "-c", "alembic.ini", "upgrade", "head"
    )

    assert "Running upgrade" not in output


def test_seed_categories_are_repeatable(migrated_database: str) -> None:
    run_backend_command(migrated_database, "app.seed")
    run_backend_command(migrated_database, "app.seed")

    with psycopg.connect(psycopg_url(migrated_database)) as connection:
        rows = connection.execute(
            "SELECT name, tint, sort_order FROM categories ORDER BY sort_order"
        ).fetchall()

    assert tuple(row[0] for row in rows) == EXPECTED_CATEGORIES
    assert rows[0][1:] == ("sky", 1)
    assert len(rows) == 8


def test_generated_columns_and_search_index_work(migrated_database: str) -> None:
    run_backend_command(migrated_database, "app.seed")
    engine = create_engine(migrated_database)
    try:
        with Session(engine) as session:
            _, resource_id = make_rows(session)
            level = session.execute(
                text("SELECT academic_level FROM resources WHERE id = :id"),
                {"id": resource_id},
            ).scalar_one()
            matches = (
                session.execute(
                    text(
                        "SELECT title FROM resources "
                        "WHERE search_vector @@ websearch_to_tsquery('english', :query)"
                    ),
                    {"query": "algebra equations"},
                )
                .scalars()
                .all()
            )

        assert level == "middle"
        assert matches == ["Algebra practice"]
    finally:
        engine.dispose()
