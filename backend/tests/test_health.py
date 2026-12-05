from __future__ import annotations

from app import db


def test_health_reports_connected(client, monkeypatch) -> None:
    monkeypatch.setattr(db, "database_is_available", lambda: True)

    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.get_json() == {"data": {"status": "ok", "database": "connected"}}
    assert response.headers["X-Request-ID"]


def test_health_reports_unavailable_database(client, monkeypatch) -> None:
    monkeypatch.setattr(db, "database_is_available", lambda: False)

    response = client.get("/api/v1/health")

    assert response.status_code == 503
    body = response.get_json()
    assert body["code"] == "SERVICE_UNAVAILABLE"
    assert body["detail"] == "The database is not reachable."
    assert response.mimetype == "application/problem+json"


def test_openapi_and_swagger_are_available(client) -> None:
    spec = client.get("/api/v1/openapi.json")
    docs = client.get("/api/v1/docs")

    assert spec.status_code == 200
    assert "/api/v1/health" in spec.get_json()["paths"]
    assert docs.status_code == 200
    assert b"swagger" in docs.data.lower()
