from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api import (
    applications,
    approved_resumes,
    profile,
    tracker,
)
from app.core.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    Path(settings.STORAGE_ROOT).mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(title="Job & Freelance OS", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(profile.router, prefix="/api/users/me/profile", tags=["profile"])
app.include_router(
    approved_resumes.router,
    prefix="/api/users/me/approved-resumes",
    tags=["approved-resumes"],
)
app.include_router(
    applications.router, prefix="/api/users/me/applications", tags=["applications"]
)
app.include_router(tracker.router, prefix="/api/users/me/tracker", tags=["tracker"])

# Serve generated artifacts directly for download.
storage_path = Path(settings.STORAGE_ROOT)
storage_path.mkdir(parents=True, exist_ok=True)
app.mount("/storage", StaticFiles(directory=str(storage_path)), name="storage")


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
