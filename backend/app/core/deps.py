from typing import AsyncGenerator

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.base import async_session_factory
from app.models.user import User


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_factory() as session:
        yield session


async def get_current_user(db: AsyncSession = Depends(get_db)) -> User:
    """Phase 1 stub: returns the seeded dev user.
    Phase 6 will swap this for real JWT-based auth."""
    user = await db.get(User, settings.DEV_USER_ID)
    if user is None:
        raise RuntimeError(
            f"Dev user with id={settings.DEV_USER_ID} not found. Run `python -m app.db.seed`."
        )
    return user
