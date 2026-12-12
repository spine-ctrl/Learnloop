from __future__ import annotations

from uuid import UUID

from flask import request
from flask_smorest import Blueprint

from app.core.auth import require_user
from app.core.errors import ApiError
from app.core.pagination import parse_paging
from app.core.rate_limit import enforce_rate_limit
from app.schemas.library import (
    CollectionDetailResponseSchema,
    CollectionInputSchema,
    CollectionListSchema,
    CollectionOrderSchema,
    CollectionPatchSchema,
    CollectionShareResponseSchema,
    CollectionSummaryResponseSchema,
    LibraryMessageResponseSchema,
    LibraryStatsResponseSchema,
    PublicCollectionResponseSchema,
    SavedItemSchema,
    StudyStatusInputSchema,
    StudyStatusResponseSchema,
)
from app.services import collections, library, shared_collections

bp = Blueprint(
    "library",
    __name__,
    url_prefix="/api/v1",
    description="Saved resources, study status, collections and shared lists.",
)


def limited(kind: str, limit: int, window: int):
    context = require_user()
    enforce_rate_limit(f"{kind}:{context.user.id}", limit, window)
    return context


@bp.get("/me/saved")
@bp.response(200, SavedItemSchema)
def saved_items() -> dict:
    context = require_user()
    page, page_size = parse_paging(request.args)
    study_status = request.args.get("study_status")
    if study_status not in (None, "studied", "not_studied"):
        raise ApiError(
            422,
            "VALIDATION_FAILED",
            "Validation failed",
            "Check the study status filter.",
            errors=[
                {
                    "field": "study_status",
                    "message": "Use studied or not_studied.",
                }
            ],
        )
    data, meta = library.list_saved(context.user.id, page, page_size, study_status)
    return {"data": data, "meta": meta}


@bp.put("/me/saved/<uuid:resource_id>")
@bp.response(200, LibraryMessageResponseSchema)
def save_item(resource_id: UUID) -> dict:
    context = limited("save", 120, 3600)
    library.save_resource(context.user.id, resource_id)
    return {"data": {"message": "Resource saved."}}


@bp.delete("/me/saved/<uuid:resource_id>")
@bp.response(200, LibraryMessageResponseSchema)
def unsave_item(resource_id: UUID) -> dict:
    context = limited("save", 120, 3600)
    library.unsave_resource(context.user.id, resource_id)
    return {"data": {"message": "Resource removed from saved items."}}


@bp.put("/me/saved/<uuid:resource_id>/study-status")
@bp.arguments(StudyStatusInputSchema)
@bp.response(200, StudyStatusResponseSchema)
def set_study_status(payload: dict, resource_id: UUID) -> dict:
    context = limited("study-status", 120, 3600)
    data = library.set_study_status(context.user.id, resource_id, payload["status"])
    return {"data": data}


@bp.get("/me/library/stats")
@bp.response(200, LibraryStatsResponseSchema)
def library_stats() -> dict:
    context = require_user()
    return {"data": library.stats(context.user.id)}


@bp.get("/me/collections")
@bp.response(200, CollectionListSchema)
def list_collections() -> dict:
    context = require_user()
    page, page_size = parse_paging(request.args)
    data, meta = collections.list_collections(context.user.id, page, page_size)
    return {"data": data, "meta": meta}


@bp.post("/me/collections")
@bp.arguments(CollectionInputSchema)
@bp.response(201, CollectionSummaryResponseSchema)
def create_collection(payload: dict) -> dict:
    context = limited("collection", 60, 3600)
    return {"data": collections.create_collection(context.user.id, payload)}


@bp.get("/me/collections/<uuid:collection_id>")
@bp.response(200, CollectionDetailResponseSchema)
def get_collection(collection_id: UUID) -> dict:
    context = require_user()
    return {"data": collections.detail(context.user.id, collection_id)}


@bp.patch("/me/collections/<uuid:collection_id>")
@bp.arguments(CollectionPatchSchema)
@bp.response(200, CollectionDetailResponseSchema)
def patch_collection(payload: dict, collection_id: UUID) -> dict:
    context = limited("collection", 60, 3600)
    collections.update_collection(context.user.id, collection_id, payload)
    return {"data": collections.detail(context.user.id, collection_id)}


@bp.delete("/me/collections/<uuid:collection_id>")
@bp.response(200, LibraryMessageResponseSchema)
def delete_collection(collection_id: UUID) -> dict:
    context = limited("collection", 60, 3600)
    collections.delete_collection(context.user.id, collection_id)
    return {"data": {"message": "Collection deleted."}}


@bp.put("/me/collections/<uuid:collection_id>/items/<uuid:resource_id>")
@bp.response(200, LibraryMessageResponseSchema)
def add_collection_item(collection_id: UUID, resource_id: UUID) -> dict:
    context = limited("collection", 60, 3600)
    collections.add_item(context.user.id, collection_id, resource_id)
    return {"data": {"message": "Resource added to the collection."}}


@bp.delete("/me/collections/<uuid:collection_id>/items/<uuid:resource_id>")
@bp.response(200, LibraryMessageResponseSchema)
def remove_collection_item(collection_id: UUID, resource_id: UUID) -> dict:
    context = limited("collection", 60, 3600)
    collections.remove_item(context.user.id, collection_id, resource_id)
    return {"data": {"message": "Resource removed from the collection."}}


@bp.put("/me/collections/<uuid:collection_id>/order")
@bp.arguments(CollectionOrderSchema)
@bp.response(200, LibraryMessageResponseSchema)
def order_collection(payload: dict, collection_id: UUID) -> dict:
    context = limited("collection", 60, 3600)
    collections.reorder(context.user.id, collection_id, payload["resource_ids"])
    return {"data": {"message": "Collection order updated."}}


@bp.post("/me/collections/<uuid:collection_id>/share")
@bp.response(200, CollectionShareResponseSchema)
def share_collection(collection_id: UUID) -> dict:
    context = limited("collection", 60, 3600)
    return {"data": collections.share(context.user.id, collection_id)}


@bp.delete("/me/collections/<uuid:collection_id>/share")
@bp.response(200, LibraryMessageResponseSchema)
def unshare_collection(collection_id: UUID) -> dict:
    context = limited("collection", 60, 3600)
    collections.unshare(context.user.id, collection_id)
    return {"data": {"message": "Share link revoked."}}


@bp.get("/collections/share/<token>")
@bp.response(200, PublicCollectionResponseSchema)
def shared_collection(token: str) -> dict:
    return {"data": shared_collections.public_collection(token)}
