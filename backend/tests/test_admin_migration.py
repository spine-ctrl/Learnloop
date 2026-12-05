from __future__ import annotations

import psycopg

from tests.conftest import psycopg_url, run_backend_command

B6_ACTIONS = ("change_role", "revoke_sessions", "announcement", "category")


def check_constraints(database_url: str) -> list[str]:
    with psycopg.connect(psycopg_url(database_url)) as connection:
        rows = connection.execute(
            "SELECT conname FROM pg_constraint "
            "WHERE conrelid = 'moderation_actions'::regclass AND contype = 'c'"
        ).fetchall()
    return [row[0] for row in rows]


def insert_actions(database_url: str, actions: tuple[str, ...]) -> None:
    with psycopg.connect(psycopg_url(database_url)) as connection:
        for action in actions:
            connection.execute(
                "INSERT INTO moderation_actions (action) VALUES (%s)", (action,)
            )


def count_actions(database_url: str) -> int:
    with psycopg.connect(psycopg_url(database_url)) as connection:
        return int(
            connection.execute("SELECT count(*) FROM moderation_actions").fetchone()[0]
        )


def test_admin_action_downgrade_removes_b6_values(migrated_database: str) -> None:
    insert_actions(migrated_database, B6_ACTIONS)
    assert check_constraints(migrated_database) == ["action_valid"]

    run_backend_command(
        migrated_database, "alembic", "-c", "alembic.ini", "downgrade", "b1a07"
    )
    assert check_constraints(migrated_database) == ["action_valid"]
    assert count_actions(migrated_database) == 0

    run_backend_command(
        migrated_database, "alembic", "-c", "alembic.ini", "upgrade", "head"
    )
    insert_actions(migrated_database, ("announcement",))
    assert check_constraints(migrated_database) == ["action_valid"]
    assert count_actions(migrated_database) == 1
