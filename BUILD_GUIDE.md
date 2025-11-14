# Personal Job & Freelance Operating System — Build Guide

> **Use this guide to recreate the system in any editor (Claude Code, Cursor, Windsurf, etc.).** It is self-contained — read top-to-bottom, then build phase by phase. No prior context required.

---

## 1. What we are building

A **personal full-stack web app** for a developer who applies to a mix of Upwork gigs, remote full-time/part-time roles, and direct-employer jobs (UAE + EU + remote-global).

For each job description (JD), the system produces a tailored **packet of application artifacts** — resume (per regional template), cover letter, Upwork proposal, etc. — and tracks the pipeline (applications, Upwork connects, earnings) so the user can run their job-hunt + freelance business from one place.

It is **not** a Claude Code skill or a CLI. It is a proper product with backend + frontend + database, designed so a multi-user version can ship later without rewrites.

### Core product insights

1. **JD intake is a chooser, not a fixed pipeline.** When pasting a JD, the user explicitly checks which artifacts to generate: resume, cover letter, Upwork proposal, LinkedIn note, JD analysis only, etc. Sensible defaults are set by source type (Upwork → proposal + resume; remote-full-time → resume + cover-letter; etc.).
2. **"Approve once, update later."** Per region (Generic ATS / UAE / Europass), the user has one *approved baseline resume*. The very first JD in a region generates a full first-pass that the user reviews and approves; every subsequent JD in that region produces a **targeted update** (diff) against the baseline, not a regeneration from scratch.
3. **Voice corpus.** The user uploads past Upwork proposals and real projects. The system uses them as style examples (for proposals) and as source material (for resumes). Outputs sound like the user, not generic AI.
4. **Multi-tenant from day one, auth in Phase 6.** Every DB row carries `user_id`; storage paths are namespaced under `users/{user_id}/`. Phase 6 plugs auth on top without schema changes.

---

## 2. Tech stack and decisions

| Layer | Choice | Why |
|---|---|---|
| Backend | **FastAPI** (Python 3.12) | Async, typed, fast, simple |
| ORM | **SQLAlchemy 2.0** (async) + **Alembic** migrations | Mature, typed, supports Postgres JSONB natively |
| DB | **PostgreSQL 16** | Multi-user later; locally via docker-compose; JSONB columns for flexible fields |
| AI | **OpenAI Python SDK** (`gpt-4o` for generation, `gpt-4o-mini` for analysis) | User already has keys; cheap+fast for analysis, high-quality for writing |
| Frontend | **Next.js 14** (App Router) + **TypeScript** | One framework for routing + SSR + rewrites |
| UI | **Tailwind CSS** (plain — no shadcn CLI) | Fast iteration; reproducible Docker builds with no interactive setup |
| DOCX | `python-docx` with a minimal Markdown→DOCX converter | Native `.docx` output (hard requirement) |
| PDF | `WeasyPrint` (Markdown→HTML→PDF) | Pure Python, no external binaries |
| Diff UI | `diff` npm package | Used for the resume-update diff view |
| Dev orchestration | **docker-compose** (db + backend + frontend) | One `docker compose up` and it's running |
| Auth (Phase 6) | NextAuth.js + JWT | Standard, supports email + Google |
| Deployment (later) | Backend → Railway/Render, frontend → Vercel, db → Neon/Supabase | Standard, cheap |

**Hard rule:** the LLM never invents skills, employers, dates, or metrics. It only re-orders, re-phrases, and emphasizes from the user-supplied source material.

---

## 3. Directory layout

