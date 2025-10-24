from __future__ import annotations

import json
import re
from typing import Any

from app.services.ai.client import complete, load_prompt


def _region_rules(region: str) -> str:
    """Pull the matching section from region_rules.md."""
    raw = load_prompt("region_rules.md")
    pattern = rf"# {re.escape(region)}\n(.*?)(?=\n# |\Z)"
    m = re.search(pattern, raw, re.DOTALL)
    return m.group(1).strip() if m else ""


def _fill(template: str, **kwargs: Any) -> str:
    out = template
    for k, v in kwargs.items():
        out = out.replace("{{" + k + "}}", str(v))
    return out


async def first_pass(
    *,
    region: str,
    master_resume: str,
    projects: list[dict],
    achievements: list[dict],
    personal: dict,
    jd_text: str,
    jd_analysis: dict,
) -> str:
    template = load_prompt("resume_first_pass.md")
    system = _fill(
        template,
        REGION=region,
        REGION_RULES=_region_rules(region),
        MASTER_RESUME=master_resume or "(empty)",
        PROJECTS=json.dumps(projects, indent=2),
        ACHIEVEMENTS=json.dumps(achievements, indent=2),
        PERSONAL=json.dumps(personal, indent=2),
        JD=jd_text,
        JD_ANALYSIS=json.dumps(jd_analysis, indent=2),
    )
    return await complete(system=system, user="Generate the resume now.", model="primary")


async def update(
    *,
    region: str,
    approved_baseline: str,
    master_resume: str,
    projects: list[dict],
    achievements: list[dict],
    jd_text: str,
    jd_analysis: dict,
) -> str:
    template = load_prompt("resume_update.md")
    system = _fill(
        template,
        REGION=region,
        REGION_RULES=_region_rules(region),
        APPROVED_BASELINE=approved_baseline,
        MASTER_RESUME=master_resume or "(empty)",
        PROJECTS=json.dumps(projects, indent=2),
        ACHIEVEMENTS=json.dumps(achievements, indent=2),
        JD=jd_text,
        JD_ANALYSIS=json.dumps(jd_analysis, indent=2),
    )
    return await complete(system=system, user="Produce the updated resume now.", model="primary")


async def import_master(pasted_text: str) -> str:
    template = load_prompt("master_resume_import.md")
    system = template.replace("{{INPUT}}", pasted_text)
    return await complete(
        system=system, user="Produce the structured Markdown now.", model="primary", temperature=0.1
    )
