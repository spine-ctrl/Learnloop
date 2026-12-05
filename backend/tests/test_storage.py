from __future__ import annotations

from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlparse

import pytest

from app.storage import LocalDiskStorage

SECRET = "test-secret-key"


def storage_for(tmp_path) -> LocalDiskStorage:
    return LocalDiskStorage(tmp_path, SECRET)


def test_local_disk_storage_round_trip(tmp_path) -> None:
    storage = storage_for(tmp_path)

    key = storage.save("notes/unit-one.txt", b"study notes")
    content = storage.read(key)

    assert content == b"study notes"
    assert storage.exists(key)
    storage.delete(key)
    assert not storage.exists(key)


def test_local_disk_storage_healthy_without_leftover_probe(tmp_path) -> None:
    storage = storage_for(tmp_path)

    assert storage.healthy() is True
    assert list(tmp_path.iterdir()) == []


@pytest.mark.parametrize("key", ["../secret", "/etc/passwd", "   "])
def test_local_disk_storage_rejects_unsafe_keys(tmp_path, key: str) -> None:
    storage = storage_for(tmp_path)

    with pytest.raises(ValueError, match="Unsafe storage key"):
        storage.read(key)


def signed_parts(storage: LocalDiskStorage, key: str, expiry, mode: str):
    url = storage.signed_url(key, expiry, mode)
    query = parse_qs(urlparse(url).query)
    return url, query["expires"][0], query["signature"][0], query["mode"][0]


def test_signed_url_authorizes_expected_request(tmp_path) -> None:
    storage = storage_for(tmp_path)
    key = storage.save("notes.pdf", b"%PDF-1.7 notes")
    expiry = datetime.now(timezone.utc) + timedelta(minutes=5)

    url, expires, signature, mode = signed_parts(storage, key, expiry, "download")

    assert url.startswith("/api/v1/files/")
    assert storage.authorize_signed_key(key, expires, signature, mode)


def test_signed_url_rejects_tampering_and_expiry(tmp_path) -> None:
    storage = storage_for(tmp_path)
    key = storage.save("notes.pdf", b"%PDF-1.7 notes")
    _, expires, signature, mode = signed_parts(
        storage, key, datetime.now(timezone.utc) + timedelta(minutes=5), "download"
    )
    old = signed_parts(
        storage, key, datetime.now(timezone.utc) - timedelta(minutes=1), "download"
    )

    assert not storage.authorize_signed_key(key, expires, signature + "x", mode)
    assert not storage.authorize_signed_key(key, expires, signature, "preview")
    assert not storage.authorize_signed_key(key, old[1], old[2], old[3])
    assert not storage.authorize_signed_key(key, "abc", signature, mode)


def test_signed_url_rejects_unsupported_mode(tmp_path) -> None:
    storage = storage_for(tmp_path)
    key = storage.save("notes.pdf", b"%PDF-1.7 notes")

    with pytest.raises(ValueError, match="Unsupported signed URL mode"):
        storage.signed_url(
            key, datetime.now(timezone.utc) + timedelta(minutes=5), "admin"
        )