```
resume-update/
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── .env.example
│   ├── alembic.ini
│   ├── start.py                                 # Python entrypoint: wait-for-db → migrate → seed → uvicorn
│   ├── app/
│   │   ├── main.py                              # FastAPI app, CORS, /storage StaticFiles mount
│   │   ├── core/
│   │   │   ├── config.py                        # pydantic-settings Settings (env-driven)
│   │   │   └── deps.py                          # get_db(), get_current_user() (dev stub → real auth in P6)
│   │   ├── db/
│   │   │   ├── base.py                          # async engine + AsyncSession factory + DeclarativeBase
│   │   │   ├── seed.py                          # idempotent dev-user seeding (id=1)
│   │   │   └── migrations/
│   │   │       ├── env.py
│   │   │       ├── script.py.mako
│   │   │       └── versions/0001_init.py        # Creates all 8 tables
│   │   ├── models/                              # SQLAlchemy 2.0 typed Mapped classes
│   │   │   ├── user.py
│   │   │   ├── profile.py                       # Master resume + bios + achievements + personal (JSONB)
│   │   │   ├── project.py
│   │   │   ├── past_proposal.py                 # Voice corpus
│   │   │   ├── approved_resume.py               # One per (user, region)
│   │   │   ├── application.py
│   │   │   ├── connects_entry.py
│   │   │   └── earning.py
│   │   ├── api/
│   │   │   ├── profile.py                       # /api/users/me/profile/...
│   │   │   ├── approved_resumes.py              # /api/users/me/approved-resumes/...
│   │   │   ├── applications.py                  # /api/users/me/applications/...   <-- headline
│   │   │   └── tracker.py                       # /api/users/me/tracker/...
│   │   └── services/
│   │       ├── storage.py                       # Filesystem; namespaced under users/{uid}/applications/{aid}/
│   │       ├── ai/
│   │       │   ├── client.py                    # OpenAI SDK wrapper (complete, complete_json, load_prompt)
│   │       │   ├── jd_analyzer.py
│   │       │   ├── resume_tailor.py             # first_pass + update + import_master
│   │       │   ├── cover_letter.py
│   │       │   ├── upwork_proposal.py
│   │       │   └── prompts/                     # All prompts live here as editable .md
│   │       │       ├── jd_analyzer.md
│   │       │       ├── resume_first_pass.md
│   │       │       ├── resume_update.md
│   │       │       ├── cover_letter.md
│   │       │       ├── upwork_proposal.md
│   │       │       ├── master_resume_import.md
│   │       │       ├── region_rules.md
│   │       │       └── voice_examples.md
│   │       └── rendering/
│   │           ├── docx_renderer.py             # Minimal MD → DOCX via python-docx
│   │           └── pdf_renderer.py              # MD → HTML → PDF via WeasyPrint
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── next.config.js                           # Rewrites /api/* and /storage/* to backend
│   ├── tailwind.config.ts
│   ├── postcss.config.js
│   ├── app/
│   │   ├── globals.css                          # Tailwind + a few utility classes (.btn, .card, .badge)
│   │   ├── layout.tsx
│   │   └── (dashboard)/
│   │       ├── layout.tsx                       # Sidebar nav
│   │       ├── page.tsx                         # Overview: pipeline + connects + earnings stats
│   │       ├── applications/
│   │       │   ├── page.tsx                     # List
│   │       │   ├── new/page.tsx                 # <-- HEADLINE PAGE: JD intake + artifact checkboxes
│   │       │   └── [id]/page.tsx                # Detail: diff view, downloads, regenerate, approve baseline
│   │       ├── profile/
│   │       │   ├── resume/page.tsx              # Master + approved baselines per region
│   │       │   ├── projects/page.tsx
│   │       │   └── proposals/page.tsx
│   │       └── tracker/
│   │           ├── connects/page.tsx
│   │           └── earnings/page.tsx
│   ├── components/
│   │   └── DiffView.tsx                         # Red/green Markdown diff for resume updates
│   └── lib/
│       └── api.ts                               # Typed fetch wrapper for every backend endpoint
├── storage/                                     # Generated artifacts (gitignored, namespaced by user_id)
├── docker-compose.yml                           # db + backend + frontend
├── .env.example
├── .gitignore
├── .gitattributes                               # Force LF on *.sh (Windows safety)
└── README.md
```

---

## 4. Database schema (8 tables)

All tables have an `id` PK and (except `users`) a `user_id` FK to `users.id` with `ON DELETE CASCADE`.

### `users`
- `id` (PK)
- `email` (nullable, unique) — populated by Phase 6 auth
- `name` (nullable)
- `password_hash` (nullable; Phase 6)
- `google_id` (nullable, unique; Phase 6)
- `created_at`

