from __future__ import annotations

from marshmallow import Schema, fields, validate

from app.schemas.community import not_blank
from app.schemas.resources import PaginationSchema


class InputSchema(Schema):
    class Meta:
        unknown = "exclude"


class FeedbackInputSchema(InputSchema):
    type = fields.String(
        required=True, validate=validate.OneOf(("idea", "problem", "praise"))
    )
    message = fields.String(
        required=True,
        validate=validate.And(validate.Length(min=1, max=2000), not_blank),
    )
    page = fields.String(allow_none=True, validate=validate.Length(max=200))
    contact_email = fields.Email(allow_none=True)


class FeedbackCreatedSchema(Schema):
    id = fields.UUID()
    type = fields.String()
    status = fields.String()
    created_at = fields.DateTime(format="iso")


class FeedbackCreatedResponseSchema(Schema):
    data = fields.Nested(FeedbackCreatedSchema)


class FeedbackSchema(Schema):
    id = fields.UUID()
    user_id = fields.UUID(allow_none=True)
    display_name = fields.String()
    page = fields.String(allow_none=True)
    type = fields.String()
    message = fields.String()
    contact_email = fields.String(allow_none=True)
    status = fields.String()
    created_at = fields.DateTime(format="iso")
    updated_at = fields.DateTime(format="iso")


class FeedbackResponseSchema(Schema):
    data = fields.Nested(FeedbackSchema)


class FeedbackListSchema(Schema):
    data = fields.Nested(FeedbackSchema, many=True)
    meta = fields.Nested(PaginationSchema)


class FeedbackStatusInputSchema(InputSchema):
    status = fields.String(required=True, validate=validate.OneOf(("read", "done")))
