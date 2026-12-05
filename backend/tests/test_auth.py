from __future__ import annotations

from sqlalchemy import select

from app.db import session_scope
from app.models import User

EMAIL = "student@example.test"
PASSWORD = "Password123!"


def register_student(api, email: str = EMAIL) -> None:
    response = api(
        "POST",
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD, "display_name": "Aisha"},
    )
    assert response.status_code == 201, response.get_json()


def test_register_sets_cookie_and_me_works(api) -> None:
    response = api(
        "POST",
        "/api/v1/auth/register",
        json={"email": EMAIL, "password": PASSWORD, "display_name": "Aisha"},
    )

    assert response.status_code == 201
    assert "ll_session" in response.headers.getlist("Set-Cookie")[0]
    me = api("GET", "/api/v1/auth/me")
    assert me.status_code == 200
    body = me.get_json()["data"]
    assert body["user"]["email"] == EMAIL
    assert body["profile"]["display_name"] == "Aisha"
    assert body["onboarding_complete"] is False
    assert body["user"]["created_at"].endswith("+00:00")


def test_login_and_logout_cycle(api) -> None:
    register_student(api)
    api("POST", "/api/v1/auth/logout")

    login = api(
        "POST", "/api/v1/auth/login", json={"email": EMAIL, "password": PASSWORD}
    )
    assert login.status_code == 200
    assert api("GET", "/api/v1/auth/me").status_code == 200

    logout = api("POST", "/api/v1/auth/logout")
    assert logout.status_code == 200
    assert api("GET", "/api/v1/auth/me").status_code == 401


def test_token_login_refresh_and_bearer_access(api, clean_client) -> None:
    register_student(api)
    issued = api(
        "POST", "/api/v1/auth/token", json={"email": EMAIL, "password": PASSWORD}
    )
    token = issued.get_json()["data"]["access_token"]

    me = clean_client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert me.status_code == 200
    assert me.headers["Cache-Control"] == "private, no-store"

    refreshed = clean_client.post(
        "/api/v1/auth/refresh", headers={"Authorization": f"Bearer {token}"}
    )
    assert refreshed.status_code == 200
    new_token = refreshed.get_json()["data"]["access_token"]
    assert new_token != token
    invalid = clean_client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert invalid.status_code == 401


def test_duplicate_email_is_rejected(api) -> None:
    register_student(api)
    response = api(
        "POST",
        "/api/v1/auth/register",
        json={"email": EMAIL.upper(), "password": PASSWORD},
    )

    assert response.status_code == 409
    assert response.get_json()["code"] == "CONFLICT"


def test_wrong_password_is_generic_unauthenticated(api) -> None:
    register_student(api)
    response = api(
        "POST",
        "/api/v1/auth/login",
        json={"email": EMAIL, "password": "WrongPassword1!"},
    )

    assert response.status_code == 401
    assert response.get_json()["code"] == "UNAUTHENTICATED"


def test_validation_failure_uses_problem_json(api) -> None:
    response = api(
        "POST",
        "/api/v1/auth/register",
        json={"email": "not-an-email", "password": "short"},
    )

    assert response.status_code == 422
    assert response.mimetype == "application/problem+json"
    body = response.get_json()
    assert body["code"] == "VALIDATION_FAILED"
    assert body["request_id"] == response.headers["X-Request-ID"]
    assert {error["field"] for error in body["errors"]} >= {"email", "password"}


def test_csrf_token_is_required_for_web_writes(clean_client) -> None:
    response = clean_client.post(
        "/api/v1/auth/register", json={"email": EMAIL, "password": PASSWORD}
    )

    assert response.status_code == 403
    assert response.get_json()["code"] == "CSRF_FAILED"


def test_login_rate_limit(api) -> None:
    register_student(api)
    api("POST", "/api/v1/auth/logout")
    statuses = [
        api(
            "POST",
            "/api/v1/auth/login",
            json={"email": EMAIL, "password": "WrongPassword1!"},
        ).status_code
        for _ in range(6)
    ]

    assert statuses[-1] == 429
    assert statuses[-1] != statuses[0]


def test_suspended_account_is_blocked(api, clean_client) -> None:
    register_student(api)
    with session_scope() as database_session:
        user = database_session.scalars(select(User).where(User.email == EMAIL)).one()
        user.status = "suspended"
        database_session.commit()

    response = clean_client.get("/api/v1/auth/me")

    assert response.status_code == 403
    assert response.get_json()["code"] == "ACCOUNT_SUSPENDED"