### `profiles` (1 per user)
- `user_id` (unique FK)
- `master_resume_md` (Text, nullable) — canonical Markdown resume
- `bios` (JSONB) — `{ "short": "...", "medium": "...", "long": "..." }`
- `achievements` (JSONB array) — STAR-format reusable bullets
- `personal` (JSONB) — region-specific fields (photo path for UAE, nationality, visa, DOB, etc.)
- `updated_at`

### `projects`
- `user_id`
- `title`, `role`, `stack` (JSONB array), `problem`, `actions`, `outcome`, `metrics`, `url`, `tags` (JSONB array)
- `created_at`, `updated_at`

### `past_proposals`
- `user_id`
- `title`, `original_jd`, `proposal_text`, `outcome` (won/lost/no-response)
- `created_at`

### `approved_resumes` (UNIQUE(user_id, region))
- `user_id`
- `region` — one of `generic`, `uae`, `europass`
- `content_md` — the approved Markdown baseline for this region
- `version` (integer, bumps on each upsert)
- `created_at`, `updated_at`

### `applications`
- `user_id`
- `company`, `role`, `slug`
- `jd_text` (Text), `jd_url` (nullable)
- `region` (default `generic`), `source_type` (default `other`)
- `artifacts_requested` (JSONB array) — `["resume","cover_letter",...]` chosen at creation
- `artifacts_state` (JSONB object) — per-artifact runtime state: `{ "resume": {"status":"done","mode":"update","md_path":"...","docx_path":"...","pdf_path":"..."}, ... }`
- `status` — `draft | applied | replied | interview_scheduled | offer | rejected | ghosted`
- `notes`, `storage_dir`
- `created_at`, `updated_at`

### `connects_entries` (Upwork ledger)
- `user_id`
- `action` — `purchase | spend | refund | free`
- `amount` (integer connects), `cost_usd` (nullable Numeric)
- `application_id` (nullable FK, `ON DELETE SET NULL`)
- `note`, `occurred_at`

### `earnings`
- `user_id`
- `source` (`upwork | direct | salary | bonus | other`)
- `client` (nullable), `amount` (Numeric), `currency` (default `USD`)
- `application_id` (nullable FK, `ON DELETE SET NULL`)
- `note`, `received_at`

---

## 5. API surface

All routes prefixed `/api/users/me/...`. Auth is stubbed in Phase 1 (returns dev user `id=1`); Phase 6 replaces it with JWT auth.

### Profile
- `GET    /profile` — return profile JSON
- `POST   /profile/master-resume/import` — `{raw_text, parse_with_ai}` → AI-cleaned Markdown stored as master
- `PUT    /profile/master-resume` — replace master Markdown verbatim
- `PUT    /profile/bios` — `{bios: {short, medium, long}}`
- `PUT    /profile/achievements` — `{achievements: [...]}`
- `PUT    /profile/personal` — `{personal: {...}}`
- `GET/POST/PUT/DELETE /profile/projects[/{id}]`
- `GET/POST/DELETE      /profile/past-proposals[/{id}]`

### Approved resumes (regional baselines)
- `GET /approved-resumes` — list all
- `GET /approved-resumes/{region}` — get one (404 if none yet)
- `PUT /approved-resumes/{region}` — `{content_md}` → upsert + bump version

### Applications (the headline router)
- `GET    /applications` — list
- `GET    /applications/{id}` — detail (includes `jd_text` + full `artifacts_state`)
- `POST   /applications` — create with `{jd_text, jd_url?, company?, role?, region, source_type, artifacts?, notes?}`. If `artifacts` is omitted, falls back to defaults per source type.
- `DELETE /applications/{id}`
- `POST   /applications/{id}/generate` — `{artifacts?: [...]}`. Runs JD analyzer once, then iterates the selected artifacts (defaults to `artifacts_requested`). Each artifact has its own try/except so partial failure of one doesn't kill the rest.
- `POST   /applications/{id}/artifacts/{name}/regenerate` — single-artifact re-run
- `POST   /applications/{id}/render` — produces DOCX + PDF for `resume` and `cover_letter` (whichever exist on disk); returns `{rendered: {resume: {docx, pdf}, cover_letter: {docx, pdf}}}` with URLs under `/storage/...`

