# Personal Job & Freelance OS — Claude Code Skills Build Guide

> **Alternative architecture to the full-stack build.** This version uses **Claude Code skills + plain Markdown/CSV files** to deliver the same feature set with ~95% less infrastructure. No backend, no frontend, no database, no Docker, no API keys (Claude Code provides the LLM). Compare this guide with `BUILD_GUIDE.md` to pick the right approach.

---

## 1. Why a skill-based system

You already live in Claude Code. Every artifact this project produces is plain text (Markdown resumes, cover letters, proposals, follow-ups). Every piece of state (applications, Upwork connects, earnings) is just a few rows in a CSV. The full-stack version exists only to wrap those things in a UI for *other users*.

For a **single-user** workflow on your own machine, skills + files give you the same outcome with:

- ✅ Zero infrastructure — no Postgres, no Docker, no Next.js, no Python web server
- ✅ Zero deps to maintain — only `python-docx` + `weasyprint` for DOCX/PDF render
- ✅ No API key — Claude Code provides the LLM
- ✅ Diffable, portable, version-controllable — every file is plain text
- ✅ Trivially edit prompts on the fly — they live in `SKILL.md` files

Trade-offs versus the full-stack:
- ❌ No multi-user — this only works for you, on your machine
- ❌ No "click a checkbox" UI — you talk to Claude in natural language or pass slash-command args
- ❌ No charts/dashboards — `/pipeline-summary` produces a Markdown report instead

Recommendation: **start with this version**. If you later need multi-user, port the skill instructions + prompts into the full-stack version's `services/ai/prompts/` directory and reuse the same workflow logic.

---

## 2. Mental model

**Three things live in the project root:**

1. **Skills** under `.claude/skills/<name>/` — instructions Claude follows when you invoke them (or when the task matches their description). Each is just a folder of Markdown files.
2. **Profile** under `profile/` — your canonical data: master resume, projects, past proposals, achievements, bios. The skills read from here and never invent anything not present.
3. **Outputs + tracker** under `outputs/` and `tracker/` — generated application packets (one folder per application) and append-only CSV logs for the pipeline.

Two small Python helper scripts under `scripts/` only exist to render Markdown → DOCX/PDF. Nothing else needs to run.

---

## 3. Directory layout

```
resume-update/
├── .claude/
│   └── skills/                              # All Claude Code skills
│       ├── job-os/                          # Overview skill — explains the system
│       │   └── SKILL.md
│       ├── master-resume-import/
│       │   └── SKILL.md
│       ├── tailor-application/              # <-- HEADLINE skill (orchestrator)
│       │   ├── SKILL.md
│       │   └── prompts/
│       │       ├── jd-analyzer.md
│       │       ├── resume-first-pass.md
│       │       ├── resume-update.md
│       │       ├── cover-letter.md
│       │       ├── upwork-proposal.md
│       │       ├── linkedin-note.md
│       │       ├── region-rules.md
│       │       └── voice-examples.md
│       ├── approve-baseline/                # Promote a tailored resume to the regional baseline
│       │   └── SKILL.md
│       ├── interview-prep/
│       │   ├── SKILL.md
│       │   └── prompts/interview-prep.md
│       ├── follow-up/
│       │   ├── SKILL.md
│       │   └── prompts/followup-{post-apply,post-interview,post-silence,thankyou}.md
│       ├── analyze-jd/
│       │   └── SKILL.md                     # Standalone "should I even apply?" report
│       ├── render-docx/                     # Markdown → DOCX/PDF via the helper script
│       │   └── SKILL.md
│       ├── log-application/                 # Append row to tracker/applications.csv
│       │   └── SKILL.md
│       ├── log-connects/                    # Append row to tracker/connects.csv
│       │   └── SKILL.md
│       ├── log-earning/                     # Append row to tracker/earnings.csv
│       │   └── SKILL.md
│       └── pipeline-summary/                # Read all CSVs → weekly report
│           └── SKILL.md
├── profile/                                 # Your canonical data (source of truth)
│   ├── master-resume.md
│   ├── bio.md                               # Short / medium / long variants in one file
│   ├── achievements.md                      # STAR-format reusable bullets
│   ├── personal.yaml                        # Photo path, nationality, DOB, visa status for UAE/Europass
│   ├── projects/
│   │   ├── _index.md
│   │   ├── PROJECT-TEMPLATE.md
│   │   └── 2024-acme-saas-dashboard.md      # one file per real project
│   └── past-proposals/                      # Voice corpus for Upwork proposals
│       ├── _index.md
│       ├── PROPOSAL-TEMPLATE.md
│       └── 2024-08-saas-dashboard.md
├── approved/                                # Per-region approved baseline resumes
│   ├── generic.md                           # (created when you run /approve-baseline generic)
│   ├── uae.md
│   └── europass.md
├── outputs/                                 # One folder per application (audit trail; do not edit after sending)
│   └── 2026-05-14-acme-senior-engineer/
│       ├── jd.md
│       ├── analysis.md
│       ├── resume.md
│       ├── resume.docx                      # produced by /render-docx
│       ├── resume.pdf
│       ├── cover-letter.md
│       ├── cover-letter.docx
│       ├── upwork-proposal.md
│       ├── linkedin-note.md
│       ├── interview-prep.md                # generated later on demand
│       └── notes.md                         # your own running notes for this application
├── tracker/
│   ├── applications.csv                     # append-only pipeline log
│   ├── connects.csv                         # Upwork connects ledger
│   ├── earnings.csv                         # income log
│   ├── pipeline.md                          # human-edited "active conversations" notes
│   └── README.md                            # CSV schema reference
├── scripts/
│   ├── render.py                            # MD → DOCX/PDF helper (Python)
│   └── requirements.txt
├── README.md                                # Quick start
└── BUILD_GUIDE_SKILLS.md                    # this file
```

