from __future__ import annotations

from marshmallow import Schema, fields

from app.schemas.resources import PaginationSchema


class DashboardStatsSchema(Schema):
    saved = fields.Integer()
    studied = fields.Integer()
    to_study = fields.Integer()


class SubjectProgressSchema(Schema):
    category = fields.String()
    tint = fields.String()
    saved = fields.Integer()
    studied = fields.Integer()


class ContinueStudyingSchema(Schema):
    id = fields.UUID()
    title = fields.String()
    last_opened_at = fields.DateTime(format="iso")
    saved = fields.Boolean()
    tint = fields.String()


class UploadsSchema(Schema):
    published = fields.Integer()
    pending = fields.Integer()
    needs_changes = fields.Integer()
    rejected = fields.Integer()
    views_this_week = fields.Integer()


class ImpactSchema(Schema):
    level = fields.Integer()
    level_label = fields.String()
    approved_uploads = fields.Integer()
    next_level_at = fields.Integer()
    percent_to_next = fields.Integer()


class WeeklyViewSchema(Schema):
    week = fields.String()
    views = fields.Integer()


class UpdateSchema(Schema):
    type = fields.String()
    title = fields.String()
    date = fields.String()
    resource_id = fields.UUID(allow_none=True)
    resource_title = fields.String(allow_none=True)
    note = fields.String(allow_none=True)
    body = fields.String(allow_none=True)
    announcement_id = fields.UUID(allow_none=True)
    level = fields.Integer(allow_none=True)


class TopContributorSchema(Schema):
    user_id = fields.UUID()
    display_name = fields.String()
    main_subject = fields.String(allow_none=True)
    grade = fields.Integer(allow_none=True)
    shared = fields.Integer()


class DashboardSchema(Schema):
    greeting = fields.String()
    search_suggestion = fields.String()
    stats = fields.Nested(DashboardStatsSchema)
    subject_progress = fields.Nested(SubjectProgressSchema, many=True)
    continue_studying = fields.Nested(ContinueStudyingSchema, many=True)
    uploads = fields.Nested(UploadsSchema)
    impact = fields.Nested(ImpactSchema)
    weekly_views = fields.Nested(WeeklyViewSchema, many=True)
    updates = fields.Nested(UpdateSchema, many=True)
    top_contributors = fields.Nested(TopContributorSchema, many=True)


class DashboardResponseSchema(Schema):
    data = fields.Nested(DashboardSchema)


class UpdateListSchema(Schema):
    data = fields.Nested(UpdateSchema, many=True)
    meta = fields.Nested(PaginationSchema)


class UpdateCountSchema(Schema):
    count = fields.Integer()


class UpdateCountResponseSchema(Schema):
    data = fields.Nested(UpdateCountSchema)
