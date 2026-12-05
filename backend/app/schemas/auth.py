from __future__ import annotations

from marshmallow import Schema, fields, validate


class Meta:
    unknown = "exclude"


class RegisterSchema(Schema):
    email = fields.Email(required=True)
    password = fields.String(required=True, validate=validate.Length(min=8, max=128))
    display_name = fields.String(validate=validate.Length(min=1, max=80))

    class Meta(Meta):
        pass


class LoginSchema(Schema):
    email = fields.Email(required=True)
    password = fields.String(required=True, validate=validate.Length(min=1, max=128))

    class Meta(Meta):
        pass


class ResetPasswordSchema(Schema):
    token = fields.String(required=True, validate=validate.Length(min=20, max=200))
    password = fields.String(required=True, validate=validate.Length(min=8, max=128))

    class Meta(Meta):
        pass


class EmailSchema(Schema):
    email = fields.Email(required=True)

    class Meta(Meta):
        pass


class TokenSchema(Schema):
    token = fields.String(required=True, validate=validate.Length(min=20, max=200))

    class Meta(Meta):
        pass


class ChangePasswordSchema(Schema):
    current_password = fields.String(required=True)
    new_password = fields.String(
        required=True, validate=validate.Length(min=8, max=128)
    )

    class Meta(Meta):
        pass


class ProfileUpdateSchema(Schema):
    display_name = fields.String(validate=validate.Length(min=1, max=80))
    bio = fields.String(allow_none=True, validate=validate.Length(max=500))
    grade = fields.Integer(allow_none=True, validate=validate.Range(min=1, max=12))
    language = fields.String(allow_none=True, validate=validate.Length(max=20))
    board = fields.String(allow_none=True, validate=validate.Length(max=80))
    locality = fields.String(allow_none=True, validate=validate.Length(max=80))
    school = fields.String(allow_none=True, validate=validate.Length(max=120))
    avatar_tint = fields.String(
        validate=validate.OneOf(("sky", "mint", "lilac", "butter", "peach"))
    )

    class Meta(Meta):
        pass


class SubjectsSchema(Schema):
    category_ids = fields.List(
        fields.UUID(), required=True, validate=validate.Length(min=1, max=3)
    )

    class Meta(Meta):
        pass


class StatusSchema(Schema):
    status = fields.String(
        required=True, validate=validate.OneOf(("active", "suspended"))
    )

    class Meta(Meta):
        pass


class MessageSchema(Schema):
    message = fields.String()


class CsrfSchema(Schema):
    csrf_token = fields.String()


class CsrfResponseSchema(Schema):
    data = fields.Nested(CsrfSchema)


class MessageResponseSchema(Schema):
    data = fields.Nested(MessageSchema)


class TokenDataSchema(Schema):
    access_token = fields.String()
    token_type = fields.String()
    expires_at = fields.DateTime(format="iso")


class TokenResponseSchema(Schema):
    data = fields.Nested(TokenDataSchema)


class UserSchema(Schema):
    id = fields.UUID()
    email = fields.Email()
    role = fields.String()
    status = fields.String()
    email_verified_at = fields.DateTime(format="iso", allow_none=True)
    created_at = fields.DateTime(format="iso")


class ProfileSchema(Schema):
    display_name = fields.String()
    bio = fields.String(allow_none=True)
    grade = fields.Integer(allow_none=True)
    language = fields.String(allow_none=True)
    board = fields.String(allow_none=True)
    locality = fields.String(allow_none=True)
    school = fields.String(allow_none=True)
    avatar_tint = fields.String()


class CategoryBriefSchema(Schema):
    id = fields.UUID()
    name = fields.String()
    slug = fields.String()
    tint = fields.String()


class MeDataSchema(Schema):
    user = fields.Nested(UserSchema)
    profile = fields.Nested(ProfileSchema)
    subjects = fields.Nested(CategoryBriefSchema, many=True)
    onboarding_complete = fields.Boolean()


class MeResponseSchema(Schema):
    data = fields.Nested(MeDataSchema)


class SessionSchema(Schema):
    id = fields.UUID()
    client_type = fields.String()
    user_agent = fields.String(allow_none=True)
    created_at = fields.DateTime(format="iso")
    last_used_at = fields.DateTime(format="iso", allow_none=True)
    expires_at = fields.DateTime(format="iso")
    current = fields.Boolean()


class SessionListSchema(Schema):
    data = fields.Nested(SessionSchema, many=True)


class ExportResponseSchema(Schema):
    data = fields.Dict()
