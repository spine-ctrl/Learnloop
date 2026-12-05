from __future__ import annotations

from marshmallow import Schema, fields


class Meta:
    unknown = "exclude"


class ResourceCategorySchema(Schema):
    id = fields.UUID()
    name = fields.String()
    slug = fields.String()
    tint = fields.String()


class ResourceSchema(Schema):
    id = fields.UUID()
    owner_id = fields.UUID()
    owner_display_name = fields.String(allow_none=True)
    category = fields.Nested(ResourceCategorySchema)
    title = fields.String()
    description = fields.String(allow_none=True)
    grade = fields.Integer(allow_none=True)
    academic_level = fields.String(allow_none=True)
    language = fields.String(allow_none=True)
    board = fields.String(allow_none=True)
    locality = fields.String(allow_none=True)
    kind = fields.String()
    file_type = fields.String(allow_none=True)
    original_filename = fields.String(allow_none=True)
    size_bytes = fields.Integer(allow_none=True)
    status = fields.String()
    review_note = fields.String(allow_none=True)
    view_count = fields.Integer()
    download_count = fields.Integer()
    average_rating = fields.Float()
    comment_count = fields.Integer()
    created_at = fields.DateTime(format="iso")
    published_at = fields.DateTime(format="iso", allow_none=True)
    link_url = fields.String(allow_none=True)
    preview_available = fields.Boolean()
    warnings = fields.List(fields.String())
    tags = fields.List(fields.String())


class ResourceDetailSchema(ResourceSchema):
    saved = fields.Boolean()
    study_status = fields.String()
    my_rating = fields.Integer(allow_none=True)
    share_url = fields.String(allow_none=True)


class ResourceResponseSchema(Schema):
    data = fields.Nested(ResourceSchema)


class ResourceDetailResponseSchema(Schema):
    data = fields.Nested(ResourceDetailSchema)


class PaginationSchema(Schema):
    page = fields.Integer()
    page_size = fields.Integer()
    total = fields.Integer()
    total_pages = fields.Integer()


class ResourceListSchema(Schema):
    data = fields.Nested(ResourceSchema, many=True)
    meta = fields.Nested(PaginationSchema)


class DownloadSchema(Schema):
    url = fields.String()
    filename = fields.String()
    expires_at = fields.DateTime(format="iso")


class DownloadResponseSchema(Schema):
    data = fields.Nested(DownloadSchema)


class ViewSchema(Schema):
    counted = fields.Boolean()
    view_count = fields.Integer()


class ViewResponseSchema(Schema):
    data = fields.Nested(ViewSchema)


class ResourceMessageSchema(Schema):
    message = fields.String()


class ResourceMessageResponseSchema(Schema):
    data = fields.Nested(ResourceMessageSchema)
