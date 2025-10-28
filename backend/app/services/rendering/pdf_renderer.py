"""Markdown → PDF via WeasyPrint."""
from __future__ import annotations

from pathlib import Path

import markdown as md_lib
from weasyprint import HTML


_CSS = """
@page { size: A4; margin: 1.6cm 1.8cm; }
body { font-family: 'Calibri', 'Helvetica', sans-serif; font-size: 11pt; line-height: 1.4; color: #222; }
h1 { font-size: 20pt; margin: 0 0 4pt 0; }
h2 { font-size: 13pt; margin: 14pt 0 4pt 0; border-bottom: 1px solid #999; padding-bottom: 2pt; }
h3 { font-size: 11pt; margin: 8pt 0 2pt 0; }
h4 { font-size: 10.5pt; margin: 6pt 0 0 0; }
p  { margin: 4pt 0; }
ul { margin: 4pt 0 4pt 18pt; padding: 0; }
li { margin: 2pt 0; }
strong { font-weight: 700; }
em { font-style: italic; }
code { font-family: Consolas, 'Courier New', monospace; background: #f3f3f3; padding: 0 2pt; }
hr { border: 0; border-top: 1px solid #ccc; margin: 8pt 0; }
"""


def markdown_to_pdf(md: str) -> bytes:
    html_body = md_lib.markdown(md, extensions=["extra", "sane_lists"])
    html_doc = f"<html><head><meta charset='utf-8'><style>{_CSS}</style></head><body>{html_body}</body></html>"
    return HTML(string=html_doc).write_pdf()


def render_to_file(md: str, out_path: Path) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(markdown_to_pdf(md))
    return out_path
