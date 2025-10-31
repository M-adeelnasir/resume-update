from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db
from app.models.approved_resume import REGIONS, ApprovedResume
from app.models.user import User

router = APIRouter()


class ApprovedResumeOut(BaseModel):
    id: int
    region: str
    content_md: str
    version: int


class ApprovedResumeIn(BaseModel):
    content_md: str


@router.get("", response_model=list[ApprovedResumeOut])
async def list_approved(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[ApprovedResumeOut]:
    rows = (
        await db.scalars(select(ApprovedResume).where(ApprovedResume.user_id == user.id))
    ).all()
    return [
        ApprovedResumeOut(id=r.id, region=r.region, content_md=r.content_md, version=r.version)
        for r in rows
    ]


@router.get("/{region}", response_model=ApprovedResumeOut)
async def get_approved(
    region: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApprovedResumeOut:
    if region not in REGIONS:
        raise HTTPException(400, f"unknown region: {region}")
    row = await db.scalar(
        select(ApprovedResume).where(
            ApprovedResume.user_id == user.id, ApprovedResume.region == region
        )
    )
    if row is None:
        raise HTTPException(404, "no approved resume for this region yet")
    return ApprovedResumeOut(
        id=row.id, region=row.region, content_md=row.content_md, version=row.version
    )


@router.put("/{region}", response_model=ApprovedResumeOut)
async def upsert_approved(
    region: str,
    body: ApprovedResumeIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApprovedResumeOut:
    """Approve / promote / update the baseline resume for this region."""
    if region not in REGIONS:
        raise HTTPException(400, f"unknown region: {region}")
    row = await db.scalar(
        select(ApprovedResume).where(
            ApprovedResume.user_id == user.id, ApprovedResume.region == region
        )
    )
    if row is None:
        row = ApprovedResume(
            user_id=user.id, region=region, content_md=body.content_md, version=1
        )
        db.add(row)
    else:
        row.content_md = body.content_md
        row.version += 1
    await db.commit()
    await db.refresh(row)
    return ApprovedResumeOut(
        id=row.id, region=row.region, content_md=row.content_md, version=row.version
    )
