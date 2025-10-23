from __future__ import annotations

from typing import Any

from app.services.ai.client import complete_json, load_prompt


async def analyze(jd_text: str) -> dict[str, Any]:
    system = load_prompt("jd_analyzer.md")
    return await complete_json(system=system, user=jd_text, model="cheap", temperature=0.1)
