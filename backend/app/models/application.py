from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


SOURCE_TYPES = (
    "upwork",
    "remote-full-time",
    "remote-part-time",
    "direct-employer",
    "linkedin",
    "other",
)

STATUSES = (
    "draft",
    "applied",
    "replied",
    "interview_scheduled",
    "offer",
    "rejected",
    "ghosted",
)

ARTIFACT_NAMES = (
    "analysis",
    "resume",
    "cover_letter",
    "upwork_proposal",
    "linkedin_note",
    "interview_prep",
)


class Application(Base):
    """One application attempt. Holds JD, choices, status, and pointers to artifacts on disk."""

    __tablename__ = "applications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )

    company: Mapped[str | None] = mapped_column(String(255), nullable=True)
    role: Mapped[str | None] = mapped_column(String(255), nullable=True)
    slug: Mapped[str] = mapped_column(String(255))

    jd_text: Mapped[str] = mapped_column(Text)
    jd_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)

    region: Mapped[str] = mapped_column(String(32), default="generic", nullable=False)
    source_type: Mapped[str] = mapped_column(String(32), default="other", nullable=False)

    # Artifacts the user asked for, e.g. ["resume", "cover_letter"]
    artifacts_requested: Mapped[list[Any]] = mapped_column(JSONB, default=list, nullable=False)

    # Per-artifact runtime state: { "resume": {"status": "done", "path": "..."} , ... }
    artifacts_state: Mapped[dict[str, Any]] = mapped_column(
        JSONB, default=dict, nullable=False
    )

    status: Mapped[str] = mapped_column(String(32), default="draft", nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    storage_dir: Mapped[str | None] = mapped_column(String(500), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
