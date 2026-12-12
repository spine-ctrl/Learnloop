from __future__ import annotations

import re

PLACEHOLDER = re.compile(r"\{[^}]+\}")

EXPECTED = {
    ("GET", "/api/v1/health"),
    ("GET", "/api/v1/meta"),
    ("GET", "/api/v1/categories"),
    ("GET", "/api/v1/categories/{}"),
    ("GET", "/api/v1/tags"),
    ("GET", "/api/v1/resources"),
    ("POST", "/api/v1/resources"),
    ("GET", "/api/v1/resources/recent"),
    ("GET", "/api/v1/resources/popular"),
    ("GET", "/api/v1/resources/{}"),
    ("PATCH", "/api/v1/resources/{}"),
    ("DELETE", "/api/v1/resources/{}"),
    ("GET", "/api/v1/resources/{}/download"),
    ("GET", "/api/v1/resources/{}/preview"),
    ("POST", "/api/v1/resources/{}/view"),
    ("GET", "/api/v1/resources/{}/related"),
    ("GET", "/api/v1/resources/{}/ratings"),
    ("PUT", "/api/v1/resources/{}/rating"),
    ("DELETE", "/api/v1/resources/{}/rating"),
    ("GET", "/api/v1/resources/{}/comments"),
    ("POST", "/api/v1/resources/{}/comments"),
    ("PATCH", "/api/v1/comments/{}"),
    ("DELETE", "/api/v1/comments/{}"),
    ("POST", "/api/v1/resources/{}/reports"),
    ("GET", "/api/v1/files/{}"),
    ("POST", "/api/v1/auth/register"),
    ("POST", "/api/v1/auth/login"),
    ("POST", "/api/v1/auth/token"),
    ("POST", "/api/v1/auth/refresh"),
    ("POST", "/api/v1/auth/logout"),
    ("GET", "/api/v1/auth/me"),
    ("PATCH", "/api/v1/auth/me"),
    ("PUT", "/api/v1/auth/me/subjects"),
    ("POST", "/api/v1/auth/password/forgot"),
    ("POST", "/api/v1/auth/password/reset"),
    ("POST", "/api/v1/auth/password/change"),
    ("POST", "/api/v1/auth/email/verify"),
    ("POST", "/api/v1/auth/email/resend"),
    ("PATCH", "/api/v1/auth/email"),
    ("GET", "/api/v1/auth/sessions"),
    ("DELETE", "/api/v1/auth/sessions/{}"),
    ("POST", "/api/v1/auth/sessions/revoke-all"),
    ("GET", "/api/v1/auth/csrf"),
    ("GET", "/api/v1/auth/export"),
    ("DELETE", "/api/v1/auth/account"),
    ("GET", "/api/v1/me/saved"),
    ("PUT", "/api/v1/me/saved/{}"),
    ("DELETE", "/api/v1/me/saved/{}"),
    ("PUT", "/api/v1/me/saved/{}/study-status"),
    ("GET", "/api/v1/me/library/stats"),
    ("GET", "/api/v1/me/collections"),
    ("POST", "/api/v1/me/collections"),
    ("GET", "/api/v1/me/collections/{}"),
    ("PATCH", "/api/v1/me/collections/{}"),
    ("DELETE", "/api/v1/me/collections/{}"),
    ("PUT", "/api/v1/me/collections/{}/items/{}"),
    ("DELETE", "/api/v1/me/collections/{}/items/{}"),
    ("PUT", "/api/v1/me/collections/{}/order"),
    ("POST", "/api/v1/me/collections/{}/share"),
    ("DELETE", "/api/v1/me/collections/{}/share"),
    ("GET", "/api/v1/collections/share/{}"),
    ("GET", "/api/v1/me/uploads"),
    ("GET", "/api/v1/me/dashboard"),
    ("GET", "/api/v1/me/updates/count"),
    ("POST", "/api/v1/me/updates/seen"),
    ("GET", "/api/v1/me/updates"),
    ("GET", "/api/v1/announcements"),
    ("GET", "/api/v1/contributors/top"),
    ("GET", "/api/v1/users/{}"),
    ("GET", "/api/v1/users/{}/resources"),
    ("POST", "/api/v1/feedback"),
    ("GET", "/api/v1/admin/overview"),
    ("GET", "/api/v1/admin/moderation"),
    ("POST", "/api/v1/admin/resources/{}/approve"),
    ("POST", "/api/v1/admin/resources/{}/reject"),
    ("POST", "/api/v1/admin/resources/{}/request-changes"),
    ("POST", "/api/v1/admin/resources/{}/hide"),
    ("POST", "/api/v1/admin/resources/{}/remove"),
    ("POST", "/api/v1/admin/resources/{}/restore"),
    ("GET", "/api/v1/admin/reports"),
    ("PATCH", "/api/v1/admin/reports/{}"),
    ("PATCH", "/api/v1/admin/comments/{}"),
    ("GET", "/api/v1/admin/users"),
    ("PATCH", "/api/v1/admin/users/{}"),
    ("POST", "/api/v1/admin/users/{}/sign-out-everywhere"),
    ("GET", "/api/v1/admin/feedback"),
    ("PATCH", "/api/v1/admin/feedback/{}"),
    ("GET", "/api/v1/admin/announcements"),
    ("POST", "/api/v1/admin/announcements"),
    ("PATCH", "/api/v1/admin/announcements/{}"),
    ("DELETE", "/api/v1/admin/announcements/{}"),
    ("GET", "/api/v1/admin/categories"),
    ("POST", "/api/v1/admin/categories"),
    ("PATCH", "/api/v1/admin/categories/{}"),
    ("DELETE", "/api/v1/admin/categories/{}"),
    ("PUT", "/api/v1/admin/categories/order"),
    ("POST", "/api/v1/admin/tags/merge"),
    ("GET", "/api/v1/admin/audit"),
    ("GET", "/healthz"),
    ("GET", "/readyz"),
}


