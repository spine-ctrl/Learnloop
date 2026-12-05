from __future__ import annotations

from app.db import get_engine


def test_engine_is_configured_for_postgresql(app) -> None:
    engine = get_engine()

    assert engine.url.get_backend_name() == "postgresql"
    assert engine.url.database == "learnloop_test"
