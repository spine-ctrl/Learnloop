from __future__ import annotations

from flask_smorest import Blueprint
from marshmallow import Schema, fields
from werkzeug.exceptions import ServiceUnavailable

from app import db

bp = Blueprint(
    "health",
    __name__,
    url_prefix="/api/v1",
    description="Service health checks.",
)


class HealthDataSchema(Schema):
    status = fields.String(metadata={"description": "Overall service status."})
    database = fields.String(metadata={"description": "Database status."})


class HealthResponseSchema(Schema):
    data = fields.Nested(HealthDataSchema)


@bp.get("/health")
@bp.response(200, HealthResponseSchema)
def get_health() -> dict[str, dict[str, str]]:
    if not db.database_is_available():
        raise ServiceUnavailable(description="The database is not reachable.")
    return {"data": {"status": "ok", "database": "connected"}}
