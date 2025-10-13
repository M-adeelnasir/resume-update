from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, ForeignKey, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Profile(Base):
    """One row per user. Holds master resume + bios + achievements as JSONB."""

    __tablename__ = "profiles"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True
    )

    # Master resume — structured Markdown blob; the source of truth for all tailoring.
    master_resume_md: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Bio variants: { "short": "...", "medium": "...", "long": "..." }
    bios: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict, nullable=False)

    # STAR-format achievement bank: list of { id, title, situation, task, action, result, tags }
    achievements: Mapped[list[Any]] = mapped_column(JSONB, default=list, nullable=False)

    # Personal data for regional templates (UAE photo path, nationality, visa, etc.)
    personal: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict, nullable=False)

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
