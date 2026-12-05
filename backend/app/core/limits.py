from __future__ import annotations

MAX_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_TAGS = 8

FILE_MIMES = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "jpg": "image/jpeg",
    "png": "image/png",
    "txt": "text/plain",
}

VIDEO_HOSTS = frozenset(
    {
        "youtube.com",
        "www.youtube.com",
        "youtu.be",
        "vimeo.com",
        "www.vimeo.com",
    }
)

FILE_EXTENSION_ALIASES = {"jpeg": "jpg"}

PREVIEW_TYPES = frozenset({"pdf", "jpg", "png"})
