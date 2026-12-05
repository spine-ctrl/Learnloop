from __future__ import annotations

import logging
import uuid
from typing import Any

from flask import Flask, Response, g, jsonify, request
from marshmallow import ValidationError
from werkzeug.exceptions import HTTPException

from app.core.errors import ApiError

logger = logging.getLogger(__name__)

STATUS_CODES = {
    400: "BAD_REQUEST",
    401: "UNAUTHENTICATED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    413: "PAYLOAD_TOO_LARGE",
    415: "UNSUPPORTED_MEDIA_TYPE",
    422: "VALIDATION_FAILED",
    429: "RATE_LIMITED",
    503: "SERVICE_UNAVAILABLE",
}


def install_error_handlers(app: Flask) -> None:
    @app.before_request
    def set_request_id() -> None:
        supplied = request.headers.get("X-Request-ID", "")
        g.request_id = supplied[:64] if supplied else str(uuid.uuid4())

    @app.after_request
    def add_request_id(response: Response) -> Response:
        response.headers["X-Request-ID"] = g.get("request_id", "unknown")
        return response

    @app.errorhandler(ApiError)
    def handle_api_error(error: ApiError) -> Response:
        return problem(
            status=error.status_code,
            code=error.code,
            title=error.title,
            detail=error.detail,
            errors=error.errors,
            headers=error.headers,
        )

    @app.errorhandler(ValidationError)
    def handle_validation_error(error: ValidationError) -> Response:
        return problem(
            status=422,
            code="VALIDATION_FAILED",
            title="Validation failed",
            detail="One or more fields are invalid.",
            errors=normalize_errors(error.messages),
        )

    @app.errorhandler(HTTPException)
    def handle_http_error(error: HTTPException) -> Response:
        status = error.code or 500
        payload = getattr(error, "data", None)
        messages = payload.get("messages") if isinstance(payload, dict) else None
        return problem(
            status=status,
            code=STATUS_CODES.get(status, "HTTP_ERROR"),
            title=error.name or "Request failed",
            detail=error.description or "The request could not be completed.",
            errors=normalize_errors(messages),
        )

    @app.errorhandler(Exception)
    def handle_unexpected_error(error: Exception) -> Response:
        logger.exception("Unhandled API error", exc_info=error)
        return problem(
            status=500,
            code="INTERNAL_ERROR",
            title="Internal server error",
            detail="The server could not complete the request.",
        )


def normalize_errors(messages: Any, location: str = "") -> list[dict[str, str]] | None:
    locations = {"json", "query", "path", "headers", "cookies", "form"}
    errors: list[dict[str, str]] = []

    def walk(node: Any, field: str, depth: int) -> None:
        if isinstance(node, dict):
            for key, value in node.items():
                name = str(key)
                if depth == 0 and name in locations:
                    walk(value, field, depth + 1)
                else:
                    walk(value, f"{field}.{name}" if field else name, depth + 1)
        elif isinstance(node, (list, tuple)):
            for item in node:
                walk(item, field, depth + 1)
        elif field:
            errors.append({"field": field, "message": str(node)})

    walk(messages, location, 0)
    return errors or None


def problem(
    status: int,
    code: str,
    title: str,
    detail: str,
    errors: Any = None,
    headers: dict[str, str] | None = None,
) -> Response:
    body: dict[str, Any] = {
        "type": f"/errors/{code.lower()}",
        "title": title,
        "status": status,
        "detail": detail,
        "code": code,
        "request_id": g.get("request_id", "unknown"),
    }
    if errors is not None:
        body["errors"] = errors
    response = jsonify(body)
    response.status_code = status
    response.mimetype = "application/problem+json"
    for name, value in (headers or {}).items():
        response.headers[name] = value
    return response
