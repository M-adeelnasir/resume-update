from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


REGIONS = ("generic", "uae", "europass")


class ApprovedResume(Base):
    """The approved baseline resume for a (user, region) pair.
    First-time generation for a region creates this; subsequent JDs produce a diff against it."""

    __tablename__ = "approved_resumes"
    __table_args__ = (UniqueConstraint("user_id", "region", name="uq_user_region"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    region: Mapped[str] = mapped_column(String(32))  # generic / uae / europass

    content_md: Mapped[str] = mapped_column(Text)
    version: Mapped[int] = mapped_column(default=1, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
