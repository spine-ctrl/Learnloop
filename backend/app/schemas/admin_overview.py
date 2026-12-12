from __future__ import annotations

from marshmallow import Schema, fields


class DayCountSchema(Schema):
    date = fields.String()
    views = fields.Integer()
    downloads = fields.Integer()


class TopResourceSchema(Schema):
    id = fields.UUID()
    title = fields.String()
    views = fields.Integer()
    downloads = fields.Integer()


class SearchTermSchema(Schema):
    query = fields.String()
    searches = fields.Integer()


class ContributorSchema(Schema):
    user_id = fields.UUID()
    display_name = fields.String()
    shared = fields.Integer()
    views = fields.Integer()


class AdminTotalsSchema(Schema):
    pending_reviews = fields.Integer()
    open_reports = fields.Integer()
    published_resources = fields.Integer()
    contributors = fields.Integer()


class AdminOverviewSchema(Schema):
    totals = fields.Nested(AdminTotalsSchema)
    views_over_time = fields.Nested(DayCountSchema, many=True)
    downloads_over_time = fields.Nested(DayCountSchema, many=True)
    top_resources = fields.Nested(TopResourceSchema, many=True)
    top_searches = fields.Nested(SearchTermSchema, many=True)
    no_result_searches = fields.Nested(SearchTermSchema, many=True)
    active_contributors = fields.Nested(ContributorSchema, many=True)


class AdminOverviewResponseSchema(Schema):
    data = fields.Nested(AdminOverviewSchema)
