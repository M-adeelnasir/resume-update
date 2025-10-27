from __future__ import annotations

import json
from typing import Any

from app.services.ai.client import complete, load_prompt


def _format_voice_examples(past_proposals: list[dict]) -> str:
    """Format up to 3 past proposals as labeled style examples."""
    if not past_proposals:
        return "(no past proposals yet — use a confident, concise, professional voice)"
    parts = []
    for i, p in enumerate(past_proposals[:3], start=1):
        title = p.get("title") or f"Proposal {i}"
        outcome = p.get("outcome") or "unknown"
        text = p.get("proposal_text", "")
        parts.append(f"### Example {i} — {title} (outcome: {outcome})\n{text}\n")
    return "\n".join(parts)


async def generate(
    *,
    master_resume: str,
    projects: list[dict],
    past_proposals: list[dict],
    jd_text: str,
    jd_analysis: dict[str, Any],
) -> str:
    template = load_prompt("upwork_proposal.md")
    system = (
        template.replace("{{MASTER_RESUME}}", master_resume or "(empty)")
        .replace("{{PROJECTS}}", json.dumps(projects, indent=2))
        .replace("{{VOICE_EXAMPLES}}", _format_voice_examples(past_proposals))
        .replace("{{JD}}", jd_text)
        .replace("{{JD_ANALYSIS}}", json.dumps(jd_analysis, indent=2))
    )
    return await complete(system=system, user="Write the proposal now.", model="primary")
