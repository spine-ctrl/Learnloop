from __future__ import annotations

from uuid import UUID

from flask_smorest import Blueprint

from app.core.auth import require_user
from app.schemas.auth import (
    ExportResponseSchema,
    MessageResponseSchema,
    ProfileUpdateSchema,
    SessionListSchema,
    StatusSchema,
    SubjectsSchema,
)
from app.services import account

bp = Blueprint(
    "account",
    __name__,
    url_prefix="/api/v1",
    description="Profile, onboarding, sessions and account management.",
)


@bp.patch("/auth/me")
@bp.arguments(ProfileUpdateSchema)
@bp.response(200, MessageResponseSchema)
def update_profile(payload: dict) -> dict:
    context = require_user()
    account.update_profile(context.user.id, payload)
    return {"data": {"message": "Profile updated."}}


@bp.put("/auth/me/subjects")
@bp.arguments(SubjectsSchema)
@bp.response(200, MessageResponseSchema)
def update_subjects(payload: dict) -> dict:
    context = require_user()
    account.replace_subjects(context.user.id, payload["category_ids"])
    return {"data": {"message": "Subjects updated."}}


@bp.get("/auth/sessions")
@bp.response(200, SessionListSchema)
def sessions() -> dict:
    context = require_user()
    records = account.list_sessions(context.user.id, context.session_id)
    return {"data": records}


@bp.delete("/auth/sessions/<uuid:session_id>")
@bp.response(200, MessageResponseSchema)
def revoke_session(session_id: UUID) -> dict:
    context = require_user()
    account.revoke_session(context.user.id, session_id)
    return {"data": {"message": "Session revoked."}}


@bp.post("/auth/sessions/revoke-all")
@bp.response(200, MessageResponseSchema)
def revoke_all_sessions() -> dict:
    context = require_user()
    account.revoke_all_sessions(context.user.id, context.session_id)
    return {"data": {"message": "Other sessions revoked."}}


@bp.get("/auth/export")
@bp.response(200, ExportResponseSchema)
def export_data() -> dict:
    context = require_user()
    return {"data": account.export_user_data(context.user.id)}


@bp.delete("/auth/account")
@bp.response(200, MessageResponseSchema)
def delete_account() -> dict:
    context = require_user()
    account.delete_account(context)
    return {"data": {"message": "Account deleted."}}


@bp.patch("/admin/users/<uuid:user_id>/status")
@bp.arguments(StatusSchema)
@bp.response(200, MessageResponseSchema)
def set_user_status(payload: dict, user_id: UUID) -> dict:
    context = require_user(roles=("admin",))
    account.set_user_status(context, user_id, payload["status"])
    return {"data": {"message": "Account status updated."}}
