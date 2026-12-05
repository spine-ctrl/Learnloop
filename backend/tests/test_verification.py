from __future__ import annotations

PASSWORD = "Password123!"


def console_token(capsys, prefix: str) -> str:
    lines = [
        line for line in capsys.readouterr().out.splitlines() if line.startswith(prefix)
    ]
    assert lines, f"No {prefix} token was printed"
    return lines[-1].split()[1]


def register(api, email: str = "verify@example.test") -> None:
    response = api(
        "POST",
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD},
    )
    assert response.status_code == 201


def test_email_verification_is_one_use(api, capsys) -> None:
    register(api)
    token = console_token(capsys, "VERIFICATION_TOKEN")

    verified = api("POST", "/api/v1/auth/email/verify", json={"token": token})
    assert verified.status_code == 200
    me = api("GET", "/api/v1/auth/me").get_json()["data"]
    assert me["user"]["email_verified_at"] is not None

    again = api("POST", "/api/v1/auth/email/verify", json={"token": token})
    assert again.status_code == 400
    assert again.get_json()["code"] == "BAD_REQUEST"


def test_resend_and_change_email(api, capsys) -> None:
    register(api)
    api("POST", "/api/v1/auth/email/resend")
    first_token = console_token(capsys, "VERIFICATION_TOKEN")

    changed = api("PATCH", "/api/v1/auth/email", json={"email": "new@example.test"})
    assert changed.status_code == 200
    second_token = console_token(capsys, "VERIFICATION_TOKEN")
    assert second_token != first_token

    verified = api("POST", "/api/v1/auth/email/verify", json={"token": second_token})
    assert verified.status_code == 200
    me = api("GET", "/api/v1/auth/me").get_json()["data"]
    assert me["user"]["email"] == "new@example.test"

    stale = api("POST", "/api/v1/auth/email/verify", json={"token": first_token})
    assert stale.status_code == 400


def test_verification_requests_are_rate_limited(api) -> None:
    register(api)
    statuses = [api("POST", "/api/v1/auth/email/resend").status_code for _ in range(6)]

    assert statuses[:5] == [200] * 5
    assert statuses[5] == 429
    assert (
        api(
            "PATCH", "/api/v1/auth/email", json={"email": "other@example.test"}
        ).status_code
        == 429
    )


def test_password_reset_is_one_use(api, capsys) -> None:
    register(api)
    forgot = api(
        "POST",
        "/api/v1/auth/password/forgot",
        json={"email": "verify@example.test"},
    )
    assert forgot.status_code == 202
    token = console_token(capsys, "RESET_TOKEN")

    reset = api(
        "POST",
        "/api/v1/auth/password/reset",
        json={"token": token, "password": "NewPassword123!"},
    )
    assert reset.status_code == 200
    api("POST", "/api/v1/auth/logout")

    old_login = api(
        "POST",
        "/api/v1/auth/login",
        json={"email": "verify@example.test", "password": PASSWORD},
    )
    assert old_login.status_code == 401

    new_login = api(
        "POST",
        "/api/v1/auth/login",
        json={"email": "verify@example.test", "password": "NewPassword123!"},
    )
    assert new_login.status_code == 200

    reused = api(
        "POST",
        "/api/v1/auth/password/reset",
        json={"token": token, "password": "AnotherPassword123!"},
    )
    assert reused.status_code == 400


def test_forgot_password_is_neutral_for_unknown_email(api, capsys) -> None:
    response = api(
        "POST",
        "/api/v1/auth/password/forgot",
        json={"email": "nobody@example.test"},
    )

    assert response.status_code == 202
    assert "RESET_TOKEN" not in capsys.readouterr().out


def test_change_password_requires_correct_current_password(api) -> None:
    register(api)
    bad = api(
        "POST",
        "/api/v1/auth/password/change",
        json={
            "current_password": "WrongPassword1!",
            "new_password": "AnotherPassword123!",
        },
    )
    assert bad.status_code == 422

    good = api(
        "POST",
        "/api/v1/auth/password/change",
        json={
            "current_password": PASSWORD,
            "new_password": "AnotherPassword123!",
        },
    )
    assert good.status_code == 200
