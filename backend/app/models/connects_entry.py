from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class ConnectsEntry(Base):
    """Upwork connects ledger: a row per purchase or spend event."""

    __tablename__ = "connects_entries"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )

    action: Mapped[str] = mapped_column(String(32))  # "purchase" | "spend" | "refund" | "free"
    amount: Mapped[int] = mapped_column(Integer)  # connects (positive number)
    cost_usd: Mapped[float | None] = mapped_column(Numeric(10, 2), nullable=True)  # only for purchases
    application_id: Mapped[int | None] = mapped_column(
        ForeignKey("applications.id", ondelete="SET NULL"), nullable=True
    )
    note: Mapped[str | None] = mapped_column(Text, nullable=True)

    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