def normalize(path: str) -> str:
    return PLACEHOLDER.sub("{}", path)


def operations(spec: dict) -> set[tuple[str, str]]:
    result = set()
    for path, item in spec["paths"].items():
        for method in item:
            if method.upper() in {"GET", "POST", "PUT", "PATCH", "DELETE"}:
                result.add((method.upper(), normalize(path)))
    return result


def test_openapi_documents_every_endpoint(client) -> None:
    response = client.get("/api/v1/openapi.json")
    assert response.status_code == 200
    spec = response.get_json()
    assert spec["openapi"].startswith("3.")
    assert spec["info"]["title"] == "LearnLoop API"

    documented = operations(spec)
    missing = EXPECTED - documented
    assert not missing, f"Missing from OpenAPI: {sorted(missing)}"
    assert all(
        path.startswith(("/api/v1/", "/healthz", "/readyz")) for path in spec["paths"]
    )


def test_openapi_declares_both_client_authentication_methods(client) -> None:
    spec = client.get("/api/v1/openapi.json").get_json()
    schemes = spec["components"]["securitySchemes"]
    assert schemes["sessionCookie"] == {
        "type": "apiKey",
        "in": "cookie",
        "name": "ll_session",
    }
    assert schemes["bearerAuth"]["type"] == "http"
    assert schemes["bearerAuth"]["scheme"] == "bearer"
    assert schemes["csrfToken"]["in"] == "header"


def test_every_documented_operation_has_a_success_response(client) -> None:
    spec = client.get("/api/v1/openapi.json").get_json()
    for path, item in spec["paths"].items():
        for method, operation in item.items():
            if method.upper() not in {"GET", "POST", "PUT", "PATCH", "DELETE"}:
                continue
            codes = {str(code) for code in operation.get("responses", {})}
            assert any(code.startswith("2") for code in codes), (path, method, codes)