### Tracker
- `GET/POST /tracker/connects` — list / log
- `GET      /tracker/connects/summary` — `{balance, spent_total, purchased_total, spent_30d, cost_30d_usd}`
- `GET/POST /tracker/earnings` — list / log
- `GET      /tracker/earnings/summary` — totals by currency, 30d, by source
- `GET      /tracker/pipeline` — applications totals, 7d/30d, breakdown by status/region/source_type

---

## 6. Two core workflows (must implement faithfully)

### A. JD intake — explicit artifact picker

On `/applications/new`:
1. Big textarea for JD.
2. Dropdown: **Source type** = `upwork | remote-full-time | remote-part-time | direct-employer | linkedin | other`.
3. Dropdown: **Region** = `generic | uae | europass` (only matters when "resume" is checked).
4. Optional fields: company, role, JD URL.
5. **Artifact checkboxes** (multi-select):
   - `analysis` — JD analysis only (no generation)
   - `resume` — first-pass *or* update against approved baseline (auto-detected)
   - `cover_letter`
   - `upwork_proposal` (only meaningful when source = `upwork`)
   - `linkedin_note` (Phase 3 — stub)
   - `interview_prep` (Phase 3 — stub)
6. **Defaults per source type** (auto-check when source changes):

   | Source | Default artifacts |
   |---|---|
   | `upwork` | `upwork_proposal, resume` |
   | `remote-full-time` / `-part-time` | `resume, cover_letter` |
   | `direct-employer` | `resume, cover_letter, linkedin_note` |
   | `linkedin` | `linkedin_note, resume` |
   | `other` | `analysis` |

7. On submit: `POST /applications` → `POST /applications/{id}/generate` → `POST /applications/{id}/render` → navigate to `/applications/{id}`.

### B. "Approve once, update later" baseline resume

In `services/ai/resume_tailor.py`:

- **First-pass** (`first_pass(...)`) is invoked when no `approved_resume` row exists for `(user_id, region)`. Prompt: `resume_first_pass.md`. Produces full Markdown resume from master + projects + achievements + personal data, tailored to the JD.
- **Update** (`update(...)`) is invoked when an `approved_resume` row exists. Prompt: `resume_update.md`. Takes the approved baseline as the starting point and produces a *targeted update* — preserves structure, voice, bullet count; only re-orders, re-phrases, and inserts JD keywords where the candidate legitimately has experience. Returns the **full updated Markdown** (not a diff — the frontend computes the diff).

On the detail page (`/applications/[id]`):
- If `artifacts_state.resume.mode === "update"`: render `<DiffView before={baseline.content_md} after={resumeMd} />`.
- If `mode === "first_pass"`: show plain Markdown preview.
- "✓ Approve as baseline" button calls `PUT /approved-resumes/{region}` with the current resume Markdown → upserts the baseline, bumps version.

---

## 7. AI prompts — what they do and where they live

All prompts are plain `.md` files in `backend/app/services/ai/prompts/`. Loaded at runtime by `client.load_prompt(name)`. Placeholders use `{{VARIABLE}}` syntax, replaced by Python with simple `.replace()` calls.

| Prompt file | Purpose | Model |
|---|---|---|
| `jd_analyzer.md` | Returns JSON: company, role, seniority, must-have/nice-to-have skills, ATS keywords, red flags, screening signals, one-line summary | `gpt-4o-mini` (cheap, fast) |
| `region_rules.md` | Reference doc listing the per-region rules. The Python code pulls the matching section (`# generic`, `# uae`, `# europass`) and injects it into resume prompts | — |
| `resume_first_pass.md` | Generates a full resume from master + projects + achievements + personal, tailored to JD, honoring region rules | `gpt-4o` |
| `resume_update.md` | Updates an existing approved baseline against a new JD — surgical edits only, no invention | `gpt-4o` |
| `cover_letter.md` | 250–350 word, 3-paragraph cover letter, no clichés | `gpt-4o` |
| `upwork_proposal.md` | 120–220 word punchy Upwork proposal that mirrors voice from past proposals | `gpt-4o` |
| `master_resume_import.md` | Parses user-pasted free-form resume into clean Markdown structure | `gpt-4o`, temperature 0.1 |
| `voice_examples.md` | Instructions for how to extract style (not phrases) from past proposals | — |

### Region rules (essential — bake into `region_rules.md`)

