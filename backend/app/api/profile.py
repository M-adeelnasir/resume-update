from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db
from app.models.past_proposal import PastProposal
from app.models.profile import Profile
from app.models.project import Project
from app.models.user import User
from app.services.ai import resume_tailor

router = APIRouter()


# ---------- Schemas ----------

class ProfileOut(BaseModel):
    master_resume_md: str | None
    bios: dict[str, Any]
    achievements: list[Any]
    personal: dict[str, Any]


class OnboardingStatus(BaseModel):
    has_master_resume: bool
    has_personal_info: bool
    projects_count: int
    past_proposals_count: int
    certificates_count: int
    is_ready: bool
    next_step: str  # 'master_resume' | 'personal' | 'projects' | 'past_proposals' | 'certificates' | 'done'


class MasterResumeIn(BaseModel):
    raw_text: str
    parse_with_ai: bool = True


class MasterResumeUpdate(BaseModel):
    master_resume_md: str


class BiosUpdate(BaseModel):
    bios: dict[str, str]


class AchievementsUpdate(BaseModel):
    achievements: list[dict[str, Any]]


class PersonalUpdate(BaseModel):
    personal: dict[str, Any]


class ProjectIn(BaseModel):
    title: str
    role: str | None = None
    stack: list[str] = []
    problem: str | None = None
    actions: str | None = None
    outcome: str | None = None
    metrics: str | None = None
    url: str | None = None
    tags: list[str] = []


class ProjectOut(ProjectIn):
    id: int


class PastProposalIn(BaseModel):
    title: str | None = None
    original_jd: str | None = None
    proposal_text: str
    outcome: str | None = None


class PastProposalOut(PastProposalIn):
    id: int


# ---------- Helpers ----------

async def _get_or_create_profile(db: AsyncSession, user_id: int) -> Profile:
    profile = await db.scalar(select(Profile).where(Profile.user_id == user_id))
    if profile is None:
        profile = Profile(user_id=user_id, bios={}, achievements=[], personal={})
        db.add(profile)
        await db.commit()
        await db.refresh(profile)
    return profile


# ---------- Endpoints ----------

