from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db
from app.models.application import ARTIFACT_NAMES, SOURCE_TYPES, Application
from app.models.approved_resume import REGIONS, ApprovedResume
from app.models.past_proposal import PastProposal
from app.models.profile import Profile
from app.models.project import Project
from app.models.user import User
from app.services import storage
from app.services.ai import cover_letter, jd_analyzer, resume_tailor, upwork_proposal
from app.services.rendering import docx_renderer, pdf_renderer

router = APIRouter()


# ---------- Defaults helper ----------

DEFAULT_ARTIFACTS_BY_SOURCE: dict[str, list[str]] = {
    "upwork": ["upwork_proposal", "resume"],
    "remote-full-time": ["resume", "cover_letter"],
    "remote-part-time": ["resume", "cover_letter"],
    "direct-employer": ["resume", "cover_letter", "linkedin_note"],
    "linkedin": ["linkedin_note", "resume"],
    "other": ["analysis"],
}


# ---------- Schemas ----------

class ApplicationCreate(BaseModel):
    jd_text: str
    jd_url: str | None = None
    company: str | None = None
    role: str | None = None
    region: str = "generic"
    source_type: str = "other"
    artifacts: list[str] | None = None  # None → defaults by source_type
    notes: str | None = None


class ApplicationOut(BaseModel):
    id: int
    company: str | None
    role: str | None
    slug: str
    region: str
    source_type: str
    status: str
    artifacts_requested: list[str]
    artifacts_state: dict[str, Any]
    storage_dir: str | None
    jd_url: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime


class ApplicationDetail(ApplicationOut):
    jd_text: str


class GenerateRequest(BaseModel):
    artifacts: list[str] | None = None  # subset to run; None = all requested


class RenderResponse(BaseModel):
    rendered: dict[str, dict[str, str]]  # { "resume": {"docx": "/storage/...", "pdf": "/storage/..."} }


# ---------- Helpers ----------

def _slugify(company: str | None, role: str | None) -> str:
    base = " ".join(filter(None, [company, role])) or "application"
    s = re.sub(r"[^a-zA-Z0-9]+", "-", base).strip("-").lower()
    return s[:60] or "application"


def _to_out(app: Application) -> ApplicationOut:
    return ApplicationOut(
        id=app.id,
        company=app.company,
        role=app.role,
        slug=app.slug,
        region=app.region,
        source_type=app.source_type,
        status=app.status,
        artifacts_requested=list(app.artifacts_requested or []),
        artifacts_state=dict(app.artifacts_state or {}),
        storage_dir=app.storage_dir,
        jd_url=app.jd_url,
        notes=app.notes,
        created_at=app.created_at,
        updated_at=app.updated_at,
    )


def _to_detail(app: Application) -> ApplicationDetail:
    out = _to_out(app)
    return ApplicationDetail(**out.model_dump(), jd_text=app.jd_text)


async def _load_profile_bits(db: AsyncSession, user_id: int) -> dict[str, Any]:
    profile = await db.scalar(select(Profile).where(Profile.user_id == user_id))
    projects = (
        await db.scalars(select(Project).where(Project.user_id == user_id))
    ).all()
    past_props = (
        await db.scalars(
            select(PastProposal)
            .where(PastProposal.user_id == user_id)
            .order_by(PastProposal.id.desc())
        )
    ).all()
    return {
        "master_resume": (profile.master_resume_md if profile else "") or "",
        "achievements": (profile.achievements if profile else []) or [],
        "personal": (profile.personal if profile else {}) or {},
        "projects": [
            {
                "id": p.id,
                "title": p.title,
                "role": p.role,
                "stack": list(p.stack or []),
                "problem": p.problem,
                "actions": p.actions,
                "outcome": p.outcome,
                "metrics": p.metrics,
                "tags": list(p.tags or []),
            }
            for p in projects
        ],
        "past_proposals": [
            {
                "title": pp.title,
                "outcome": pp.outcome,
                "proposal_text": pp.proposal_text,
            }
            for pp in past_props
        ],
    }


def _mark(app: Application, artifact: str, **fields: Any) -> None:
    state = dict(app.artifacts_state or {})
    state[artifact] = {**state.get(artifact, {}), **fields}
    app.artifacts_state = state


# ---------- Endpoints ----------

