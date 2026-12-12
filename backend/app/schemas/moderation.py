from __future__ import annotations

from marshmallow import Schema, fields, validate

from app.schemas.community import not_blank
from app.schemas.resources import PaginationSchema


class InputSchema(Schema):
    class Meta:
        unknown = "exclude"


class NoteInputSchema(InputSchema):
    note = fields.String(
        required=True,
        validate=validate.And(validate.Length(min=1, max=2000), not_blank),
    )
    reason = fields.String(
        allow_none=True,
        validate=validate.And(validate.Length(min=1, max=80), not_blank),
    )


class ReasonInputSchema(InputSchema):
    reason = fields.String(
        required=True,
        validate=validate.And(validate.Length(min=1, max=2000), not_blank),
    )


class ReportDecisionInputSchema(InputSchema):
    status = fields.String(
        required=True, validate=validate.OneOf(("resolved", "dismissed"))
    )
    note = fields.String(
        allow_none=True,
        validate=validate.And(validate.Length(max=2000), not_blank),
    )


class CommentModerationInputSchema(InputSchema):
    status = fields.String(
        required=True, validate=validate.OneOf(("hidden", "removed"))
    )
    reason = fields.String(
        required=True,
        validate=validate.And(validate.Length(min=1, max=2000), not_blank),
    )


class QueueItemSchema(Schema):
    id = fields.UUID()
    title = fields.String()
    owner_id = fields.UUID()
    owner_display_name = fields.String()
    status = fields.String()
    review_note = fields.String(allow_none=True)
    created_at = fields.DateTime(format="iso")
    published_at = fields.DateTime(format="iso", allow_none=True)


class QueueResponseSchema(Schema):
    data = fields.Nested(QueueItemSchema, many=True)
    meta = fields.Nested(PaginationSchema)


class AdminReportSchema(Schema):
    id = fields.UUID()
    resource_id = fields.UUID()
    resource_title = fields.String()
    reporter_id = fields.UUID()
    reporter_display_name = fields.String()
    reason = fields.String()
    details = fields.String(allow_none=True)
    status = fields.String()
    created_at = fields.DateTime(format="iso")
    resolved_by = fields.UUID(allow_none=True)
    resolved_by_display_name = fields.String(allow_none=True)
    resolved_at = fields.DateTime(format="iso", allow_none=True)
    resolution_note = fields.String(allow_none=True)


class AdminReportResponseSchema(Schema):
    data = fields.Nested(AdminReportSchema)


class AdminReportListResponseSchema(Schema):
    data = fields.Nested(AdminReportSchema, many=True)
    meta = fields.Nested(PaginationSchema)
