"""Create or repair the local demo account used for manual testing.

Run this only against a development database. It is idempotent: running it again
resets the demo password, unlocks the account and restores the demo profile.
"""

from __future__ import annotations

import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.config import Config  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db import init_db, session_scope  # noqa: E402
from app.models import Category, Profile, User, UserSubject  # noqa: E402
from app.seed import seed_categories  # noqa: E402
from sqlalchemy import delete, select  # noqa: E402

EMAIL = "demo@learnloop.test"
PASSWORD = "DemoPass123!"
DISPLAY_NAME = "Aisha Khan"
SUBJECT_SLUGS = ("science", "mathematics")


def main() -> None:
    settings = Config.from_env()
    if settings.environment != "development":
        raise SystemExit("Refusing to seed the demo account outside development.")

    init_db(settings.database_url)
    seed_categories()

    with session_scope() as session:
        user = session.scalars(select(User).where(User.email == EMAIL)).one_or_none()
        if user is None:
            user = User(email=EMAIL, password_hash=hash_password(PASSWORD))
            session.add(user)
            session.flush()
        else:
            user.password_hash = hash_password(PASSWORD)

        user.role = "student"
        user.status = "active"
        user.email_verified_at = datetime.now(timezone.utc)
        user.failed_login_count = 0
        user.locked_until = None
        user.deleted_at = None

        profile = session.get(Profile, user.id)
        if profile is None:
            profile = Profile(user_id=user.id)
            session.add(profile)
        profile.display_name = DISPLAY_NAME
        profile.grade = 10
        profile.language = "English"
        profile.avatar_tint = "mint"

        session.execute(delete(UserSubject).where(UserSubject.user_id == user.id))
        categories = {
            category.slug: category
            for category in session.scalars(
                select(Category).where(Category.slug.in_(SUBJECT_SLUGS))
            )
        }
        for position, slug in enumerate(SUBJECT_SLUGS, start=1):
            category = categories.get(slug)
            if category is None:
                raise SystemExit(f"Missing seeded category: {slug}")
            session.add(
                UserSubject(
                    user_id=user.id,
                    category_id=category.id,
                    position=position,
                )
            )
        session.commit()

    print(f"Demo account ready: {EMAIL} / {PASSWORD}")
    print("See README.md > Dev login for the API and web run commands.")


if __name__ == "__main__":
    main()
