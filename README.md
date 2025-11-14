# Personal Job & Freelance Operating System

End-to-end system for tailoring resumes, cover letters, and Upwork proposals to a specific JD — plus pipeline tracking for applications, Upwork connects, and earnings.

**Stack:** FastAPI (Python) + Next.js 14 + PostgreSQL + OpenAI.

## Quick Start

### 1. Prereqs

- Docker Desktop (running)
- An OpenAI API key

### 2. Configure

```bash
cp backend/.env.example backend/.env
# edit backend/.env and set OPENAI_API_KEY=sk-...
```

### 3. Run

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend:  http://localhost:8000/docs (Swagger)

The first run will:

- Build both images
- Start Postgres and wait for it to be healthy
- Apply Alembic migrations automatically
- Seed a dev user with `id=1` (no auth needed in Phase 1)

### 4. First-time workflow

1. Visit http://localhost:3000/profile/resume and paste your current resume — it'll be parsed into the master record.
2. Visit `/profile/projects` and add 3–5 projects you've shipped.
3. Visit `/profile/proposals` and paste 3–5 past Upwork proposals (these seed the voice corpus).
4. Visit `/applications/new`, paste a JD, choose region + source type + which artifacts to generate. Click **Generate**.
5. Review the result, approve the resume as your regional baseline.
6. Next JD in the same region will produce a **targeted update** to that baseline, not a full regenerate.

## Project Layout

See [`BUILD_GUIDE.md`](BUILD_GUIDE.md) for the full architecture and the phased roadmap (Phase 1 → Phase 7).

- `backend/`  — FastAPI app, SQLAlchemy models, AI services, DOCX/PDF rendering
- `frontend/` — Next.js 14 + Tailwind + shadcn/ui
- `storage/`  — user-generated artifacts (gitignored); namespaced under `users/{id}/`
- `docker-compose.yml` — local dev orchestration

## Phase 1 Scope

Single-user, local-only. Core workflow: paste JD → pick artifacts → get DOCX + PDF back. Pipeline tracker, connects, and earnings have schemas in place but get full UI in Phase 4. Auth ships in Phase 6.
