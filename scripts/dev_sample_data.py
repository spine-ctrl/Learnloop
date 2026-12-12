"""Create varied development data for manual Explore and moderation testing.

Run this only against a development database:

    .venv/bin/python scripts/dev_sample_data.py

It is safe to run again: sample rows use deterministic IDs and sample-only
child rows are replaced in place.
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.config import Config  # noqa: E402
from sample_seed import seed_sample  # noqa: E402


def main() -> None:
    config = Config.from_env()
    if config.environment != "development":
        raise SystemExit("Refusing to seed sample data outside development.")
    counts = seed_sample(config)
    print(
        f"Sample data ready: {counts['resources']} resources "
        f"({counts['published']} published) and {counts['accounts']} accounts."
    )
    print("Student: student@learnloop.test / StudentPass123!")
    print("Moderator: moderator@learnloop.test / ModeratorPass123!")
    print("Admin: admin@learnloop.test / AdminPass123!")


if __name__ == "__main__":
    main()
