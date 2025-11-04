"""Seed the dev user. Idempotent — safe to run on every startup."""
import asyncio

from sqlalchemy import select

from app.core.config import settings
from app.db.base import async_session_factory
from app.models.user import User


async def seed() -> None:
    async with async_session_factory() as db:
        existing = await db.scalar(select(User).where(User.id == settings.DEV_USER_ID))
        if existing is None:
            user = User(
                id=settings.DEV_USER_ID,
                email="dev@local",
                name="Dev User",
            )
            db.add(user)
            await db.commit()
            print(f"Seeded dev user id={settings.DEV_USER_ID}")
        else:
            print(f"Dev user id={settings.DEV_USER_ID} already exists")


if __name__ == "__main__":
    asyncio.run(seed())