- **generic**: 1–2 pages, ATS-friendly, NO photo / DOB / marital / nationality / religion. Email · phone · city · LinkedIn · GitHub · portfolio in header.
- **uae**: Personal-details block with photo placeholder, nationality, DOB, marital status, visa status, languages. Header includes country-code phone.
- **europass**: Exact section order: Personal info → About me → Work experience → Education → Digital skills → Language skills (CEFR) → Driving licence → Hobbies. Photo allowed but not required. 2–4 pages OK.

### Hard constraints baked into prompts

- Never invent skills, employers, dates, metrics.
- For resume updates: preserve structure, voice, bullet count of the approved baseline.
- For Upwork proposals: mirror the candidate's past-proposal voice; do NOT mention rates/hours; no AI-tells ("I'm delighted to apply…").
- For cover letters: no clichés ("dynamic team player", "passionate about").

---

## 8. Phased roadmap

### Phase 1 — Foundation + Core Generation (MVP) ← *what to build first*
- All 8 DB tables + Alembic initial migration.
- All 4 API routers.
- 4 AI services (jd_analyzer, resume_tailor with first_pass+update, cover_letter, upwork_proposal) + master_resume_import.
- DOCX + PDF rendering.
- Frontend: dashboard layout, overview, JD intake (with artifact checkboxes), application detail (with DiffView), profile pages, tracker pages.
- docker-compose with `db + backend + frontend`.

**Verification:**
1. `docker compose up --build`. Frontend on :3000, Swagger on :8000/docs.
2. Seed master resume + 2–3 past proposals + 3 projects via UI.
3. Real JD, region = `generic`, source = `remote-full-time`, artifacts = `[resume, cover_letter]`. Generate. Approve resume as baseline.
4. Second JD, same region/source, same artifacts. Confirm a diff is produced against the baseline.
5. Re-run only the cover letter from detail page → resume unchanged.
6. Same JD as step 3 but region = `uae`, artifacts = `[resume]`. Confirm a separate first-pass with UAE personal-details block.
7. Download DOCX for all three resumes → open in Word → confirm formatting.

### Phase 2 — Knowledge base depth & voice learning
- Achievements bank UI (generated from project history then user-edited).
- Bio variants UI (short/medium/long).
- Smarter `voice_learner`: pick top-3 most-similar past proposals via cosine similarity on embeddings of JD vs old JDs (use `text-embedding-3-small`).
- Gap analysis + ATS keyword check endpoints + UI panel on the detail page.

### Phase 3 — Outreach, follow-ups & interview
- New artifact generators wired into the same JD-intake checkbox flow:
  - `linkedin_note`, `cold_email`, `followup` (post-apply/post-interview/post-silence), `thankyou`, `interview_prep`.
- `interview_prep` produces likely Q&A (STAR answers pulled from `achievements`) + "Why this company" research + questions to ask.
- New `application_status` UI; dashboard surfaces "applications waiting on follow-up".

### Phase 4 — Pipeline & business management
- Full UI for connects ledger + earnings ledger (Phase 1 already has minimal versions).
- Charts on the overview page (sparkline of applications-per-week, connects burn rate, monthly earnings by source).
- Weekly digest endpoint that emails (or just displays) a summary.

