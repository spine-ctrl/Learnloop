from __future__ import annotations

from app.core.auth import AuthContext, require_user
from app.core.rate_limit import enforce_rate_limit

ADMIN_LIMIT = 300
ADMIN_WINDOW = 60


def staff() -> AuthContext:
    """Authorize a moderator or admin and apply the shared admin rate limit."""
    context = require_user(roles=("moderator", "admin"))
    enforce_rate_limit(f"admin:{context.user.id}", ADMIN_LIMIT, ADMIN_WINDOW)
    return context


def admin() -> AuthContext:
    """Authorize an admin and apply the shared admin rate limit."""
    context = require_user(roles=("admin",))
    enforce_rate_limit(f"admin:{context.user.id}", ADMIN_LIMIT, ADMIN_WINDOW)
    return context
