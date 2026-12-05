from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.models import Base as Base

_engine: Engine | None = None
_session_factory: sessionmaker | None = None


def init_db(database_url: str) -> None:
    global _engine, _session_factory
    _engine = create_engine(
        database_url,
        pool_pre_ping=True,
        connect_args={"options": "-c timezone=UTC"},
    )
    _session_factory = sessionmaker(
        bind=_engine,
        autoflush=False,
        expire_on_commit=False,
        class_=Session,
    )


def get_engine() -> Engine:
    if _engine is None:
        raise RuntimeError("Database has not been initialized.")
    return _engine


@contextmanager
def session_scope() -> Iterator[Session]:
    if _session_factory is None:
        raise RuntimeError("Database has not been initialized.")
    with _session_factory() as session:
        yield session


def get_session() -> Iterator[Session]:
    with session_scope() as session:
        yield session


def database_is_available() -> bool:
    try:
        with get_engine().connect() as connection:
            probe = connection.execute(text("SELECT :probe"), {"probe": 1}).scalar_one()
        return probe == 1
    except SQLAlchemyError:
        return False
