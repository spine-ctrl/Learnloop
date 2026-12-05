from __future__ import annotations

from flask import current_app
from werkzeug.exceptions import ServiceUnavailable

from app import db


def liveness() -> dict[str, str]:
    return {"status": "ok"}


def readiness() -> dict[str, str]:
    if not db.database_is_available():
        raise ServiceUnavailable(description="The database is not reachable.")
    storage = current_app.extensions["storage"]
    if not storage.healthy():
        raise ServiceUnavailable(description="The storage service is not reachable.")
    return {"status": "ok", "database": "connected", "storage": "connected"}
