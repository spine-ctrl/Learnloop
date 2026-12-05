from __future__ import annotations

from marshmallow import Schema, fields, validate

from app.models.taxonomy import TINTS
from app.schemas.community import not_blank


class InputSchema(Schema):
    class Meta:
        unknown = "exclude"


class CategoryCreateSchema(InputSchema):
    name = fields.String(
        required=True,
        validate=validate.And(validate.Length(min=1, max=80), not_blank),
    )
    description = fields.String(allow_none=True, validate=validate.Length(max=500))
    icon = fields.String(allow_none=True, validate=validate.Length(max=80))
    tint = fields.String(required=True, validate=validate.OneOf(TINTS))
    sort_order = fields.Integer(validate=validate.Range(min=0), load_default=0)
    active = fields.Boolean(load_default=True)


class CategoryUpdateSchema(InputSchema):
    name = fields.String(
        validate=validate.And(validate.Length(min=1, max=80), not_blank)
    )
    description = fields.String(allow_none=True, validate=validate.Length(max=500))
    icon = fields.String(allow_none=True, validate=validate.Length(max=80))
    tint = fields.String(validate=validate.OneOf(TINTS))
    sort_order = fields.Integer(validate=validate.Range(min=0))
    active = fields.Boolean()


class CategoryOrderSchema(InputSchema):
    ids = fields.List(fields.UUID(), required=True)