`.claude/skills/` is project-local — these skills only activate when Claude Code runs in this directory. If you want them globally, move the folder to `~/.claude/skills/` instead.

---

## 4. Two core workflows (must implement faithfully)

### Workflow A — "Tailor an application packet" (the headline)

You paste a JD (or its URL) into Claude Code. The `/tailor-application` skill runs through these steps:

1. **Ask (or accept as args):**
   - Region: `generic` | `uae` | `europass`
   - Source type: `upwork` | `remote-full-time` | `remote-part-time` | `direct-employer` | `linkedin` | `other`
   - Artifacts to generate (multi-select; sensible defaults per source — see table below)

2. **Build a new output folder:** `outputs/YYYY-MM-DD-<company-slug>-<role-slug>/`, write `jd.md` there.

3. **Run JD analyzer** (`prompts/jd-analyzer.md`): produces `analysis.md` with company, role, must-have/nice-to-have skills, ATS keywords, screening signals, red flags.

4. **Resume — branch on baseline presence:**
   - If `approved/<region>.md` does **not** exist → run `prompts/resume-first-pass.md` against master + projects + achievements + personal. Output to `resume.md`.
   - If it **does** exist → run `prompts/resume-update.md` with the baseline as the starting point. Output the **full updated Markdown** to `resume.md`. Then show the user a diff between baseline and new (Claude can output a unified diff inline; or run `git diff --no-index` via Bash for a colored diff).

5. **Cover letter / Upwork proposal / LinkedIn note** — run only those the user selected, using their dedicated prompts. Write to `cover-letter.md`, `upwork-proposal.md`, `linkedin-note.md`.

6. **Render DOCX + PDF** for `resume.md` and `cover-letter.md` by invoking `/render-docx outputs/<folder>` (or just the Bash command).

7. **Log to tracker** — append a row to `tracker/applications.csv` (via `/log-application` or inline). Columns: `date,application_id,company,role,region,source_type,status,artifacts,output_dir,jd_url,notes`.

8. **Print summary** to the user: path to output folder, files generated, how to approve the resume as baseline (if first-pass), how to log connects spent (if Upwork).

**Default artifacts per source type** (the skill sets these unless user overrides):

| Source | Default artifacts |
|---|---|
| `upwork` | `upwork-proposal, resume` |
| `remote-full-time` / `-part-time` | `resume, cover-letter` |
| `direct-employer` | `resume, cover-letter, linkedin-note` |
| `linkedin` | `linkedin-note, resume` |
| `other` | `analysis` (decide first) |

### Workflow B — "Approve once, update later"

After the first time you generate a resume for a given region, you review it. When you're happy:

- Invoke `/approve-baseline <region> <output-folder>` (e.g. `/approve-baseline generic outputs/2026-05-14-acme-senior-engineer`).
- The skill copies `outputs/.../resume.md` to `approved/<region>.md`.
- Future invocations of `/tailor-application` for that region will now run `resume-update.md` against this baseline instead of generating from scratch.

