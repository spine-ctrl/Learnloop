from __future__ import annotations

from flask_smorest import Blueprint

from app.schemas.system import ReadinessResponseSchema, SystemHealthResponseSchema
from app.services import system

bp = Blueprint(
    "system",
    __name__,
    url_prefix="",
    description="Process liveness and dependency readiness checks.",
)
system_bp = bp


@bp.get("/healthz")
@bp.response(200, SystemHealthResponseSchema)
def healthz() -> dict:
    return {"data": system.liveness()}


@bp.get("/readyz")
@bp.response(200, ReadinessResponseSchema)
def readyz() -> dict:
    return {"data": system.readiness()}
