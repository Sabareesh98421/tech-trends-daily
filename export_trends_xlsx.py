#!/usr/bin/env python3
"""Build a single-sheet Excel workbook (Verified_Tech_Trends) strictly from script-extracted source data (zero AI, zero generic fallbacks)."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from urllib.parse import urlparse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

HEADER_FONT = Font(bold=True, color="FFFFFF")
HEADER_FILL = PatternFill("solid", fgColor="1F4E78")
LINK_FONT = Font(color="0563C1", underline="single")

COLS = [
    "published_date", "category", "source", "domain",
    "title", "summary", "problem_statement", "affected_entity",
    "claims_detected", "cross_verification_status", "corroborating_sources",
    "community_score", "url", "fetched_at",
]
WRAP_COLS = {"title", "summary", "problem_statement"}


def extract_problem_sentence(summary: str) -> str:
    clean = summary.replace("Announce Type: new Abstract:", "").strip()
    if not clean:
        return ""
    sentences = [s.strip() for s in clean.replace("\n", " ").split(". ") if len(s.strip()) > 25]
    problem_kws = (
        "solve", "address", "reduc", "eliminat", "prevent", "bottleneck",
        "challeng", "mitigat", "vulnerab", "allows an", "fails to", "without",
    )
    for s in sentences:
        if any(k in s.lower() for k in problem_kws):
            return (s if s.endswith(".") else s + ".")[:280]
    return ""


def extract_affected_entity(title: str, source: str) -> str:
    if title.startswith("CVE-") and ":" in title:
        return title.split(":", 1)[1].split("—", 1)[0].strip()
    if "GitHub" in source and "/" in title and ":" in title:
        return title.split(":", 1)[0].strip()
    return ""


def build_workbook(data_dir: Path) -> Path:
    items = json.loads((data_dir / "verified_tech_trends.json").read_text(encoding="utf-8"))
    assert items, "No verified trends found to export"

    wb = Workbook()
    ws = wb.active
    ws.title = "Verified_Tech_Trends"
    ws.append(COLS)
    for cell in ws[1]:
        cell.font = HEADER_FONT
        cell.fill = HEADER_FILL

    widths = [len(c) for c in COLS]
    url_idx = COLS.index("url") + 1

    for idx, it in enumerate(items, start=1):
        pub = str(it.get("published_at") or "")
        url = str(it.get("url") or "")
        title_str = str(it.get("title") or "")
        source_str = str(it.get("source") or "")
        summary = str(it.get("summary") or "").strip()
        claims = str(it.get("claims_detected") or "")
        corr = str(it.get("corroborating_sources") or "")

        row_vals = [
            pub[:10] if len(pub) >= 10 else "",
            str(it.get("category") or ""),
            source_str,
            (urlparse(url).hostname or "").replace("www.", ""),
            title_str,
            summary,
            extract_problem_sentence(summary),
            extract_affected_entity(title_str, source_str),
            "" if claims == "None" else claims,
            str(it.get("cross_verification_status") or ""),
            "" if corr.startswith("None") else corr,
            int(it.get("community_score") or 0),
            url,
            str(it.get("fetched_at") or "")[:19].replace("T", " "),
        ]
        ws.append(row_vals)
        r_num = idx + 1
        for c_idx, (col, v) in enumerate(zip(COLS, row_vals), start=1):
            cell = ws.cell(r_num, c_idx)
            if col in WRAP_COLS:
                cell.alignment = Alignment(wrap_text=True, vertical="top")
                widths[c_idx - 1] = max(widths[c_idx - 1], 56)
            else:
                widths[c_idx - 1] = min(44, max(widths[c_idx - 1], len(str(v))))
            if c_idx == url_idx and url.startswith("http"):
                cell.hyperlink = url
                cell.font = LINK_FONT

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    for idx, w in enumerate(widths, start=1):
        ws.column_dimensions[ws.cell(1, idx).column_letter].width = w + 3

    out_path = data_dir / "verified_tech_trends.xlsx"
    wb.save(out_path)
    return out_path


def main() -> None:
    targets = [Path(a) for a in sys.argv[1:]] or [Path(__file__).resolve().parent / "data" / "latest"]
    for d in targets:
        out = build_workbook(d)
        print(f"[OK] Built pure script-extracted Excel -> {out}")


if __name__ == "__main__":
    main()
