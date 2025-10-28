"""Minimal Markdown → DOCX renderer using python-docx.

Supports: H1-H4, paragraphs, bullets, bold/italic/inline-code runs, horizontal rules.
Good enough for resumes and cover letters. Region-specific styling is driven by the
input Markdown content (produced by region-aware prompts), not by per-region templates.
"""
from __future__ import annotations

import re
from io import BytesIO
from pathlib import Path

from docx import Document
from docx.enum.text import WD_PARAGRAPH_ALIGNMENT
from docx.shared import Pt


_BOLD = re.compile(r"\*\*(.+?)\*\*")
_ITALIC = re.compile(r"(?<!\*)\*([^*]+)\*(?!\*)")
_CODE = re.compile(r"`([^`]+)`")


def _add_runs(paragraph, text: str) -> None:
    """Naively parse **bold**, *italic*, `code` inline markup."""
    # Tokenize: split on bold first, then italic, then code, preserving markers.
    # Simpler: walk the string with a regex that matches any of them in order.
    pattern = re.compile(r"(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)")
    parts = pattern.split(text)
    for part in parts:
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            run = paragraph.add_run(part[2:-2])
            run.bold = True
        elif part.startswith("*") and part.endswith("*") and len(part) > 2:
            run = paragraph.add_run(part[1:-1])
            run.italic = True
        elif part.startswith("`") and part.endswith("`"):
            run = paragraph.add_run(part[1:-1])
            run.font.name = "Consolas"
        else:
            paragraph.add_run(part)


def markdown_to_docx(md: str) -> bytes:
    doc = Document()

    # Tighten default style
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)

    lines = md.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].rstrip()

        if not line.strip():
            i += 1
            continue

        # Horizontal rule
        if line.strip() in {"---", "***", "___"}:
            doc.add_paragraph("_" * 30).alignment = WD_PARAGRAPH_ALIGNMENT.CENTER
            i += 1
            continue

        # Headings
        m = re.match(r"^(#{1,4})\s+(.*)$", line)
        if m:
            level = len(m.group(1))
            heading = doc.add_heading(level=min(level, 4))
            _add_runs(heading, m.group(2).strip())
            i += 1
            continue

        # Bullet list (consecutive lines starting with - or *)
        if re.match(r"^\s*[-*]\s+", line):
            while i < len(lines) and re.match(r"^\s*[-*]\s+", lines[i].rstrip()):
                bullet_text = re.sub(r"^\s*[-*]\s+", "", lines[i].rstrip())
                p = doc.add_paragraph(style="List Bullet")
                _add_runs(p, bullet_text)
                i += 1
            continue

        # Numbered list
        if re.match(r"^\s*\d+\.\s+", line):
            while i < len(lines) and re.match(r"^\s*\d+\.\s+", lines[i].rstrip()):
                item = re.sub(r"^\s*\d+\.\s+", "", lines[i].rstrip())
                p = doc.add_paragraph(style="List Number")
                _add_runs(p, item)
                i += 1
            continue

        # Plain paragraph
        p = doc.add_paragraph()
        _add_runs(p, line)
        i += 1

    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def render_to_file(md: str, out_path: Path) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(markdown_to_docx(md))
    return out_path
