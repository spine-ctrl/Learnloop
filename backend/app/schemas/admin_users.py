from __future__ import annotations

from marshmallow import Schema, fields, validate

from app.models.identity import ROLES, STATUSES
from app.schemas.resources import PaginationSchema


class InputSchema(Schema):
    class Meta:
        unknown = "exclude"


class AdminUserUpdateSchema(InputSchema):
    role = fields.String(validate=validate.OneOf(ROLES))
    status = fields.String(validate=validate.OneOf(STATUSES))
    reason = fields.String(allow_none=True, validate=validate.Length(max=500))


class AdminUserSchema(Schema):
    id = fields.UUID()
    email = fields.Email()
    display_name = fields.String()
    role = fields.String()
    status = fields.String()
    email_verified_at = fields.DateTime(format="iso", allow_none=True)
    created_at = fields.DateTime(format="iso")
    published_count = fields.Integer()
    session_count = fields.Integer()


class AdminUserListSchema(Schema):
    data = fields.Nested(AdminUserSchema, many=True)
    meta = fields.Nested(PaginationSchema)


class AdminUserResponseSchema(Schema):
    data = fields.Nested(AdminUserSchema)


class RevokedSessionsSchema(Schema):
    message = fields.String()
    revoked = fields.Integer()


class RevokedSessionsResponseSchema(Schema):
    data = fields.Nested(RevokedSessionsSchema)
