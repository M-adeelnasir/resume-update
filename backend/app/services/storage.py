"""Filesystem storage namespaced by user_id and application_id.
Abstraction layer so Phase 6 can swap for S3 without touching callers."""
from __future__ import annotations

from pathlib import Path

from app.core.config import settings


def root() -> Path:
    p = Path(settings.STORAGE_ROOT)
    p.mkdir(parents=True, exist_ok=True)
    return p


def user_dir(user_id: int) -> Path:
    p = root() / "users" / str(user_id)
    p.mkdir(parents=True, exist_ok=True)
    return p


def application_dir(user_id: int, application_id: int, slug: str) -> Path:
    name = f"app-{application_id:06d}-{slug}"
    p = user_dir(user_id) / "applications" / name
    p.mkdir(parents=True, exist_ok=True)
    return p


def relative_to_root(path: Path) -> str:
    """Return a URL-friendly path under /storage for the StaticFiles mount."""
    return str(path.relative_to(root())).replace("\\", "/")


def write_text(path: Path, content: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    return path
