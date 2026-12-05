from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select

from app.db import session_scope
from app.models import Category, Resource, User

PASSWORD = "Password123!"
DESCRIPTION = "A useful set of revision notes for the final examination."
LINK = "https://www.youtube.com/watch?v=learnloop"


def verify_email(email: str) -> str:
    with session_scope() as database_session:
        user = database_session.scalars(select(User).where(User.email == email)).one()
        user.email_verified_at = datetime.now(timezone.utc)
        database_session.commit()
        return str(user.id)


def register_verified(api, email: str) -> str:
    response = api(
        "POST",
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD, "display_name": "Aisha"},
    )
    assert response.status_code == 201, response.get_json()
    return verify_email(email)


def set_role(email: str, role: str) -> None:
    with session_scope() as database_session:
        user = database_session.scalars(select(User).where(User.email == email)).one()
        user.role = role
        database_session.commit()


def set_category_active(slug: str, active: bool) -> None:
    with session_scope() as database_session:
        category = database_session.scalars(
            select(Category).where(Category.slug == slug)
        ).one()
        category.active = active
        database_session.commit()


def set_stats(resource_id: str, **values) -> None:
    with session_scope() as database_session:
        resource = database_session.get(Resource, UUID(resource_id))
        assert resource is not None
        for field, value in values.items():
            setattr(resource, field, value)
        database_session.commit()


def published_link(api, title: str, **overrides) -> dict:
    overrides.setdefault("title", title)
    resource = add_link(api, **overrides)
    publish(resource["id"])
    return resource


def category_id() -> str:
    with session_scope() as database_session:
        category = database_session.scalars(
            select(Category).where(Category.slug == "science")
        ).one()
        return str(category.id)


def publish(resource_id: str) -> None:
    with session_scope() as database_session:
        resource = database_session.get(Resource, UUID(resource_id))
        assert resource is not None
        resource.status = "published"
        resource.published_at = datetime.now(timezone.utc)
        database_session.commit()


def upload_fields(**overrides) -> dict:
    fields = {
        "title": "Cell Biology Revision Notes",
        "description": DESCRIPTION,
        "category_id": category_id(),
        "grade": "10",
        "tags": "biology,cells",
    }
    fields.update(overrides)
    return fields


def add_link(api, **overrides) -> dict:
    payload = {
        "kind": "link",
        "external_url": LINK,
        "title": "Cell Biology Video",
        "description": DESCRIPTION,
        "category_id": category_id(),
        "grade": 10,
    }
    payload.update(overrides)
    response = api("POST", "/api/v1/resources", json=payload)
    assert response.status_code == 201, response.get_json()
    return response.get_json()["data"]


def pdf_content() -> bytes:
    return b"%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n"


def upload_pdf(api, **overrides) -> dict:
    fields = upload_fields(**overrides.pop("metadata", {}))
    filename = overrides.pop("filename", "notes.pdf")
    mime = overrides.pop("mime", "application/pdf")
    content = overrides.pop("content", pdf_content())
    response = api(
        "POST",
        "/api/v1/resources",
        data=fields,
        files={"file": (filename, content, mime)},
    )
    assert response.status_code == 201, response.get_json()
    return response.get_json()["data"]
