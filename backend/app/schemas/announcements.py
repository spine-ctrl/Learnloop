from __future__ import annotations

from marshmallow import Schema, fields, validate

from app.schemas.community import not_blank
from app.schemas.resources import PaginationSchema


class InputSchema(Schema):
    class Meta:
        unknown = "exclude"


class AnnouncementCreateSchema(InputSchema):
    title = fields.String(
        required=True,
        validate=validate.And(validate.Length(min=1, max=120), not_blank),
    )
    body = fields.String(
        required=True,
        validate=validate.And(validate.Length(min=1, max=5000), not_blank),
    )
    audience = fields.String(
        load_default="all",
        validate=validate.OneOf(("all", "students", "contributors", "moderators")),
    )
    status = fields.String(
        load_default="draft", validate=validate.OneOf(("draft", "scheduled"))
    )
    publish_at = fields.DateTime(format="iso", allow_none=True)
    expires_at = fields.DateTime(format="iso", allow_none=True)


class AnnouncementUpdateSchema(InputSchema):
    title = fields.String(
        validate=validate.And(validate.Length(min=1, max=120), not_blank)
    )
    body = fields.String(
        validate=validate.And(validate.Length(min=1, max=5000), not_blank)
    )
    audience = fields.String(
        validate=validate.OneOf(("all", "students", "contributors", "moderators"))
    )
    status = fields.String(
        validate=validate.OneOf(("draft", "scheduled", "live", "expired"))
    )
    publish_at = fields.DateTime(format="iso", allow_none=True)
    expires_at = fields.DateTime(format="iso", allow_none=True)


class AnnouncementSchema(Schema):
    id = fields.UUID()
    title = fields.String()
    body = fields.String()
    audience = fields.String()
    status = fields.String()
    publish_at = fields.DateTime(format="iso", allow_none=True)
    expires_at = fields.DateTime(format="iso", allow_none=True)
    created_at = fields.DateTime(format="iso")
    created_by = fields.UUID(allow_none=True)


class AnnouncementResponseSchema(Schema):
    data = fields.Nested(AnnouncementSchema)


class AnnouncementListSchema(Schema):
    data = fields.Nested(AnnouncementSchema, many=True)
    meta = fields.Nested(PaginationSchema)
