from __future__ import annotations

from marshmallow import Schema, ValidationError, fields, validate

from app.schemas.resources import PaginationSchema


def not_blank(value: str) -> str:
    if not value.strip():
        raise ValidationError("Must not be blank.")
    return value


class Meta:
    unknown = "exclude"


class LibraryMessageSchema(Schema):
    message = fields.String()


class LibraryMessageResponseSchema(Schema):
    data = fields.Nested(LibraryMessageSchema)


class StudyStatusInputSchema(Schema):
    status = fields.String(
        required=True, validate=validate.OneOf(("studied", "not_studied"))
    )

    class Meta(Meta):
        pass


class SavedResourceSchema(Schema):
    id = fields.UUID()
    title = fields.String()
    kind = fields.String()
    file_type = fields.String(allow_none=True)
    tint = fields.String()
    saved_at = fields.DateTime(format="iso")
    study_status = fields.String()
    availability = fields.String()


class SavedItemSchema(Schema):
    data = fields.Nested(SavedResourceSchema, many=True)
    meta = fields.Nested(PaginationSchema)


class StudyStatusResultSchema(Schema):
    status = fields.String()
    studied_at = fields.DateTime(format="iso", allow_none=True)


class StudyStatusResponseSchema(Schema):
    data = fields.Nested(StudyStatusResultSchema)


class LibraryStatsSchema(Schema):
    saved = fields.Integer()
    studied = fields.Integer()
    to_study = fields.Integer()


class LibraryStatsResponseSchema(Schema):
    data = fields.Nested(LibraryStatsSchema)


class CollectionSummarySchema(Schema):
    id = fields.UUID()
    name = fields.String()
    description = fields.String(allow_none=True)
    visibility = fields.String()
    created_at = fields.DateTime(format="iso")
    updated_at = fields.DateTime(format="iso")
    item_count = fields.Integer()
    studied_count = fields.Integer()


class CollectionSummaryResponseSchema(Schema):
    data = fields.Nested(CollectionSummarySchema)


class CollectionListSchema(Schema):
    data = fields.Nested(CollectionSummarySchema, many=True)
    meta = fields.Nested(PaginationSchema)


class CollectionInputSchema(Schema):
    name = fields.String(
        required=True,
        validate=validate.And(validate.Length(min=1, max=60), not_blank),
    )
    description = fields.String(allow_none=True, validate=validate.Length(max=500))
    visibility = fields.String(validate=validate.OneOf(("private", "public")))

    class Meta(Meta):
        pass


class CollectionPatchSchema(Schema):
    name = fields.String(
        validate=validate.And(validate.Length(min=1, max=60), not_blank)
    )
    description = fields.String(allow_none=True, validate=validate.Length(max=500))
    visibility = fields.String(validate=validate.OneOf(("private", "public")))

    class Meta(Meta):
        pass


class CollectionProgressSchema(Schema):
    total = fields.Integer()
    studied = fields.Integer()


class CollectionItemSchema(Schema):
    resource_id = fields.UUID()
    title = fields.String()
    kind = fields.String()
    file_type = fields.String(allow_none=True)
    tint = fields.String()
    position = fields.Integer()
    added_at = fields.DateTime(format="iso")
    study_status = fields.String()
    availability = fields.String()


class CollectionDetailSchema(Schema):
    id = fields.UUID()
    name = fields.String()
    description = fields.String(allow_none=True)
    visibility = fields.String()
    share_url = fields.String(allow_none=True)
    progress = fields.Nested(CollectionProgressSchema)
    items = fields.Nested(CollectionItemSchema, many=True)


class CollectionDetailResponseSchema(Schema):
    data = fields.Nested(CollectionDetailSchema)


class CollectionOrderSchema(Schema):
    resource_ids = fields.List(
        fields.UUID(), required=True, validate=validate.Length(min=1)
    )

    class Meta(Meta):
        pass


class CollectionShareSchema(Schema):
    visibility = fields.String()
    share_url = fields.String(allow_none=True)


class CollectionShareResponseSchema(Schema):
    data = fields.Nested(CollectionShareSchema)


class PublicCollectionItemSchema(Schema):
    resource_id = fields.UUID()
    title = fields.String()
    kind = fields.String()
    file_type = fields.String(allow_none=True)
    tint = fields.String()
    availability = fields.String()


class PublicCollectionProgressSchema(Schema):
    total = fields.Integer()


class PublicCollectionSchema(Schema):
    id = fields.UUID()
    name = fields.String()
    description = fields.String(allow_none=True)
    owner_display_name = fields.String()
    progress = fields.Nested(PublicCollectionProgressSchema)
    items = fields.Nested(PublicCollectionItemSchema, many=True)


class PublicCollectionResponseSchema(Schema):
    data = fields.Nested(PublicCollectionSchema)
