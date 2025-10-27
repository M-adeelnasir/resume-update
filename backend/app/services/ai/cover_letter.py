from __future__ import annotations

import json
from typing import Any

from app.services.ai.client import complete, load_prompt


async def generate(
    *,
    master_resume: str,
    projects: list[dict],
    jd_text: str,
    jd_analysis: dict[str, Any],
) -> str:
    template = load_prompt("cover_letter.md")
    system = (
        template.replace("{{MASTER_RESUME}}", master_resume or "(empty)")
        .replace("{{PROJECTS}}", json.dumps(projects, indent=2))
        .replace("{{JD}}", jd_text)
        .replace("{{JD_ANALYSIS}}", json.dumps(jd_analysis, indent=2))
    )
    return await complete(system=system, user="Write the cover letter now.", model="primary")