@router.get("/onboarding-status", response_model=OnboardingStatus)
async def onboarding_status(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> OnboardingStatus:
    profile = await db.scalar(select(Profile).where(Profile.user_id == user.id))
    projects_count = (
        await db.scalar(
            select(func.count()).select_from(Project).where(Project.user_id == user.id)
        )
    ) or 0
    proposals_count = (
        await db.scalar(
            select(func.count())
            .select_from(PastProposal)
            .where(PastProposal.user_id == user.id)
        )
    ) or 0

    has_master_resume = bool(profile and (profile.master_resume_md or "").strip())
    personal = (profile.personal if profile else {}) or {}
    has_personal_info = bool(personal.get("nationality") or personal.get("languages"))
    certificates = personal.get("certifications") or []
    certificates_count = len(certificates) if isinstance(certificates, list) else 0

    is_ready = has_master_resume and projects_count >= 1

    if not has_master_resume:
        next_step = "master_resume"
    elif not has_personal_info:
        next_step = "personal"
    elif projects_count < 1:
        next_step = "projects"
    elif proposals_count < 1:
        next_step = "past_proposals"
    elif certificates_count < 1:
        next_step = "certificates"
    else:
        next_step = "done"

    return OnboardingStatus(
        has_master_resume=has_master_resume,
        has_personal_info=has_personal_info,
        projects_count=projects_count,
        past_proposals_count=proposals_count,
        certificates_count=certificates_count,
        is_ready=is_ready,
        next_step=next_step,
    )


@router.get("", response_model=ProfileOut)
async def get_profile(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> ProfileOut:
    profile = await _get_or_create_profile(db, user.id)
    return ProfileOut(
        master_resume_md=profile.master_resume_md,
        bios=profile.bios or {},
        achievements=profile.achievements or [],
        personal=profile.personal or {},
    )


@router.post("/master-resume/import")
async def import_master_resume(
    body: MasterResumeIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    profile = await _get_or_create_profile(db, user.id)
    if body.parse_with_ai:
        profile.master_resume_md = await resume_tailor.import_master(body.raw_text)
    else:
        profile.master_resume_md = body.raw_text
    await db.commit()
    await db.refresh(profile)
    return ProfileOut(
        master_resume_md=profile.master_resume_md,
        bios=profile.bios or {},
        achievements=profile.achievements or [],
        personal=profile.personal or {},
    )


@router.put("/master-resume")
async def update_master_resume(
    body: MasterResumeUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    profile = await _get_or_create_profile(db, user.id)
    profile.master_resume_md = body.master_resume_md
    await db.commit()
    await db.refresh(profile)
    return ProfileOut(
        master_resume_md=profile.master_resume_md,
        bios=profile.bios or {},
        achievements=profile.achievements or [],
        personal=profile.personal or {},
    )


@router.put("/bios", response_model=ProfileOut)
async def update_bios(
    body: BiosUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    profile = await _get_or_create_profile(db, user.id)
    profile.bios = body.bios
    await db.commit()
    await db.refresh(profile)
    return ProfileOut(
        master_resume_md=profile.master_resume_md,
        bios=profile.bios or {},
        achievements=profile.achievements or [],
        personal=profile.personal or {},
    )


@router.put("/achievements", response_model=ProfileOut)
async def update_achievements(
    body: AchievementsUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    profile = await _get_or_create_profile(db, user.id)
    profile.achievements = body.achievements
    await db.commit()
    await db.refresh(profile)
    return ProfileOut(
        master_resume_md=profile.master_resume_md,
        bios=profile.bios or {},
        achievements=profile.achievements or [],
        personal=profile.personal or {},
    )


@router.put("/personal", response_model=ProfileOut)
async def update_personal(
    body: PersonalUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    profile = await _get_or_create_profile(db, user.id)
    profile.personal = body.personal
    await db.commit()
    await db.refresh(profile)
    return ProfileOut(
        master_resume_md=profile.master_resume_md,
        bios=profile.bios or {},
        achievements=profile.achievements or [],
        personal=profile.personal or {},
    )


# ---------- Projects ----------

@router.get("/projects", response_model=list[ProjectOut])
async def list_projects(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[ProjectOut]:
    rows = (
        await db.scalars(
            select(Project).where(Project.user_id == user.id).order_by(Project.id.desc())
        )
    ).all()
    return [ProjectOut(id=p.id, **{k: getattr(p, k) for k in ProjectIn.model_fields}) for p in rows]


@router.post("/projects", response_model=ProjectOut)
async def create_project(
    body: ProjectIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProjectOut:
    p = Project(user_id=user.id, **body.model_dump())
    db.add(p)
    await db.commit()
    await db.refresh(p)
    return ProjectOut(id=p.id, **body.model_dump())


@router.put("/projects/{project_id}", response_model=ProjectOut)
async def update_project(
    project_id: int,
    body: ProjectIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProjectOut:
    p = await db.scalar(
        select(Project).where(Project.id == project_id, Project.user_id == user.id)
    )
    if p is None:
        raise HTTPException(404, "project not found")
    for k, v in body.model_dump().items():
        setattr(p, k, v)
    await db.commit()
    await db.refresh(p)
    return ProjectOut(id=p.id, **body.model_dump())


@router.delete("/projects/{project_id}")
async def delete_project(
    project_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, bool]:
    p = await db.scalar(
        select(Project).where(Project.id == project_id, Project.user_id == user.id)
    )
    if p is None:
        raise HTTPException(404, "project not found")
    await db.delete(p)
    await db.commit()
    return {"deleted": True}


# ---------- Past proposals ----------

@router.get("/past-proposals", response_model=list[PastProposalOut])
async def list_past_proposals(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[PastProposalOut]:
    rows = (
        await db.scalars(
            select(PastProposal)
            .where(PastProposal.user_id == user.id)
            .order_by(PastProposal.id.desc())
        )
    ).all()
    return [
        PastProposalOut(
            id=p.id,
            title=p.title,
            original_jd=p.original_jd,
            proposal_text=p.proposal_text,
            outcome=p.outcome,
        )
        for p in rows
    ]


@router.post("/past-proposals", response_model=PastProposalOut)
async def create_past_proposal(
    body: PastProposalIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PastProposalOut:
    p = PastProposal(user_id=user.id, **body.model_dump())
    db.add(p)
    await db.commit()
    await db.refresh(p)
    return PastProposalOut(id=p.id, **body.model_dump())


@router.delete("/past-proposals/{proposal_id}")
async def delete_past_proposal(
    proposal_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, bool]:
    p = await db.scalar(
        select(PastProposal).where(
            PastProposal.id == proposal_id, PastProposal.user_id == user.id
        )
    )
    if p is None:
        raise HTTPException(404, "proposal not found")
    await db.delete(p)
    await db.commit()
    return {"deleted": True}
