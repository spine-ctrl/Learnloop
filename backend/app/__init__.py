from __future__ import annotations

from pathlib import Path

from flask import Flask
from flask_smorest import Api

from .api.account import bp as account_bp
from .api.admin_audit import bp as admin_audit_bp
from .api.admin_categories import bp as admin_categories_bp
from .api.admin_overview import bp as admin_overview_bp
from .api.admin_users import bp as admin_users_bp
from .api.announcements import bp as announcements_bp
from .api.auth import bp as auth_bp
from .api.community import bp as community_bp
from .api.dashboard import bp as dashboard_bp
from .api.discovery import bp as discovery_bp
from .api.feedback import bp as feedback_bp
from .api.health import bp as health_bp
from .api.library import bp as library_bp
from .api.moderation import bp as moderation_bp
from .api.profiles import bp as profiles_bp
from .api.resources import bp as resources_bp
from .api.system import bp as system_bp
from .config import Config
from .core.auth import install_auth
from .core.limits import MAX_UPLOAD_BYTES
from .db import init_db
from .errors import install_error_handlers
from .storage import LocalDiskStorage

API_TITLE = "LearnLoop API"
API_VERSION = "v1"
OPENAPI_PREFIX = "/api/v1"
SWAGGER_UI_URL = "https://cdn.jsdelivr.net/npm/swagger-ui-dist/"


def create_app(config: Config | None = None) -> Flask:
    settings = config or Config.from_env()
    app = Flask(__name__)
    app.json.sort_keys = False
    app.config.update(
        SECRET_KEY=settings.secret_key,
        DATABASE_URL=settings.database_url,
        ENVIRONMENT=settings.environment,
        API_TITLE=API_TITLE,
        API_VERSION=API_VERSION,
        OPENAPI_VERSION="3.1.0",
        OPENAPI_URL_PREFIX=OPENAPI_PREFIX,
        OPENAPI_JSON_PATH="openapi.json",
        OPENAPI_SWAGGER_UI_PATH="docs",
        OPENAPI_SWAGGER_UI_URL=SWAGGER_UI_URL,
        API_SPEC_OPTIONS={
            "components": {
                "securitySchemes": {
                    "sessionCookie": {
                        "type": "apiKey",
                        "in": "cookie",
                        "name": "ll_session",
                    },
                    "bearerAuth": {"type": "http", "scheme": "bearer"},
                    "csrfToken": {
                        "type": "apiKey",
                        "in": "header",
                        "name": "X-CSRF-Token",
                    },
                }
            }
        },
    )
    app.extensions["learnloop_settings"] = settings
    storage_root = (
        Path(settings.storage_dir)
        if settings.storage_dir
        else (Path(app.instance_path) / "uploads")
    )
    app.extensions["storage"] = LocalDiskStorage(storage_root, settings.secret_key)
    app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES + 1024 * 1024

    init_db(settings.database_url)

    api = Api(app)
    api.register_blueprint(health_bp)
    api.register_blueprint(auth_bp)
    api.register_blueprint(account_bp)
    api.register_blueprint(discovery_bp)
    api.register_blueprint(resources_bp)
    api.register_blueprint(library_bp)
    api.register_blueprint(dashboard_bp)
    api.register_blueprint(community_bp)
    api.register_blueprint(moderation_bp)
    api.register_blueprint(admin_audit_bp)
    api.register_blueprint(admin_overview_bp)
    api.register_blueprint(admin_users_bp)
    api.register_blueprint(admin_categories_bp)
    api.register_blueprint(announcements_bp)
    api.register_blueprint(feedback_bp)
    api.register_blueprint(profiles_bp)
    api.register_blueprint(system_bp)

    install_error_handlers(app)
    install_auth(app)
    return app
