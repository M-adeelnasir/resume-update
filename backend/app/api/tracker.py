from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db
from app.models.application import Application
from app.models.connects_entry import ConnectsEntry
from app.models.earning import Earning
from app.models.user import User

router = APIRouter()


# ---------- Connects ----------

class ConnectsIn(BaseModel):
    action: str  # purchase | spend | refund | free
    amount: int
    cost_usd: float | None = None
    application_id: int | None = None
    note: str | None = None


class ConnectsOut(ConnectsIn):
    id: int
    occurred_at: datetime


class ConnectsSummary(BaseModel):
    balance: int
    spent_total: int
    purchased_total: int
    spent_30d: int
    cost_30d_usd: float


_CONNECTS_ACTIONS = {"purchase", "spend", "refund", "free"}


@router.get("/connects", response_model=list[ConnectsOut])
async def list_connects(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[ConnectsOut]:
    rows = (
        await db.scalars(
            select(ConnectsEntry)
            .where(ConnectsEntry.user_id == user.id)
            .order_by(ConnectsEntry.occurred_at.desc())
        )
    ).all()
    return [
        ConnectsOut(
            id=r.id,
            action=r.action,
            amount=r.amount,
            cost_usd=float(r.cost_usd) if r.cost_usd is not None else None,
            application_id=r.application_id,
            note=r.note,
            occurred_at=r.occurred_at,
        )
        for r in rows
    ]


@router.post("/connects", response_model=ConnectsOut)
async def add_connects(
    body: ConnectsIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConnectsOut:
    if body.action not in _CONNECTS_ACTIONS:
        raise HTTPException(400, f"unknown action: {body.action}")
    row = ConnectsEntry(user_id=user.id, **body.model_dump())
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return ConnectsOut(
        id=row.id,
        action=row.action,
        amount=row.amount,
        cost_usd=float(row.cost_usd) if row.cost_usd is not None else None,
        application_id=row.application_id,
        note=row.note,
        occurred_at=row.occurred_at,
    )


@router.get("/connects/summary", response_model=ConnectsSummary)
async def connects_summary(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> ConnectsSummary:
    rows = (
        await db.scalars(
            select(ConnectsEntry).where(ConnectsEntry.user_id == user.id)
        )
    ).all()
    purchased = sum(r.amount for r in rows if r.action in ("purchase", "refund", "free"))
    spent = sum(r.amount for r in rows if r.action == "spend")
    balance = purchased - spent

    cutoff = datetime.now(timezone.utc) - timedelta(days=30)
    spent_30d = sum(r.amount for r in rows if r.action == "spend" and r.occurred_at >= cutoff)
    cost_30d = sum(
        float(r.cost_usd or 0)
        for r in rows
        if r.action == "purchase" and r.occurred_at >= cutoff
    )

    return ConnectsSummary(
        balance=balance,
        spent_total=spent,
        purchased_total=purchased,
        spent_30d=spent_30d,
        cost_30d_usd=cost_30d,
    )


# ---------- Earnings ----------

class EarningIn(BaseModel):
    source: str
    client: str | None = None
    amount: float
    currency: str = "USD"
    application_id: int | None = None
    note: str | None = None


class EarningOut(EarningIn):
    id: int
    received_at: datetime


class EarningSummary(BaseModel):
    total_by_currency: dict[str, float]
    total_30d_by_currency: dict[str, float]
    by_source: dict[str, dict[str, float]]


@router.get("/earnings", response_model=list[EarningOut])
async def list_earnings(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[EarningOut]:
    rows = (
        await db.scalars(
            select(Earning)
            .where(Earning.user_id == user.id)
            .order_by(Earning.received_at.desc())
        )
    ).all()
    return [
        EarningOut(
            id=r.id,
            source=r.source,
            client=r.client,
            amount=float(r.amount),
            currency=r.currency,
            application_id=r.application_id,
            note=r.note,
            received_at=r.received_at,
        )
        for r in rows
    ]


@router.post("/earnings", response_model=EarningOut)
async def add_earning(
    body: EarningIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> EarningOut:
    row = Earning(user_id=user.id, **body.model_dump())
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return EarningOut(
        id=row.id,
        source=row.source,
        client=row.client,
        amount=float(row.amount),
        currency=row.currency,
        application_id=row.application_id,
        note=row.note,
        received_at=row.received_at,
    )


@router.get("/earnings/summary", response_model=EarningSummary)
async def earnings_summary(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> EarningSummary:
    rows = (
        await db.scalars(select(Earning).where(Earning.user_id == user.id))
    ).all()
    total: dict[str, float] = {}
    total_30: dict[str, float] = {}
    by_source: dict[str, dict[str, float]] = {}
    cutoff = datetime.now(timezone.utc) - timedelta(days=30)
    for r in rows:
        amt = float(r.amount)
        total[r.currency] = total.get(r.currency, 0.0) + amt
        if r.received_at >= cutoff:
            total_30[r.currency] = total_30.get(r.currency, 0.0) + amt
        by_source.setdefault(r.source, {})
        by_source[r.source][r.currency] = by_source[r.source].get(r.currency, 0.0) + amt
    return EarningSummary(
        total_by_currency=total, total_30d_by_currency=total_30, by_source=by_source
    )


# ---------- Pipeline summary ----------

class PipelineSummary(BaseModel):
    applications_total: int
    applications_7d: int
    applications_30d: int
    by_status: dict[str, int]
    by_region: dict[str, int]
    by_source: dict[str, int]


@router.get("/pipeline", response_model=PipelineSummary)
async def pipeline_summary(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> PipelineSummary:
    rows = (
        await db.scalars(select(Application).where(Application.user_id == user.id))
    ).all()
    now = datetime.now(timezone.utc)
    cutoff7 = now - timedelta(days=7)
    cutoff30 = now - timedelta(days=30)

    by_status: dict[str, int] = {}
    by_region: dict[str, int] = {}
    by_source: dict[str, int] = {}
    n7 = 0
    n30 = 0
    for r in rows:
        by_status[r.status] = by_status.get(r.status, 0) + 1
        by_region[r.region] = by_region.get(r.region, 0) + 1
        by_source[r.source_type] = by_source.get(r.source_type, 0) + 1
        if r.created_at >= cutoff7:
            n7 += 1
        if r.created_at >= cutoff30:
            n30 += 1
    return PipelineSummary(
        applications_total=len(rows),
        applications_7d=n7,
        applications_30d=n30,
        by_status=by_status,
        by_region=by_region,
        by_source=by_source,
    )
