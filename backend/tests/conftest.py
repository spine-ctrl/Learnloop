from __future__ import annotations

import io
import os
import subprocess
import sys
from collections.abc import Iterator
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from werkzeug.datastructures import FileStorage

from app import create_app
from app.config import Config
from app.core.rate_limit import rate_limiter
from app.seed import seed_categories

BACKEND_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_TEST_URL = (
    "postgresql+psycopg://learnloop:test-only@127.0.0.1:5432/learnloop_test"
)


def test_database_url() -> str:
    return os.getenv("TEST_DATABASE_URL", DEFAULT_TEST_URL)


def psycopg_url(database_url: str) -> str:
    return (
        make_url(database_url)
        .set(drivername="postgresql")
        .render_as_string(hide_password=False)
    )


def run_backend_command(database_url: str, *args: str) -> str:
    environment = os.environ.copy()
    environment["DATABASE_URL"] = database_url
    result = subprocess.run(
        [sys.executable, "-m", *args],
        cwd=BACKEND_ROOT,
        env=environment,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    return result.stdout


@pytest.fixture()
def settings(tmp_path) -> Config:
    return Config(
        database_url=test_database_url(),
        test_database_url=test_database_url(),
        secret_key="test-secret-key",
        environment="test",
        storage_dir=str(tmp_path / "uploads"),
    )


@pytest.fixture()
def app(settings: Config):
    application = create_app(settings)
    application.config["TESTING"] = True
    return application


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture(scope="module")
def migrated_database() -> Iterator[str]:
    base_url = make_url(test_database_url())
    name = f"learnloop_migration_{uuid4().hex}"
    admin_url = base_url.set(
        drivername="postgresql", database="postgres"
    ).render_as_string(hide_password=False)

    with psycopg.connect(admin_url, autocommit=True) as admin:
        admin.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))

    database_url = base_url.set(database=name).render_as_string(hide_password=False)
    try:
        run_backend_command(
            database_url, "alembic", "-c", "alembic.ini", "upgrade", "head"
        )
        run_backend_command(database_url, "app.seed")
        yield database_url
    finally:
        with psycopg.connect(admin_url, autocommit=True) as admin:
            admin.execute(
                sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(
                    sql.Identifier(name)
                )
            )


def reset_database(database_url: str) -> None:
    engine = create_engine(database_url)
    try:
        with engine.begin() as connection:
            names = [
                row[0]
                for row in connection.execute(
                    text(
                        "SELECT tablename FROM pg_tables "
                        "WHERE schemaname = 'public' AND tablename <> 'alembic_version'"
                    )
                ).fetchall()
            ]
            if names:
                quoted = ", ".join(
                    connection.dialect.identifier_preparer.quote_identifier(name)
                    for name in names
                )
                connection.execute(
                    text(f"TRUNCATE TABLE {quoted} RESTART IDENTITY CASCADE")
                )
    finally:
        engine.dispose()


@pytest.fixture()
def clean_client(migrated_database: str, tmp_path):
    reset_database(migrated_database)
    settings = Config(
        database_url=migrated_database,
        test_database_url=migrated_database,
        secret_key="test-secret-key",
        environment="test",
        storage_dir=str(tmp_path / "uploads"),
    )
    application = create_app(settings)
    application.config["TESTING"] = True
    seed_categories()
    rate_limiter.reset()
    return application.test_client()


@pytest.fixture()
def api(clean_client):
    def call(method: str, path: str, **kwargs):
        csrf = clean_client.get("/api/v1/auth/csrf").get_json()["data"]["csrf_token"]
        headers = dict(kwargs.pop("headers", {}))
        headers.setdefault("X-CSRF-Token", csrf)
        files = kwargs.pop("files", None)
        if files:
            data = kwargs.pop("data", None)
            if data is None:
                data = {}
            elif hasattr(data, "to_dict"):
                data = data.to_dict(flat=False)
            else:
                data = dict(data)
            for name, value in files.items():
                filename, content, mime = value
                data[name] = FileStorage(
                    stream=io.BytesIO(content), filename=filename, content_type=mime
                )
            kwargs["data"] = data
        caller = getattr(clean_client, method.lower())
        return caller(path, headers=headers, **kwargs)

    return call