If a later tailored resume genuinely improves on the baseline, you can re-run `/approve-baseline` to promote it. Versioning is just git history.

---

## 5. The skills — full inventory

Each skill is one folder under `.claude/skills/`. Each `SKILL.md` starts with YAML frontmatter:

```markdown
---
name: tailor-application
description: Take a JD and produce a tailored application packet (resume + cover letter + Upwork proposal as selected). Reads from profile/. Writes to outputs/YYYY-MM-DD-.../. Handles first-pass vs update-against-approved-baseline automatically. Trigger when the user pastes a JD or asks to "tailor", "apply for", or "write a proposal".
---

# Tailor Application

When the user invokes me, I follow this workflow...
(everything from Workflow A in section 4)
```

The `description` is what Claude Code matches against to auto-invoke. Make it specific.

### 5.1 `job-os` — overview / help

Doesn't generate anything. When invoked, prints what the system can do, lists other skills, points to `profile/` files that need to be set up. Useful when you (or future-you) come back to this project cold.

### 5.2 `master-resume-import` — one-time setup

User pastes their current resume (any format). The skill:
1. Cleans + structures it into the section order: `## Summary`, `## Skills`, `## Experience`, `## Projects`, `## Education`, `## Certifications`, `## Languages`.
2. Writes to `profile/master-resume.md`.
3. Prints a summary of what it extracted and what looked thin (e.g., "metrics missing for 4 of 8 roles — consider filling these in").

Hard rules:
- Preserve ALL information. No summarizing-away dates, employers, projects, metrics.
- First-person past-tense for completed roles, present-tense for current.

### 5.3 `tailor-application` — the headline orchestrator

See Workflow A (section 4). The `SKILL.md` contains the full step-by-step. Supporting prompts in `prompts/`:

- **`prompts/jd-analyzer.md`** — returns a JSON-ish Markdown summary: company, role, seniority, employment type, remote/hybrid/onsite, must-have skills, nice-to-have skills, ATS keywords, screening signals, red flags, one-line summary.
- **`prompts/resume-first-pass.md`** — generates a full resume from `profile/master-resume.md` + `profile/projects/*.md` + `profile/achievements.md` + `profile/personal.yaml`, tailored to the JD, honoring the region rules.
- **`prompts/resume-update.md`** — takes `approved/<region>.md` as starting point + the JD. Surgical edits only. Preserves structure, voice, bullet count. Returns the FULL updated Markdown (not a diff).
- **`prompts/cover-letter.md`** — 250–350 words, 3 paragraphs, no clichés. Sources: master resume + projects.
- **`prompts/upwork-proposal.md`** — 120–220 words, no AI-tells. Pulls 2–3 most-similar past proposals from `profile/past-proposals/` as voice examples.
- **`prompts/linkedin-note.md`** — short DM to recruiter/hiring manager.
- **`prompts/region-rules.md`** — reference file describing per-region resume rules (see section 6).
- **`prompts/voice-examples.md`** — instructions for how to mimic style from past proposals without copying phrases.

### 5.4 `approve-baseline` — promote a tailored resume

`/approve-baseline <region> <output-folder>` →
1. Check that `<output-folder>/resume.md` exists.
2. Copy it to `approved/<region>.md`.
3. Add a one-line entry to `approved/_log.md` with the date, source application, and a brief reason if the user provided one.

If `approved/<region>.md` already exists, prompt for confirmation before overwriting.

### 5.5 `analyze-jd` — standalone "should I apply?"

Skips all generation. Just runs the JD analyzer against the pasted JD and shows the result. Useful for triaging incoming Upwork postings ("worth spending connects on?") before committing.

### 5.6 `interview-prep` — generate Q&A + research

`/interview-prep outputs/<folder>` → reads the JD + analysis + master resume + achievements → produces `interview-prep.md`:
- ~12 likely interview questions for the role
- STAR-format answer for each (drawn from real achievements)
- "Why this company" research talking points (from anything in the JD itself; no fabrications)
- ~6 questions for you to ask the interviewer

### 5.7 `follow-up` — outreach + follow-up templates

`/follow-up <kind> <output-folder>` where `<kind>` is `post-apply | post-interview | post-silence | thankyou`.

Generates a short, specific, professional email referencing the actual role/company. Stored as `<output-folder>/followup-<kind>.md`.

