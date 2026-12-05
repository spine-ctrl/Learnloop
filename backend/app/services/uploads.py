from __future__ import annotations

import hashlib
import io
import re
import zipfile
from urllib.parse import urlparse
from uuid import UUID

from werkzeug.utils import secure_filename

from app.core.errors import ApiError
from app.core.limits import (
    FILE_EXTENSION_ALIASES,
    FILE_MIMES,
    MAX_TAGS,
    MAX_UPLOAD_BYTES,
    VIDEO_HOSTS,
)


def validation_error(errors: list[dict[str, str]]) -> ApiError:
    return ApiError(
        422,
        "VALIDATION_FAILED",
        "Validation failed",
        "Check the highlighted fields.",
        errors=errors,
    )


def parse_tags(values) -> list[str]:
    if isinstance(values, str):
        values = [values]
    tags: list[str] = []
    for value in values or []:
        for part in str(value).split(","):
            slug = re.sub(r"[^a-z0-9]+", "-", part.strip().lower()).strip("-")[:40]
            if slug and slug not in tags:
                tags.append(slug)
    return tags


def normalize_metadata(data: dict) -> dict:
    errors: list[dict[str, str]] = []
    title = str(data.get("title") or "").strip()
    description = str(data.get("description") or "").strip()
    category_raw = str(data.get("category_id") or "").strip()
    grade_raw = data.get("grade")
    language = str(data.get("language") or "en").strip() or "en"
    board = str(data.get("board") or "").strip() or None
    locality = str(data.get("locality") or "").strip() or None
    tags = parse_tags(data.get("tags") or [])

    if not 3 <= len(title) <= 140:
        errors.append({"field": "title", "message": "Use 3 to 140 characters."})
    if not 20 <= len(description) <= 5000:
        errors.append(
            {"field": "description", "message": "Use 20 to 5,000 characters."}
        )
    try:
        category_id = UUID(category_raw)
    except ValueError:
        category_id = None
        errors.append({"field": "category_id", "message": "Choose a valid category."})
    try:
        grade = int(grade_raw)
        if not 1 <= grade <= 12:
            raise ValueError
    except TypeError, ValueError:
        grade = None
        errors.append({"field": "grade", "message": "Choose a grade from 1 to 12."})
    if not 1 <= len(language) <= 40:
        errors.append({"field": "language", "message": "Use at most 40 characters."})
    for field, value in (("board", board), ("locality", locality)):
        if value and len(value) > 80:
            errors.append({"field": field, "message": "Use at most 80 characters."})
    if len(tags) > MAX_TAGS:
        errors.append({"field": "tags", "message": f"Use at most {MAX_TAGS} tags."})
    if errors:
        raise validation_error(errors)

    return {
        "title": title,
        "description": description,
        "category_id": category_id,
        "grade": grade,
        "language": language,
        "board": board,
        "locality": locality,
        "tags": tags,
    }


def sniff_matches(file_type: str, content: bytes) -> bool:
    if file_type == "pdf":
        return content.startswith(b"%PDF-")
    if file_type == "jpg":
        return content.startswith(b"\xff\xd8\xff")
    if file_type == "png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if file_type == "txt":
        try:
            content.decode("utf-8")
        except UnicodeDecodeError:
            return False
        return b"\x00" not in content
    if not zipfile.is_zipfile(io.BytesIO(content)):
        return False
    marker = "word/document.xml" if file_type == "docx" else "ppt/presentation.xml"
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        return marker in archive.namelist()


def parse_file_upload(form, files) -> dict:
    payload = normalize_metadata(
        {
            "title": form.get("title"),
            "description": form.get("description"),
            "category_id": form.get("category_id"),
            "grade": form.get("grade"),
            "language": form.get("language"),
            "board": form.get("board"),
            "locality": form.get("locality"),
            "tags": form.getlist("tags"),
        }
    )
    upload = files.get("file")
    if upload is None:
        raise validation_error([{"field": "file", "message": "Choose a file."}])
    payload.update(validate_file(upload))
    return payload


def validate_file(upload) -> dict:
    filename = secure_filename(upload.filename or "")
    extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    file_type = FILE_EXTENSION_ALIASES.get(extension, extension)
    if file_type not in FILE_MIMES:
        raise ApiError(
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "Unsupported file type",
            "Upload a PDF, DOCX, PPTX, JPG, PNG or TXT file.",
            errors=[{"field": "file", "message": "File type is not allowed."}],
        )
    declared = (upload.mimetype or "").lower()
    if declared != FILE_MIMES[file_type]:
        raise ApiError(
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "Content type does not match",
            "The declared content type does not match the file extension.",
            errors=[{"field": "file", "message": "Unexpected content type."}],
        )
    content = upload.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise ApiError(
            413,
            "PAYLOAD_TOO_LARGE",
            "File too large",
            "A resource file must be 20 MiB or smaller.",
            errors=[{"field": "file", "message": "Maximum size is 20 MiB."}],
        )
    if not sniff_matches(file_type, content):
        raise ApiError(
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "File content does not match",
            "The file contents do not match its type.",
            errors=[{"field": "file", "message": "Invalid file content."}],
        )
    return {
        "kind": "file",
        "file_type": file_type,
        "content": content,
        "original_filename": filename,
        "mime_type": declared,
        "size_bytes": len(content),
        "checksum_sha256": hashlib.sha256(content).hexdigest(),
        "external_url": None,
    }


def validate_link(url: str) -> str:
    parsed = urlparse(url)
    if (
        parsed.scheme != "https"
        or not parsed.netloc
        or (parsed.hostname or "").lower() not in VIDEO_HOSTS
    ):
        raise validation_error(
            [
                {
                    "field": "external_url",
                    "message": "Use an HTTPS link from the allowed video hosts.",
                }
            ]
        )
    return url


def parse_link_upload(payload: dict) -> dict:
    data = dict(payload or {})
    metadata = normalize_metadata(data)
    url = validate_link(str(data.get("external_url") or "").strip())
    metadata.update(
        kind="link",
        file_type="video",
        external_url=url,
        content=None,
        original_filename=None,
        mime_type=None,
        size_bytes=None,
        checksum_sha256=None,
    )
    return metadata