### Phase 5 — Freelance extensions
- Upwork profile copy (headline + overview + specialized profiles), versioned in `profile`.
- Discovery questions generator (one-shot from a posting).
- SOW / longer fixed-scope proposal generator.
- Rate helper (suggests pricing given role + region + scope, informed by user's earnings history).
- Decline / counter-offer letter generators.

### Phase 6 — Auth & multi-user
- NextAuth.js (email + Google) on frontend.
- JWT validation on backend; swap `get_current_user` stub for real auth.
- Add `users.email/password_hash/google_id` via routine Alembic migration (already nullable in Phase 1 schema).
- Storage paths already namespaced — no rework.
- Per-user OpenAI key field (BYO).
- Deploy: backend → Railway/Render, frontend → Vercel, db → Neon/Supabase.

### Phase 7 — Automation & auto-apply
- `POST /applications/from-url` — scrape JD from LinkedIn/Indeed/Upwork/Wellfound.
- Duplicate detection (semantic + URL).
- **Human-in-the-loop auto-apply**: Playwright fills form, screenshots for explicit user approval before submit. Never silent.
- Browser-toast / email notifications for status changes.

---

## 9. Setup & dev

### Prereqs
- Docker Desktop running
- OpenAI API key

### First run
```bash
cp backend/.env.example backend/.env
# edit backend/.env: OPENAI_API_KEY=sk-...

docker compose up --build
```
- Frontend → http://localhost:3000
- Backend Swagger → http://localhost:8000/docs

### What docker-compose does
1. Starts Postgres 16 with a healthcheck.
2. Backend service waits for the healthcheck, then `start.py` runs:
   - Connects to Postgres (retries up to 60s).
   - `alembic upgrade head` → applies the initial migration.
   - `python -m app.db.seed` → idempotent dev-user row (`id=1`).
   - `uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload`.
3. Frontend service runs `npm run dev`.

### Cross-platform footgun: Windows CRLF
Avoid shell scripts as Docker entrypoints. We use `start.py` (Python) instead so line endings can never break boot. `.gitattributes` forces LF on any `*.sh` that does exist.

---

## 10. Key files — what each one does (Phase 1)

### Backend
- `backend/app/main.py` — FastAPI app, CORS for `localhost:3000`, mounts `/storage` as `StaticFiles` so generated artifacts are downloadable.
- `backend/app/core/config.py` — `pydantic-settings.Settings` reads `OPENAI_API_KEY`, `DATABASE_URL` (async asyncpg), `DATABASE_URL_SYNC` (psycopg2 for Alembic), `STORAGE_ROOT`, `FRONTEND_ORIGIN`, `DEV_USER_ID`.
- `backend/app/core/deps.py` — `get_db()` AsyncSession generator; `get_current_user()` Phase-1 stub returns user `DEV_USER_ID`.
- `backend/app/db/base.py` — `Base = DeclarativeBase`; async engine + session factory.
- `backend/app/db/seed.py` — idempotent: inserts dev user if missing.
- `backend/app/db/migrations/env.py` — Alembic env. Uses `DATABASE_URL_SYNC` (Alembic doesn't fully support async). Imports `app.models` so all tables are registered with `Base.metadata`.
- `backend/app/services/storage.py` — `root()`, `user_dir(uid)`, `application_dir(uid, aid, slug)`, `relative_to_root(path)`, `write_text(path, content)`.
- `backend/app/services/ai/client.py` — `complete()` for text, `complete_json()` for JSON-mode; `load_prompt(name)` reads from `prompts/`.
- `backend/app/services/ai/resume_tailor.py` — three functions: `first_pass()`, `update()`, `import_master()`. Uses `_region_rules()` to extract the right section from `region_rules.md`.
- `backend/app/services/rendering/docx_renderer.py` — `markdown_to_docx(md) -> bytes`. Handles `#-####` headings, `-`/`*` bullets, `1.` numbered lists, inline `**bold**` / `*italic*` / `` `code` ``, `---` rules.
- `backend/app/services/rendering/pdf_renderer.py` — Markdown → HTML (via `markdown` lib with `extra` + `sane_lists`) → PDF (via WeasyPrint). Embedded CSS for A4, Calibri 11pt, section dividers.
- `backend/app/api/applications.py` — **the most important file.** Contains the `DEFAULT_ARTIFACTS_BY_SOURCE` map, the `_generate_one` async function that branches per artifact, and the render endpoint.

### Frontend
- `frontend/next.config.js` — rewrites `/api/*` and `/storage/*` to `http://backend:8000` inside docker. From the user's browser, all requests look same-origin.
- `frontend/lib/api.ts` — typed `api` object covering every backend endpoint. Throws on non-2xx.
- `frontend/app/(dashboard)/applications/new/page.tsx` — JD intake form: textarea, source/region dropdowns, optional company/role/URL, the artifact checkbox grid with source-driven defaults. On submit: `createApplication` → `generate` → `render` → `router.push`.
- `frontend/app/(dashboard)/applications/[id]/page.tsx` — detail page. Fetches application, loads each artifact's Markdown by hitting `/storage/<path>` directly, fetches `approved_resumes/{region}` (if it exists) for the diff. Renders DiffView when `mode === "update"`, else plain preview. Has per-artifact regenerate + "Approve as baseline" buttons.
- `frontend/components/DiffView.tsx` — uses `diffLines` from `diff` package; renders red strikethrough for removals, green background for additions.

---

## 11. Conventions

- **Markdown is the source format.** DOCX/PDF are derived. Everything diffable, editable in any editor, AI-friendly.
- **One folder per application** under `storage/users/{uid}/applications/app-{aid:06d}-{slug}/` — `jd.md`, `analysis.md`, `resume.md`, `resume.docx`, `resume.pdf`, `cover-letter.md`, `cover-letter.docx`, `cover-letter.pdf`, `upwork-proposal.md`.
- **CSVs would be tempting, but we use Postgres from day one** — multi-user is coming, and JSONB columns handle flexible fields cleanly.
- **Skill commands** are NOT used here. This is a product, not a Claude skill.
- **`profile/` (DB) is the single source of truth.** Templates pull from here. The LLM never invents experience.

---

## 12. Open items the user needs to provide

These don't block the build but are needed to actually USE the system:

1. **Master resume** — paste current resume; AI will structure it.
2. **Past proposals** — 3+ real Upwork proposals to seed the voice corpus.
3. **Projects** — every real project (problem/actions/outcome/metrics).
4. **Photo for UAE template** — when implementing the UAE DOCX template's photo block (Phase 2 polish; Phase 1 ships without).
5. **Default currency for earnings** — AED / EUR / USD / etc.
6. **OpenAI account model access** — confirm `gpt-4o` available (not just `gpt-3.5`).

---

## 13. What to build first if starting fresh

If you're picking this guide up in a different editor and need a build order, do exactly this:

1. **Directory skeleton** + `.gitignore` + `README.md`.
2. **Backend**:
   - `requirements.txt` (FastAPI, SQLAlchemy 2, Alembic, asyncpg, psycopg2-binary, pydantic-settings, openai, python-docx, weasyprint, markdown).
   - `core/config.py`, `db/base.py`, all 8 `models/*.py`, `db/seed.py`.
   - `alembic.ini` + `migrations/env.py` + `migrations/versions/0001_init.py` (mirror schema section 4).
3. **AI layer**:
   - All 8 prompt `.md` files (section 7).
   - `services/ai/client.py`, then `jd_analyzer.py`, `resume_tailor.py`, `cover_letter.py`, `upwork_proposal.py`.
4. **Rendering layer**: `docx_renderer.py`, `pdf_renderer.py`, `storage.py`.
5. **API**: `profile.py`, `approved_resumes.py`, `applications.py` (largest), `tracker.py`. Then wire up `main.py`.
6. **Entrypoint**: `start.py` and `Dockerfile`.
7. **Frontend**:
   - `package.json`, `tsconfig.json`, `next.config.js`, `tailwind.config.ts`, `postcss.config.js`, `app/globals.css`, `app/layout.tsx`.
   - `lib/api.ts`.
   - `(dashboard)/layout.tsx`.
   - `(dashboard)/applications/new/page.tsx` (the headline page).
   - `(dashboard)/applications/[id]/page.tsx` + `components/DiffView.tsx`.
   - Profile pages, then tracker pages, then overview page.
8. **docker-compose.yml**. Test end-to-end with the verification steps in section 8.

Total Phase 1 size: ~50 files, ~3,000 lines, ~1 day of focused work with a capable AI pair.

---

## 14. Differences from a "skill-only" approach (why we built a product)

Originally considered: a Claude Code skill (a folder under `~/.claude/skills/`) plus a small Python render helper. Rejected because:
- The user expects to add more than one user later (auth, isolation, billing).
- The workflow needs real UI: paste-JD → checkboxes → download DOCX. A skill running inside Claude Code can't deliver that ergonomically.
- The "approve once, update later" workflow needs persistent server-side state (approved baselines per region per user). Skills don't have a natural place for that.

The product approach is heavier upfront (~3,000 LOC vs ~500), but pays back at Phase 6 (multi-user) and Phase 7 (auto-apply), where the skill model would need a complete rewrite.

---

*This guide is the complete spec for Phase 1. Phases 2–7 are described at a level sufficient to plan and slot in without rewriting Phase 1 code.*
