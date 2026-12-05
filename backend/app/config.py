from __future__ import annotations

import os
from dataclasses import dataclass

from dotenv import load_dotenv

DEFAULT_DATABASE_URL = "postgresql+psycopg://learnloop@localhost:5432/learnloop"
DEFAULT_TEST_DATABASE_URL = (
    "postgresql+psycopg://learnloop@localhost:5432/learnloop_test"
)


@dataclass(frozen=True, slots=True)
class Config:
    database_url: str
    test_database_url: str
    secret_key: str
    environment: str = "development"
    storage_dir: str = ""

    @classmethod
    def from_env(cls) -> Config:
        load_dotenv()
        return cls(
            database_url=os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL),
            test_database_url=os.getenv("TEST_DATABASE_URL", DEFAULT_TEST_DATABASE_URL),
            secret_key=os.getenv("SECRET_KEY", "development-only-secret"),
            environment=os.getenv("FLASK_ENV", "development"),
            storage_dir=os.getenv("STORAGE_DIR", ""),
        )