@router.get("", response_model=list[ApplicationOut])
async def list_apps(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[ApplicationOut]:
    rows = (
        await db.scalars(
            select(Application)
            .where(Application.user_id == user.id)
            .order_by(Application.id.desc())
        )
    ).all()
    return [_to_out(r) for r in rows]


@router.post("", response_model=ApplicationOut)
async def create_app(
    body: ApplicationCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApplicationOut:
    if body.region not in REGIONS:
        raise HTTPException(400, f"unknown region: {body.region}")
    if body.source_type not in SOURCE_TYPES:
        raise HTTPException(400, f"unknown source_type: {body.source_type}")

    artifacts = body.artifacts
    if artifacts is None:
        artifacts = DEFAULT_ARTIFACTS_BY_SOURCE.get(body.source_type, ["analysis"])
    for a in artifacts:
        if a not in ARTIFACT_NAMES:
            raise HTTPException(400, f"unknown artifact: {a}")

    slug = _slugify(body.company, body.role)
    app = Application(
        user_id=user.id,
        company=body.company,
        role=body.role,
        slug=slug,
        jd_text=body.jd_text,
        jd_url=body.jd_url,
        region=body.region,
        source_type=body.source_type,
        artifacts_requested=artifacts,
        artifacts_state={a: {"status": "pending"} for a in artifacts},
        status="draft",
        notes=body.notes,
    )
    db.add(app)
    await db.commit()
    await db.refresh(app)

    dir_path = storage.application_dir(user.id, app.id, app.slug)
    app.storage_dir = storage.relative_to_root(dir_path)
    storage.write_text(dir_path / "jd.md", body.jd_text)
    await db.commit()
    await db.refresh(app)
    return _to_out(app)


@router.get("/{app_id}", response_model=ApplicationDetail)
async def get_app(
    app_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApplicationDetail:
    app = await db.scalar(
        select(Application).where(Application.id == app_id, Application.user_id == user.id)
    )
    if app is None:
        raise HTTPException(404)
    return _to_detail(app)


@router.delete("/{app_id}")
async def delete_app(
    app_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, bool]:
    app = await db.scalar(
        select(Application).where(Application.id == app_id, Application.user_id == user.id)
    )
    if app is None:
        raise HTTPException(404)
    await db.delete(app)
    await db.commit()
    return {"deleted": True}


# ---------- Generation ----------

async def _generate_one(
    *,
    app: Application,
    artifact: str,
    db: AsyncSession,
    profile_bits: dict[str, Any],
    jd_analysis: dict[str, Any],
) -> None:
    user_id = app.user_id
    dir_path = storage.root() / app.storage_dir if app.storage_dir else storage.application_dir(
        user_id, app.id, app.slug
    )

    _mark(app, artifact, status="generating")
    await db.commit()

    try:
        if artifact == "analysis":
            import json as _json
            content = (
                "# JD Analysis\n\n```json\n"
                + _json.dumps(jd_analysis, indent=2)
                + "\n```\n"
            )
            path = storage.write_text(dir_path / "analysis.md", content)
            _mark(app, artifact, status="done", md_path=storage.relative_to_root(path))

        elif artifact == "resume":
            baseline = await db.scalar(
                select(ApprovedResume).where(
                    ApprovedResume.user_id == user_id, ApprovedResume.region == app.region
                )
            )
            if baseline is None:
                md = await resume_tailor.first_pass(
                    region=app.region,
                    master_resume=profile_bits["master_resume"],
                    projects=profile_bits["projects"],
                    achievements=profile_bits["achievements"],
                    personal=profile_bits["personal"],
                    jd_text=app.jd_text,
                    jd_analysis=jd_analysis,
                )
                mode = "first_pass"
            else:
                md = await resume_tailor.update(
                    region=app.region,
                    approved_baseline=baseline.content_md,
                    master_resume=profile_bits["master_resume"],
                    projects=profile_bits["projects"],
                    achievements=profile_bits["achievements"],
                    jd_text=app.jd_text,
                    jd_analysis=jd_analysis,
                )
                mode = "update"
            path = storage.write_text(dir_path / "resume.md", md)
            _mark(
                app,
                artifact,
                status="done",
                mode=mode,
                md_path=storage.relative_to_root(path),
            )

        elif artifact == "cover_letter":
            md = await cover_letter.generate(
                master_resume=profile_bits["master_resume"],
                projects=profile_bits["projects"],
                jd_text=app.jd_text,
                jd_analysis=jd_analysis,
            )
            path = storage.write_text(dir_path / "cover-letter.md", md)
            _mark(app, artifact, status="done", md_path=storage.relative_to_root(path))

        elif artifact == "upwork_proposal":
            md = await upwork_proposal.generate(
                master_resume=profile_bits["master_resume"],
                projects=profile_bits["projects"],
                past_proposals=profile_bits["past_proposals"],
                jd_text=app.jd_text,
                jd_analysis=jd_analysis,
            )
            path = storage.write_text(dir_path / "upwork-proposal.md", md)
            _mark(app, artifact, status="done", md_path=storage.relative_to_root(path))

        elif artifact in ("linkedin_note", "interview_prep"):
            # Phase 3 — stub for now so the API surface is stable.
            _mark(app, artifact, status="skipped", reason="phase-3-feature")

        else:
            _mark(app, artifact, status="error", reason=f"unknown artifact: {artifact}")
    except Exception as e:  # noqa: BLE001
        _mark(app, artifact, status="error", reason=str(e))

    app.updated_at = datetime.now(timezone.utc)
    await db.commit()


@router.post("/{app_id}/generate", response_model=ApplicationDetail)
async def generate(
    app_id: int,
    body: GenerateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApplicationDetail:
    app = await db.scalar(
        select(Application).where(Application.id == app_id, Application.user_id == user.id)
    )
    if app is None:
        raise HTTPException(404)

    artifacts = body.artifacts or list(app.artifacts_requested or [])
    for a in artifacts:
        if a not in ARTIFACT_NAMES:
            raise HTTPException(400, f"unknown artifact: {a}")

    # Run JD analyzer once up front (cached on disk for re-runs).
    dir_path = storage.application_dir(user.id, app.id, app.slug)
    app.storage_dir = storage.relative_to_root(dir_path)
    jd_analysis = await jd_analyzer.analyze(app.jd_text)

    # Populate company/role from analysis if not already set.
    if not app.company and jd_analysis.get("company"):
        app.company = jd_analysis.get("company")
    if not app.role and jd_analysis.get("role"):
        app.role = jd_analysis.get("role")

    profile_bits = await _load_profile_bits(db, user.id)
    for a in artifacts:
        await _generate_one(
            app=app,
            artifact=a,
            db=db,
            profile_bits=profile_bits,
            jd_analysis=jd_analysis,
        )

    await db.refresh(app)
    return _to_detail(app)


@router.post("/{app_id}/artifacts/{artifact}/regenerate", response_model=ApplicationDetail)
async def regenerate_artifact(
    app_id: int,
    artifact: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ApplicationDetail:
    app = await db.scalar(
        select(Application).where(Application.id == app_id, Application.user_id == user.id)
    )
    if app is None:
        raise HTTPException(404)
    if artifact not in ARTIFACT_NAMES:
        raise HTTPException(400, f"unknown artifact: {artifact}")

    jd_analysis = await jd_analyzer.analyze(app.jd_text)
    profile_bits = await _load_profile_bits(db, user.id)
    await _generate_one(
        app=app,
        artifact=artifact,
        db=db,
        profile_bits=profile_bits,
        jd_analysis=jd_analysis,
    )
    await db.refresh(app)
    return _to_detail(app)


# ---------- Rendering (DOCX + PDF) ----------

_RENDER_TARGETS = {
    "resume": ("resume.md", "resume.docx", "resume.pdf"),
    "cover_letter": ("cover-letter.md", "cover-letter.docx", "cover-letter.pdf"),
}


@router.post("/{app_id}/render", response_model=RenderResponse)
async def render(
    app_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RenderResponse:
    app = await db.scalar(
        select(Application).where(Application.id == app_id, Application.user_id == user.id)
    )
    if app is None:
        raise HTTPException(404)

    dir_path = storage.application_dir(user.id, app.id, app.slug)
    rendered: dict[str, dict[str, str]] = {}

    for artifact, (md_name, docx_name, pdf_name) in _RENDER_TARGETS.items():
        md_path = dir_path / md_name
        if not md_path.exists():
            continue
        md = md_path.read_text(encoding="utf-8")
        docx_path = docx_renderer.render_to_file(md, dir_path / docx_name)
        pdf_path = pdf_renderer.render_to_file(md, dir_path / pdf_name)
        rendered[artifact] = {
            "docx": "/storage/" + storage.relative_to_root(docx_path),
            "pdf": "/storage/" + storage.relative_to_root(pdf_path),
        }
        _mark(
            app,
            artifact,
            docx_path=storage.relative_to_root(docx_path),
            pdf_path=storage.relative_to_root(pdf_path),
        )

    await db.commit()
    return RenderResponse(rendered=rendered)