### 5.8 `render-docx` — Markdown → DOCX + PDF

`/render-docx <output-folder>` →
- Finds every `.md` file in the folder.
- For `resume.md` and `cover-letter.md` (the two artifacts that need formatted output), runs `python scripts/render.py <md-file>` which writes `resume.docx` + `resume.pdf` (etc.).
- Skips other `.md` files (notes, JD, analysis) unless asked.

The skill is mostly: "run this Bash command, report success/failure". The intelligence is in `scripts/render.py`.

### 5.9 `log-application` — append to applications.csv

Usually called as a sub-step by `tailor-application`, but available standalone for retroactive logging. Adds:

```
date,application_id,company,role,region,source_type,status,artifacts,output_dir,jd_url,notes
2026-05-14,000042,Acme,Senior Engineer,generic,remote-full-time,draft,"resume,cover_letter",outputs/2026-05-14-acme-senior-engineer,https://...,
```

`application_id` is a 6-digit zero-padded counter (read max from CSV, increment).

### 5.10 `log-connects` — append to connects.csv

`/log-connects <action> <amount> [--cost-usd N] [--note "..."]` where action ∈ `purchase | spend | refund | free`. Schema:

```
date,action,amount,cost_usd,application_id,note
2026-05-14,purchase,80,12.00,,bought 80-pack
2026-05-14,spend,12,,000042,Acme senior engineer proposal
```

### 5.11 `log-earning` — append to earnings.csv

`/log-earning <source> <amount> <currency> [--client "..."] [--application 000042] [--note "..."]`

Schema:
```
date,source,client,amount,currency,application_id,note
2026-05-12,upwork,Acme,1500.00,USD,000038,milestone 1
2026-05-13,direct,BetaCo,8000.00,AED,,monthly retainer
```

### 5.12 `pipeline-summary` — weekly report

Reads `applications.csv`, `connects.csv`, `earnings.csv` and produces a Markdown report:

- Applications this week / last 30 days / total
- Response rate (replies / applied) — based on status column
- Connects: spent this week, balance, $/applied
- Earnings: this month, this quarter, year-to-date — by currency and by source
- "Needs follow-up": applications where `status=applied` and `>7 days since date`

The skill reads CSVs via the Read tool, computes inline, prints the report. No Python script needed.

---

## 6. Region rules (bake into `prompts/region-rules.md`)

```markdown
# generic
- 1–2 pages, ATS-friendly.
- NO photo. NO date of birth. NO marital status. NO nationality. NO religion.
- Header: name · headline · email · phone · city · LinkedIn · GitHub · portfolio.
- Reverse-chronological experience.
- US-English unless the master resume is UK-English.

# uae
- Include a personal-details block: photo placeholder (file path from profile/personal.yaml), nationality, date of birth, marital status, visa status, languages.
- Header: name, headline, email, phone with country code, city in UAE, LinkedIn.
- Highlight Gulf / MENA experience where it exists.

# europass
- Section order: Personal info → About me → Work experience → Education and training → Digital skills → Language skills (with CEFR A1–C2 if known) → Driving licence (optional) → Hobbies (optional, short).
- Photo allowed but not required.
- 2–4 pages is normal.
```

The `tailor-application` skill loads this file and selects the matching section based on the chosen region.

---

## 7. `profile/` — what to populate (once)

### `profile/master-resume.md`
Your canonical Markdown resume. Created by `/master-resume-import` from your existing resume.

### `profile/bio.md`
```markdown
## short (under 30 words)
...

## medium (about 80 words)
...

## long (about 200 words)
...
```

### `profile/achievements.md`
STAR-format reusable bullets. Each one is one chunk:
```markdown
### Cut API latency 40% across the payments service
- **Situation:** payments API p95 at 1.8s, blocking checkout SLA
- **Task:** identify the bottleneck and ship a fix in 2 weeks
- **Action:** profiled, found N+1 query; introduced caching layer with explicit invalidation
- **Result:** p95 → 1.0s; downstream timeout incidents fell from 6/week to 0
- **Tags:** performance, backend, postgres, caching
```

### `profile/personal.yaml`
Used for the UAE and Europass templates. Generic ignores it.

```yaml
photo_path: profile/headshot.jpg
nationality: Pakistani
dob: 1995-04-12
marital_status: Single
visa_status: UAE Employment Visa
languages:
  - { name: English, level: C2 }
  - { name: Urdu, level: Native }
  - { name: Arabic, level: A2 }
driving_licence: UAE
```

