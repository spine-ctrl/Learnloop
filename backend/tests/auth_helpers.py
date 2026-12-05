from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from app.core.security import generate_token, hash_token
from app.db import session_scope
from app.models import Session


def as_user(user_id: str) -> dict[str, str]:
    """Create a bearer session for a user and return Authorization headers."""
    token = generate_token()
    with session_scope() as database_session:
        database_session.add(
            Session(
                user_id=UUID(user_id),
                token_hash=hash_token(token),
                client_type="android",
                expires_at=datetime.now(timezone.utc) + timedelta(days=1),
            )
        )
        database_session.commit()
    return {"Authorization": f"Bearer {token}"}
