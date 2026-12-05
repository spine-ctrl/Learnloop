from __future__ import annotations

import base64
import hashlib
import hmac
import time
from abc import ABC, abstractmethod
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote
from uuid import uuid4

SIGNED_PATH_PREFIX = "/api/v1/files/"
MAX_SIGNED_LIFETIME = 3600


def signature_for(key: str, expires: str, mode: str, secret: str) -> str:
    message = f"{key}\n{expires}\n{mode}".encode("utf-8")
    digest = hmac.new(secret.encode("utf-8"), message, hashlib.sha256).digest()
    return base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")


class Storage(ABC):
    """Interface for storing uploaded bytes and issuing access URLs."""

    @abstractmethod
    def save(self, key: str, content: bytes) -> str:
        """Store bytes under a key and return that key."""

    @abstractmethod
    def read(self, key: str) -> bytes:
        """Return bytes stored under a key."""

    @abstractmethod
    def delete(self, key: str) -> None:
        """Remove a key. Missing keys are not an error."""

    @abstractmethod
    def exists(self, key: str) -> bool:
        """Report whether a key exists."""

    @abstractmethod
    def healthy(self) -> bool:
        """Report whether the backing store can be reached."""

    @abstractmethod
    def signed_url(self, key: str, expires_at: datetime, mode: str) -> str:
        """Return a short-lived URL for a stored key."""

    @abstractmethod
    def authorize_signed_key(
        self, key: str, expires: str, signature: str, mode: str
    ) -> bool:
        """Report whether signed request parameters are valid for a key."""


class LocalDiskStorage(Storage):
    """Storage adapter that writes files beneath a local directory."""

    def __init__(self, root: str | Path, secret_key: str) -> None:
        self.root = Path(root).resolve()
        self.secret_key = secret_key

    def _path(self, key: str) -> Path:
        candidate = Path(key)
        if not key.strip() or candidate.is_absolute() or ".." in candidate.parts:
            raise ValueError("Unsafe storage key.")
        path = (self.root / candidate).resolve()
        if not path.is_relative_to(self.root):
            raise ValueError("Unsafe storage key.")
        return path

    def save(self, key: str, content: bytes) -> str:
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        return key

    def read(self, key: str) -> bytes:
        return self._path(key).read_bytes()

    def delete(self, key: str) -> None:
        self._path(key).unlink(missing_ok=True)

    def exists(self, key: str) -> bool:
        return self._path(key).is_file()

    def healthy(self) -> bool:
        probe = self.root / f".readyz-{uuid4().hex}"
        try:
            self.root.mkdir(parents=True, exist_ok=True)
            probe.write_bytes(b"ok")
            return probe.read_bytes() == b"ok"
        except OSError:
            return False
        finally:
            probe.unlink(missing_ok=True)

    def signed_url(self, key: str, expires_at: datetime, mode: str) -> str:
        if mode not in {"download", "preview"}:
            raise ValueError("Unsupported signed URL mode.")
        self._path(key)
        expires = str(int(expires_at.timestamp()))
        signature = signature_for(key, expires, mode, self.secret_key)
        return (
            f"{SIGNED_PATH_PREFIX}{quote(key, safe='')}"
            f"?expires={expires}&signature={quote(signature)}&mode={mode}"
        )

    def authorize_signed_key(
        self, key: str, expires: str, signature: str, mode: str
    ) -> bool:
        if mode not in {"download", "preview"} or not expires.isdigit():
            return False
        try:
            expiry = int(expires)
            self._path(key)
        except ValueError, OverflowError:
            return False
        now = int(time.time())
        if expiry <= now or expiry > now + MAX_SIGNED_LIFETIME:
            return False
        expected = signature_for(key, expires, mode, self.secret_key)
        return hmac.compare_digest(expected, signature)


def expiry_from_now(seconds: int) -> datetime:
    return datetime.now(timezone.utc) + timedelta(seconds=seconds)
