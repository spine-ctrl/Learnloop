from __future__ import annotations

from marshmallow import Schema, ValidationError, fields, validate

from app.schemas.resources import PaginationSchema


def not_blank(value: str) -> str:
    if not value.strip():
        raise ValidationError("Must not be blank.")
    return value


class InputSchema(Schema):
    class Meta:
        unknown = "exclude"


class RatingInputSchema(InputSchema):
    rating = fields.Integer(required=True, validate=validate.Range(min=1, max=5))
    review = fields.String(allow_none=True, validate=validate.Length(max=1000))


class RatingSchema(Schema):
    user_id = fields.UUID()
    display_name = fields.String()
    rating = fields.Integer()
    review = fields.String(allow_none=True)
    created_at = fields.DateTime(format="iso")


class RatingSummarySchema(Schema):
    count = fields.Integer()
    average = fields.Float()
    reviews = fields.Nested(RatingSchema, many=True)


class RatingSummaryResponseSchema(Schema):
    data = fields.Nested(RatingSummarySchema)
    meta = fields.Nested(PaginationSchema)


class MyRatingSchema(Schema):
    rating = fields.Integer()
    review = fields.String(allow_none=True)
    average = fields.Float()
    count = fields.Integer()


class MyRatingResponseSchema(Schema):
    data = fields.Nested(MyRatingSchema)


class CommentInputSchema(InputSchema):
    body = fields.String(
        required=True,
        validate=validate.And(validate.Length(min=1, max=2000), not_blank),
    )


class CommentSchema(Schema):
    id = fields.UUID()
    user_id = fields.UUID()
    display_name = fields.String()
    body = fields.String()
    created_at = fields.DateTime(format="iso")
    updated_at = fields.DateTime(format="iso")


class CommentResponseSchema(Schema):
    data = fields.Nested(CommentSchema)


class CommentListResponseSchema(Schema):
    data = fields.Nested(CommentSchema, many=True)
    meta = fields.Nested(PaginationSchema)


class ReportInputSchema(InputSchema):
    reason = fields.String(
        required=True,
        validate=validate.OneOf(
            (
                "broken_file",
                "copyright",
                "inappropriate",
                "spam",
                "duplicate",
                "other",
            )
        ),
    )
    details = fields.String(allow_none=True, validate=validate.Length(max=2000))


class ReportSchema(Schema):
    id = fields.UUID()
    resource_id = fields.UUID()
    reporter_id = fields.UUID()
    reason = fields.String()
    details = fields.String(allow_none=True)
    status = fields.String()
    created_at = fields.DateTime(format="iso")


class ReportResponseSchema(Schema):
    data = fields.Nested(ReportSchema)


class CommunityMessageSchema(Schema):
    message = fields.String()


class CommunityMessageResponseSchema(Schema):
    data = fields.Nested(CommunityMessageSchema)
