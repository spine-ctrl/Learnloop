from __future__ import annotations

from uuid import UUID

from flask import g, request
from flask_smorest import Blueprint

from app.api.admin_common import admin
from app.core.pagination import parse_paging
from app.schemas.announcements import (
    AnnouncementCreateSchema,
    AnnouncementListSchema,
    AnnouncementResponseSchema,
    AnnouncementUpdateSchema,
)
from app.schemas.auth import MessageResponseSchema
from app.services import announcements

bp = Blueprint(
    "announcements",
    __name__,
    url_prefix="/api/v1",
    description="Public live announcements and the admin announcement composer.",
)


@bp.get("/announcements")
@bp.response(200, AnnouncementListSchema)
def public_announcements() -> dict:
    context = g.get("auth")
    user_id = context.user.id if context else None
    role = context.user.role if context else None
    page, page_size = parse_paging(request.args)
    data, meta = announcements.paginate_for_user(user_id, role, page, page_size)
    return {"data": data, "meta": meta}


@bp.get("/admin/announcements")
@bp.response(200, AnnouncementListSchema)
def all_announcements() -> dict:
    admin()
    page, page_size = parse_paging(request.args)
    data, meta = announcements.paginate_all(page, page_size)
    return {"data": data, "meta": meta}


@bp.post("/admin/announcements")
@bp.arguments(AnnouncementCreateSchema)
@bp.response(201, AnnouncementResponseSchema)
def create_announcement(payload: dict) -> dict:
    context = admin()
    return {"data": announcements.create(context.user.id, payload)}


@bp.patch("/admin/announcements/<uuid:announcement_id>")
@bp.arguments(AnnouncementUpdateSchema)
@bp.response(200, AnnouncementResponseSchema)
def edit_announcement(payload: dict, announcement_id: UUID) -> dict:
    context = admin()
    return {"data": announcements.update(context.user.id, announcement_id, payload)}


@bp.delete("/admin/announcements/<uuid:announcement_id>")
@bp.response(200, MessageResponseSchema)
def remove_announcement(announcement_id: UUID) -> dict:
    context = admin()
    announcements.delete(context.user.id, announcement_id)
    return {"data": {"message": "Announcement deleted."}}
