from __future__ import annotations

import mimetypes
from urllib.parse import quote
from uuid import UUID

from flask import Response, current_app, g, request
from flask_smorest import Blueprint
from sqlalchemy import select
from werkzeug.utils import secure_filename

from app.core.auth import require_user, visitor_key
from app.core.errors import ApiError
from app.core.limits import PREVIEW_TYPES
from app.core.pagination import parse_paging
from app.core.rate_limit import enforce_rate_limit
from app.db import session_scope
from app.models import Resource
from app.schemas.resources import (
    DownloadResponseSchema,
    ResourceDetailResponseSchema,
    ResourceListSchema,
    ResourceMessageResponseSchema,
    ResourceResponseSchema,
    ViewResponseSchema,
)
from app.services import counters, resources, search, uploads

bp = Blueprint(
    "resources",
    __name__,
    url_prefix="/api/v1",
    description="Upload, browse, preview and download learning resources.",
)


def rate_key(prefix: str) -> str:
    return f"{prefix}:{visitor_key() or request.remote_addr or 'unknown'}"


@bp.post("/resources")
@bp.response(201, ResourceResponseSchema)
def create_resource() -> dict:
    context = require_user(verified=True)
    enforce_rate_limit(f"upload:{context.user.id}", 10, 3600)
    if request.mimetype == "multipart/form-data":
        payload = uploads.parse_file_upload(request.form, request.files)
    elif request.is_json:
        payload = uploads.parse_link_upload(request.get_json(silent=True) or {})
    else:
        raise ApiError(
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "Unsupported request",
            "Send multipart form data for a file or JSON for a video link.",
        )
    return {"data": resources.create_resource(context.user.id, payload)}


@bp.get("/resources")
@bp.response(200, ResourceListSchema)
def list_resources() -> dict:
    enforce_rate_limit(rate_key("search"), 60, 60)
    context = g.get("auth")
    user_id = context.user.id if context else None
    data, meta = search.search_resources(request.args, user_id)
    return {"data": data, "meta": meta}


@bp.get("/resources/<uuid:resource_id>")
@bp.response(200, ResourceDetailResponseSchema)
def get_resource(resource_id: UUID) -> dict:
    context = g.get("auth")
    role = context.user.role if context else ""
    owner_id = context.user.id if context else None
    return {"data": resources.get_resource(resource_id, owner_id, role)}


@bp.patch("/resources/<uuid:resource_id>")
@bp.response(200, ResourceResponseSchema)
def update_resource(resource_id: UUID) -> dict:
    context = require_user(verified=True)
    changes: dict = {}
    if request.mimetype in {"multipart/form-data", "application/x-www-form-urlencoded"}:
        for field in (*resources.METADATA_FIELDS, "tags", "external_url"):
            if field in request.form:
                changes[field] = (
                    request.form.getlist(field)
                    if field == "tags"
                    else request.form.get(field)
                )
        if "file" in request.files:
            changes["replacement"] = uploads.validate_file(request.files["file"])
    elif request.is_json:
        payload = request.get_json(silent=True) or {}
        for field in (*resources.METADATA_FIELDS, "tags", "external_url"):
            if field in payload:
                changes[field] = payload[field]
    else:
        raise ApiError(
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "Unsupported request",
            "Send multipart form data or JSON.",
        )
    return {"data": resources.update_resource(context.user.id, resource_id, changes)}


@bp.delete("/resources/<uuid:resource_id>")
@bp.response(200, ResourceMessageResponseSchema)
def delete_resource(resource_id: UUID) -> dict:
    context = require_user(verified=True)
    resources.delete_resource(context.user.id, resource_id)
    return {"data": {"message": "Resource deleted."}}


@bp.get("/me/uploads")
@bp.response(200, ResourceListSchema)
def my_uploads() -> dict:
    context = require_user()
    page, page_size = parse_paging(request.args)
    status = str(request.args.get("status") or "").strip() or None
    if status is not None and status not in resources.MY_UPLOAD_STATUSES:
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Choose a valid upload status.",
            errors=[{"field": "status", "message": "Unknown upload status."}],
        )
    data, meta = resources.list_my_uploads(context.user.id, page, page_size, status)
    return {"data": data, "meta": meta}


@bp.post("/resources/<uuid:resource_id>/view")
@bp.response(200, ViewResponseSchema)
def record_view(resource_id: UUID) -> dict:
    enforce_rate_limit(rate_key("view"), 60, 60)
    context = g.get("auth")
    user_id = context.user.id if context else None
    return {"data": counters.record_view(resource_id, visitor_key(), user_id)}


@bp.get("/resources/<uuid:resource_id>/download")
@bp.response(200, DownloadResponseSchema)
def download(resource_id: UUID) -> dict:
    enforce_rate_limit(rate_key("download"), 40, 3600)
    context = g.get("auth")
    user_id = context.user.id if context else None
    return {"data": counters.record_download(resource_id, user_id)}


@bp.get("/resources/<uuid:resource_id>/preview")
@bp.response(200, DownloadResponseSchema)
def preview(resource_id: UUID) -> dict:
    enforce_rate_limit(rate_key("preview"), 60, 3600)
    return {"data": counters.signed_file_url(resource_id, "preview", None)}


@bp.get("/files/<path:key>")
@bp.doc(responses={200: "Signed file bytes."})
def serve_file(key: str) -> Response:
    storage = current_app.extensions["storage"]
    expires = request.args.get("expires", "")
    signature = request.args.get("signature", "")
    mode = request.args.get("mode", "download")
    if not storage.authorize_signed_key(key, expires, signature, mode):
        raise ApiError(
            403,
            "INVALID_SIGNATURE",
            "Invalid file link",
            "The file link is invalid, expired or changed.",
        )
    try:
        with session_scope() as database_session:
            resource = database_session.scalars(
                select(Resource).where(
                    Resource.storage_key == key,
                    Resource.status == "published",
                    Resource.deleted_at.is_(None),
                )
            ).one_or_none()
        if resource is None:
            raise ApiError(404, "NOT_FOUND", "File not found", "No such file.")
        if mode == "preview" and resource.file_type not in PREVIEW_TYPES:
            raise ApiError(
                403, "FORBIDDEN", "Preview unavailable", "This file is download-only."
            )
        content = storage.read(key)
    except ValueError as error:
        raise ApiError(400, "BAD_REQUEST", "Unsafe file key", str(error)) from error
    except FileNotFoundError as error:
        raise ApiError(404, "NOT_FOUND", "File not found", "No such file.") from error
    original = resource.original_filename or key
    filename = secure_filename(original)
    mime_type = (
        resource.mime_type
        or mimetypes.guess_type(filename)[0]
        or "application/octet-stream"
    )
    disposition = "inline" if mode == "preview" else "attachment"
    response = Response(content, mimetype=mime_type)
    response.headers["Content-Disposition"] = (
        f'{disposition}; filename="{filename}"; '
        f"filename*=UTF-8''{quote(original, safe='')}"
    )
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "no-store"
    response.headers["Content-Length"] = str(len(content))
    return response