### `profile/projects/`
One Markdown file per real project. Use `PROJECT-TEMPLATE.md` as the template:

```markdown
# {{Project name}}
**Role:** ...
**Stack:** ...
**URL:** ...
**Tags:** ...

## Problem
What business problem did this solve?

## Actions
What did you specifically do?

## Outcome
What happened after?

## Metrics
Numbers — latency, revenue, users, costs, conversion, etc.
```

### `profile/past-proposals/`
The proposals you've actually sent. One file per proposal:

```markdown
# {{Title — usually the gig name}}
**Outcome:** won | lost | no-response
**Date:** 2024-08-15
**Original JD (optional):**
> ...

## Proposal text
The exact message you sent.
```

The `tailor-application` skill picks 2–3 of these most relevant to the new JD (by reading file titles/contents — simple keyword overlap is fine) and feeds them to the Upwork proposal prompt as voice examples.

---

## 8. `scripts/render.py` — the only Python you need

```python
"""Markdown → DOCX + PDF. Invoked by the render-docx skill via Bash."""
import sys
from pathlib import Path
import re
from docx import Document
from docx.shared import Pt
import markdown as md_lib
from weasyprint import HTML

def md_to_docx(md: str) -> bytes:
    doc = Document()
    doc.styles['Normal'].font.name = 'Calibri'
    doc.styles['Normal'].font.size = Pt(11)
    # ... (heading + bullet + bold/italic parsing — same logic as the full-stack
    #      version's docx_renderer.py, ~80 lines)
    ...

CSS = "@page { size: A4; margin: 1.6cm 1.8cm; } body { font-family: Calibri; font-size: 11pt; } h1 { font-size: 20pt; } h2 { font-size: 13pt; border-bottom: 1px solid #999; }"

def md_to_pdf(md: str) -> bytes:
    html = md_lib.markdown(md, extensions=['extra', 'sane_lists'])
    return HTML(string=f"<style>{CSS}</style>{html}").write_pdf()

if __name__ == '__main__':
    src = Path(sys.argv[1])
    md = src.read_text(encoding='utf-8')
    src.with_suffix('.docx').write_bytes(md_to_docx(md))
    src.with_suffix('.pdf').write_bytes(md_to_pdf(md))
    print(f'✓ {src.stem}.docx + .pdf')
```

`requirements.txt`:
```
python-docx==1.1.2
weasyprint==63.0
markdown==3.7
```

One-time setup:
```bash
python -m venv .venv
.venv/Scripts/activate          # or source .venv/bin/activate on mac/linux
pip install -r scripts/requirements.txt
```

WeasyPrint on Windows needs GTK installed. If that's annoying, drop the PDF step and just produce DOCX — Word can export to PDF directly.

---

## 9. Tracker CSV schemas (lock these in `tracker/README.md`)

### `applications.csv`
```
date,application_id,company,role,region,source_type,status,artifacts,output_dir,jd_url,notes
```
- `date` — ISO format `YYYY-MM-DD`
- `application_id` — 6-digit zero-padded, monotonically increasing
- `status` — `draft | applied | replied | interview_scheduled | offer | rejected | ghosted`
- `artifacts` — comma-separated, no spaces, quoted: `"resume,cover_letter"`
- `output_dir` — relative path to the application's folder under `outputs/`

### `connects.csv`
```
date,action,amount,cost_usd,application_id,note
```

### `earnings.csv`
```
date,source,client,amount,currency,application_id,note
```

