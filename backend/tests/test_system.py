from __future__ import annotations

from app import db
from app.api.system import system_bp


class UnhealthyStorage:
    def healthy(self) -> bool:
        return False


def enable(application) -> None:
    if system_bp.name not in application.blueprints:
        application.register_blueprint(system_bp)


def test_healthz_is_alive_without_database(client, monkeypatch) -> None:
    enable(client.application)

    def reject_database_call() -> bool:
        raise AssertionError("Liveness must not probe the database.")

    monkeypatch.setattr(db, "database_is_available", reject_database_call)

    response = client.get("/healthz")

    assert response.status_code == 200
    assert response.get_json() == {"data": {"status": "ok"}}
    assert response.headers["X-Request-ID"]


def test_readyz_reports_connected_dependencies(clean_client) -> None:
    enable(clean_client.application)

    response = clean_client.get("/readyz")

    assert response.status_code == 200, response.get_json()
    assert response.get_json() == {
        "data": {
            "status": "ok",
            "database": "connected",
            "storage": "connected",
        }
    }


def test_readyz_reports_unreachable_database(clean_client, monkeypatch) -> None:
    enable(clean_client.application)
    monkeypatch.setattr(db, "database_is_available", lambda: False)

    response = clean_client.get("/readyz")

    assert response.status_code == 503
    body = response.get_json()
    assert body["code"] == "SERVICE_UNAVAILABLE"
    assert body["detail"] == "The database is not reachable."
    assert body["request_id"]
    assert response.mimetype == "application/problem+json"


def test_readyz_reports_unhealthy_storage(clean_client) -> None:
    application = clean_client.application
    enable(application)
    original = application.extensions["storage"]
    application.extensions["storage"] = UnhealthyStorage()
    try:
        response = clean_client.get("/readyz")
    finally:
        application.extensions["storage"] = original

    assert response.status_code == 503
    body = response.get_json()
    assert body["code"] == "SERVICE_UNAVAILABLE"
    assert body["detail"] == "The storage service is not reachable."
    assert response.mimetype == "application/problem+json"
    assert clean_client.get("/readyz").status_code == 200
