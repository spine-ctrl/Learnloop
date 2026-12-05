from __future__ import annotations

from sqlalchemy import func
from sqlalchemy.dialects.postgresql import insert

from app.config import Config
from app.db import init_db, session_scope
from app.models import Category

SEED_CATEGORIES = (
    (
        "Mathematics",
        "mathematics",
        "Numbers, algebra, geometry and statistics.",
        "math",
        "sky",
    ),
    (
        "Science",
        "science",
        "Biology, chemistry, physics and earth science.",
        "atom",
        "mint",
    ),
    (
        "Languages",
        "languages",
        "Reading, writing and conversation guides.",
        "language",
        "lilac",
    ),
    (
        "Computer Science",
        "computer-science",
        "Programming, systems and digital skills.",
        "code",
        "butter",
    ),
    (
        "Social Studies",
        "social-studies",
        "History, geography, civics and culture.",
        "building-community",
        "peach",
    ),
    (
        "Exam Preparation",
        "exam-preparation",
        "Revision notes, past papers and study plans.",
        "clipboard-check",
        "sky",
    ),
    (
        "Skills and Vocational",
        "skills-and-vocational",
        "Practical trade and life skills.",
        "tools",
        "mint",
    ),
    (
        "Other",
        "other",
        "Material that does not fit another subject.",
        "category",
        "lilac",
    ),
)


def seed_categories() -> int:
    with session_scope() as session:
        for position, (name, slug, description, icon, tint) in enumerate(
            SEED_CATEGORIES, start=1
        ):
            statement = insert(Category).values(
                name=name,
                slug=slug,
                description=description,
                icon=icon,
                tint=tint,
                sort_order=position,
                active=True,
            )
            session.execute(
                statement.on_conflict_do_update(
                    index_elements=["slug"],
                    set_={
                        "name": statement.excluded.name,
                        "description": statement.excluded.description,
                        "icon": statement.excluded.icon,
                        "tint": statement.excluded.tint,
                        "sort_order": statement.excluded.sort_order,
                        "active": statement.excluded.active,
                        "updated_at": func.now(),
                    },
                )
            )
        session.commit()
    return len(SEED_CATEGORIES)


def main() -> None:
    settings = Config.from_env()
    init_db(settings.database_url)
    count = seed_categories()
    print(f"Seeded {count} categories.")


if __name__ == "__main__":
    main()
