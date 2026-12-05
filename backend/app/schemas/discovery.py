from __future__ import annotations

from marshmallow import Schema, fields, validate

from app.schemas.resources import PaginationSchema, ResourceCategorySchema


class DiscoveryCategorySchema(Schema):
    id = fields.UUID()
    name = fields.String()
    slug = fields.String()
    description = fields.String(allow_none=True)
    icon = fields.String(allow_none=True)
    tint = fields.String()
    sort_order = fields.Integer()
    active = fields.Boolean()
    published_count = fields.Integer()


class DiscoveryCategoryListSchema(Schema):
    data = fields.Nested(DiscoveryCategorySchema, many=True)
    meta = fields.Nested(PaginationSchema)


class DiscoveryCategoryResponseSchema(Schema):
    data = fields.Nested(DiscoveryCategorySchema)


class DiscoveryTagSchema(Schema):
    id = fields.UUID()
    name = fields.String()
    slug = fields.String()
    resource_count = fields.Integer()


class DiscoveryTagListSchema(Schema):
    data = fields.Nested(DiscoveryTagSchema, many=True)
    meta = fields.Nested(PaginationSchema)


class DiscoveryMetaSchema(Schema):
    max_upload_bytes = fields.Integer()
    file_types = fields.List(fields.String())
    video_hosts = fields.List(fields.String())
    grades = fields.List(fields.Integer())
    levels = fields.Dict()
    categories = fields.Nested(ResourceCategorySchema, many=True)
    capabilities = fields.Dict()


class DiscoveryMetaResponseSchema(Schema):
    data = fields.Nested(DiscoveryMetaSchema)


class DiscoveryTagMergeInputSchema(Schema):
    source_slug = fields.String(required=True, validate=validate.Length(min=1, max=80))
    target_slug = fields.String(required=True, validate=validate.Length(min=1, max=80))


class DiscoveryTagMergeSchema(Schema):
    merged_from = fields.String()
    merged_into = fields.String()
    resources_moved = fields.Integer()


class DiscoveryTagMergeResponseSchema(Schema):
    data = fields.Nested(DiscoveryTagMergeSchema)
