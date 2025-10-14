from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class PastProposal(Base):
    """An Upwork/freelance proposal you've sent in the past.
    Used as voice/style examples for new proposal generation."""

    __tablename__ = "past_proposals"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )

    title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    original_jd: Mapped[str | None] = mapped_column(Text, nullable=True)
    proposal_text: Mapped[str] = mapped_column(Text)
    outcome: Mapped[str | None] = mapped_column(String(64), nullable=True)  # won/lost/no-response

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