Skills always *append* to these files — never overwrite. Edit by hand only with intent (e.g., updating an application's status from `applied` to `interview_scheduled`).

---

## 10. Phased rollout

Build all of Phase 1 first; later phases only add skills (no schema changes).

### Phase 1 — Foundation (ship first)
- Directory skeleton (section 3).
- Populate `profile/master-resume.md` via `/master-resume-import`.
- Add 3–5 real projects under `profile/projects/`.
- Add 3–5 past proposals under `profile/past-proposals/`.
- Implement skills: `job-os`, `master-resume-import`, `tailor-application` (with all 8 prompts in `prompts/`), `approve-baseline`, `render-docx`, `log-application`.
- Implement `scripts/render.py`.
- Test end-to-end with one real JD per source type.

### Phase 2 — Voice & gap analysis
- Add `analyze-jd` skill (standalone JD analyzer).
- Tighten `tailor-application` to surface a gap analysis (what you're missing) when generating.
- Expand `profile/past-proposals/` to 10+ entries — the more, the better the voice mimicry.

### Phase 3 — Outreach & interview
- Add skills: `follow-up`, `interview-prep`, `linkedin-note` (latter likely just a prompt under `tailor-application/prompts/`).
- These all read from existing `outputs/<folder>/` and emit new files there.

### Phase 4 — Pipeline & business management
- Add skills: `log-connects`, `log-earning`, `pipeline-summary`.
- Wire `tailor-application` to optionally prompt "log connects spent?" when the source was Upwork.

### Phase 5 — Freelance extensions
- Add skills/prompts: `upwork-profile-copy`, `discovery-questions`, `sow`, `rate-helper`, `decline-counter`.
- `upwork-profile-copy` writes to `profile/upwork-profile.md` so the headline + overview are versioned.

### Phase 6 — Skip
- This phase exists in the full-stack guide for "auth + multi-user". Not applicable here.

### Phase 7 — Light automation (optional)
- Add `from-url` skill — given a LinkedIn/Indeed/Upwork URL, fetch the JD with WebFetch and run `tailor-application` against the result. (Some sites block scraping; this is best-effort.)
- Duplicate detection: `tailor-application` reads `applications.csv` and warns if the company + role already appear within the last 30 days.

---

## 11. Building it — step-by-step order

If you're starting from this guide alone in another editor / chat:

1. Create the directory skeleton (section 3). All folders + empty placeholder `_index.md` and `PROJECT-TEMPLATE.md` files.
2. Write `README.md` — quick-start (point at this file).
3. Write `tracker/applications.csv` `connects.csv` `earnings.csv` with header rows only.
4. Write `tracker/README.md` (schemas from section 9).
5. Write `scripts/render.py` + `scripts/requirements.txt`. Install deps.
6. Create the `job-os` skill (overview/help) — easy first one to validate skill loading.
7. Create the `tailor-application` skill — `SKILL.md` with the full workflow, plus all 8 prompts. **This is the biggest file**; aim for it being self-sufficient so a fresh Claude can execute it without external context.
8. Create `master-resume-import`, `approve-baseline`, `render-docx` skills. These complete the Phase-1 happy path.
9. Run `/master-resume-import` with your current resume → populate `profile/master-resume.md`.
10. Add a couple of projects + past proposals manually.
11. End-to-end test: paste a real Upwork JD → `/tailor-application` → review packet → `/approve-baseline generic <output-folder>` → paste a *second* JD → confirm the update path runs.
12. Add `log-application`, `log-connects`, `log-earning`, `pipeline-summary` in any order.
13. Phases 2+ are pure additions — each is one new skill.

Total Phase 1 size: ~12 skills, ~15 supporting Markdown files, ~100 lines of Python. Roughly **half a day** of focused work with Claude Code as your pair.

---

## 12. Skill writing tips (what makes a good SKILL.md)

Skills are triggered by the `description:` field in YAML frontmatter. Best practices:

- **Specific descriptions beat vague ones.** "Tailor a resume to a JD" is OK. "Take a job description (Upwork posting or job ad), produce a tailored resume + cover letter + Upwork proposal, store under outputs/, update tracker — invoke when user pastes a JD or says 'tailor for' / 'apply to' / 'write a proposal'" is better.
- **Make the workflow numbered and explicit.** Claude is good at following ordered steps.
- **Specify file paths exactly.** `outputs/YYYY-MM-DD-<company-slug>-<role-slug>/resume.md` is unambiguous; "the resume file" is not.
- **State hard constraints up front.** "Never invent skills, employers, or metrics not in profile/" should be the first instruction in any generative skill.
- **Tell the skill when NOT to invoke.** "Do not run this if the user is asking about an existing application — use `/interview-prep` or `/follow-up` instead."
- **Pre-load reference files via `Read`.** If your skill needs `region-rules.md`, instruct it to read that file as step 1.

Example skeleton:

```markdown
---
name: tailor-application
description: <one specific sentence>
---

# Tailor Application

## When to invoke
- User pastes a JD or Upwork posting
- User says "tailor for", "apply to", "write a proposal for", or similar

## When NOT to invoke
- User asks about an existing application → use /interview-prep or /follow-up
- User is editing their master resume → use /master-resume-import

## Hard rules (apply to every step)
1. Read profile/master-resume.md, profile/projects/*.md, profile/achievements.md, profile/personal.yaml before generating anything.
2. Never invent skills, employers, dates, or metrics not present in the above.
3. All outputs go under outputs/YYYY-MM-DD-<company-slug>-<role-slug>/. Date is the date you run me, not the JD's posted date.

## Workflow
### Step 1 — Confirm choices
Ask the user (or take from arguments):
- region (generic | uae | europass)
- source_type (upwork | remote-full-time | remote-part-time | direct-employer | linkedin | other)
- artifacts: a subset of {resume, cover-letter, upwork-proposal, linkedin-note, analysis}. Apply these defaults if user doesn't override...
  | source | default artifacts |
  | upwork | upwork-proposal, resume |
  ...

### Step 2 — Create output folder
mkdir -p outputs/{date}-{company-slug}-{role-slug}/
Write the original JD to {folder}/jd.md.

### Step 3 — Analyze the JD
Read prompts/jd-analyzer.md. Run it against the JD. Write output to {folder}/analysis.md.

### Step 4 — Resume (if selected)
If approved/{region}.md exists:
  Read prompts/resume-update.md. Inputs: approved baseline + master + projects + achievements + JD + analysis.
  Mode: update.
Else:
  Read prompts/resume-first-pass.md. Inputs: master + projects + achievements + personal + region rules + JD + analysis.
  Mode: first-pass.
Write to {folder}/resume.md.
Show user a brief summary of changes (or "first pass, please review and run /approve-baseline if happy").

### Step 5 — Cover letter (if selected)
... and so on.

### Step 6 — Render DOCX + PDF
Run: python scripts/render.py {folder}/resume.md
Run: python scripts/render.py {folder}/cover-letter.md (if generated)

### Step 7 — Log to tracker
Append to tracker/applications.csv...

### Step 8 — Summarize for user
Print the output folder path, files generated, next-step suggestions.
```

---

## 13. Compare: skills version vs full-stack version

| Concern | Skills (this guide) | Full-stack (`BUILD_GUIDE.md`) |
|---|---|---|
| Setup | `python -m pip install -r scripts/requirements.txt` | `docker compose up --build` (Postgres + FastAPI + Next.js) |
| LOC for Phase 1 | ~500 (mostly Markdown) | ~3,000 |
| Multi-user | ❌ | ✅ (Phase 6 plugs in) |
| Web UI | ❌ — natural-language CLI inside Claude Code | ✅ |
| Charts / dashboards | ❌ — Markdown summary report | ✅ (basic in P1, full in P4) |
| Prompt editing | ✅ — open the `.md` file | ✅ but redeploy needed |
| Time to first packet | ~30 min after `profile/` is populated | ~2 hours after `docker compose up` |
| Time to share with another person | Not possible without porting | Phase 6 → deploy |
| Risk of "AI tells" leaking into output | Same as full-stack (prompts are the same) | Same |
| State backup | `git commit` the whole project | Postgres dump + storage tarball |

**Recommended path:** build the skills version first. If it stops being enough (e.g., you want to share with friends, or want a non-Claude-Code UI), port the prompts straight into the full-stack version's `services/ai/prompts/` directory — they're already in the right format.

---

## 14. Quick start once built

1. `git clone` or place this folder somewhere.
2. `python -m venv .venv && pip install -r scripts/requirements.txt` (for DOCX/PDF render).
3. Open the folder in Claude Code (`claude` in the terminal).
4. Run `/job-os` to confirm skills loaded. You'll see a list of available commands.
5. Run `/master-resume-import` and paste your current resume.
6. Drop your project descriptions into `profile/projects/` (or run a "convert these notes into project files" prompt with Claude).
7. Drop your past Upwork proposals into `profile/past-proposals/`.
8. Run `/tailor-application` with a real JD. Choose region + source + artifacts. Watch a full packet appear under `outputs/...`.
9. Review `resume.md`. Happy? Run `/approve-baseline generic outputs/<that-folder>`.
10. Run `/tailor-application` again with a different JD → see the update workflow kick in.

---

*This is the complete spec for the skill-based system. Both build guides (`BUILD_GUIDE.md` and `BUILD_GUIDE_SKILLS.md`) are self-contained — pick whichever architecture suits your stage and constraints.*
