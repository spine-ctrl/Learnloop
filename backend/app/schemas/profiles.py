from __future__ import annotations

from marshmallow import Schema, fields

from app.schemas.dashboard import TopContributorSchema
from app.schemas.resources import PaginationSchema


class PublicProfileSchema(Schema):
    id = fields.UUID()
    display_name = fields.String()
    bio = fields.String(allow_none=True)
    grade = fields.Integer(allow_none=True)
    avatar_tint = fields.String()
    main_subject = fields.String(allow_none=True)
    published_count = fields.Integer()
    joined_at = fields.DateTime(format="iso")


class PublicProfileResponseSchema(Schema):
    data = fields.Nested(PublicProfileSchema)


class TopContributorListSchema(Schema):
    data = fields.Nested(TopContributorSchema, many=True)
    meta = fields.Nested(PaginationSchema)
