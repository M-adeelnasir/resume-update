"""Thin wrapper around the OpenAI SDK so the rest of the app stays driver-agnostic."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Literal

from openai import AsyncOpenAI

from app.core.config import settings

_client: AsyncOpenAI | None = None

PROMPTS_DIR = Path(__file__).parent / "prompts"


def get_client() -> AsyncOpenAI:
    global _client
    if _client is None:
        kwargs: dict[str, Any] = {"api_key": settings.OPENAI_API_KEY}
        if settings.OPENAI_BASE_URL:
            kwargs["base_url"] = settings.OPENAI_BASE_URL
        _client = AsyncOpenAI(**kwargs)
    return _client


def load_prompt(name: str) -> str:
    path = PROMPTS_DIR / name
    return path.read_text(encoding="utf-8")


async def complete(
    *,
    system: str,
    user: str,
    model: Literal["primary", "cheap"] = "primary",
    json_mode: bool = False,
    temperature: float = 0.4,
) -> str:
    """Single-shot completion. Returns assistant message text."""
    client = get_client()
    model_id = settings.LLM_MODEL if model == "primary" else settings.cheap_model
    kwargs: dict[str, Any] = {
        "model": model_id,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "temperature": temperature,
    }
    if json_mode:
        kwargs["response_format"] = {"type": "json_object"}

    resp = await client.chat.completions.create(**kwargs)
    return resp.choices[0].message.content or ""


async def complete_json(
    *,
    system: str,
    user: str,
    model: Literal["primary", "cheap"] = "primary",
    temperature: float = 0.2,
) -> dict[str, Any]:
    raw = await complete(
        system=system, user=user, model=model, json_mode=True, temperature=temperature
    )
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"error": "non-json response", "raw": raw}
