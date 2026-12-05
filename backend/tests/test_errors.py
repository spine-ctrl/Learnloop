from __future__ import annotations

from app import db


def test_unknown_api_route_returns_problem_json(client) -> None:
    response = client.get("/api/v1/no-such-route")

    assert response.status_code == 404
    body = response.get_json()
    assert body["code"] == "NOT_FOUND"
    assert body["request_id"] == response.headers["X-Request-ID"]
    assert response.mimetype == "application/problem+json"


def test_request_id_header_is_echoed(client, monkeypatch) -> None:
    monkeypatch.setattr(db, "database_is_available", lambda: True)

    response = client.get("/api/v1/health", headers={"X-Request-ID": "probe-123"})

    assert response.status_code == 200
    assert response.headers["X-Request-ID"] == "probe-123"
