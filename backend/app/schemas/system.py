from __future__ import annotations

from marshmallow import Schema, fields


class SystemHealthDataSchema(Schema):
    status = fields.String()


class SystemHealthResponseSchema(Schema):
    data = fields.Nested(SystemHealthDataSchema)


class ReadinessDataSchema(Schema):
    status = fields.String()
    database = fields.String()
    storage = fields.String()


class ReadinessResponseSchema(Schema):
    data = fields.Nested(ReadinessDataSchema)
