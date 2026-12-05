from __future__ import annotations

from marshmallow import Schema, fields

from app.schemas.resources import PaginationSchema


class AuditActionSchema(Schema):
    id = fields.UUID()
    action = fields.String()
    notes = fields.String(allow_none=True)
    created_at = fields.DateTime(format="iso")
    moderator_id = fields.UUID(allow_none=True)
    moderator_display_name = fields.String(allow_none=True)
    resource_id = fields.UUID(allow_none=True)
    report_id = fields.UUID(allow_none=True)
    comment_id = fields.UUID(allow_none=True)


class AuditListSchema(Schema):
    data = fields.Nested(AuditActionSchema, many=True)
    meta = fields.Nested(PaginationSchema)
