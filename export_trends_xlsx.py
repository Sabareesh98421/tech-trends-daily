#!/usr/bin/env python3
"""Build a single-sheet Excel workbook (Verified_Tech_Trends) from verified_tech_trends.json."""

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
    "trend_id", "published_date", "published_month", "category", "sub_topic",
    "what_is_affected", "impact_score", "impact_tier",
    "verification_status", "cross_verification_status", "corroborating_sources", "claims_detected",
    "source", "domain", "title", "problem_it_solves", "what_is_new_and_how_it_works",
    "community_score", "url", "fetched_at",
]
WRAP_COLS = {"title", "problem_it_solves", "what_is_new_and_how_it_works"}


def impact_tier(score: int) -> str:
    if score >= 85:
        return "Breakthrough / Critical"
    if score >= 70:
        return "High"
    return "Notable"


def sub_topic(title: str, summary: str) -> str:
    text = f"{title} {summary}".lower()
    checks = [
        ("Post-Quantum Cryptography", ("post-quantum", "quantum", "cryptograph")),
        ("Agentic AI & Tools", ("agent", "tool retrieval", "mid-conversation")),
        ("Zero-Day / Active Exploit (CVE)", ("cve-", "zero-day", "exploit", "kev")),
        ("LLM Reasoning & Models", ("llm", "reasoning", "open-weight", "model", "diffusion")),
        ("Cloud & Kubernetes", ("kubernetes", "cloudflare", "cloud", "azure", "node swap")),
        ("AppSec & Secrets", ("secret", "authorization", "authentication", "injection", "disclosure")),
        ("Dev & Languages", ("rust", "github", "open-source", "kernel", "compiler")),
    ]
    for label, kws in checks:
        if any(k in text for k in kws):
            return label
    return "General Tech"


def infer_problem_solved(title: str, summary: str) -> str:
    clean = summary.replace("Announce Type: new Abstract:", "").strip()
    if not clean:
        return title
    sentences = [s.strip() for s in clean.replace("\n", " ").split(". ") if len(s.strip()) > 25]
    problem_kws = (
        "solve", "address", "reduc", "eliminat", "prevent", "enabl", "improv",
        "allow", "overcom", "bottleneck", "challeng", "without", "mitigat",
        "protect", "faster", "latency", "memory", "cost", "scale", "secure",
    )
    for s in sentences:
        if any(k in s.lower() for k in problem_kws):
            return (s if s.endswith(".") else s + ".")[:280]
    first = sentences[0] if sentences else clean[:260]
    return (first if first.endswith(".") else first + ".")[:280]


def infer_affected(title: str, source: str, category: str) -> str:
    if ":" in title and title.startswith("CVE-"):
        part = title.split(":", 1)[1].split("—", 1)[0].strip()
        if part:
            return part
    if "/" in title and "GitHub" in source:
        return title.split(":", 1)[0].strip()
    return f"{source.split('(')[0].strip()} / {category}"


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
        score = int(it.get("impact_score") or 0)
        summary = str(it.get("summary") or "").strip()
        title_str = str(it.get("title", ""))
        source_str = str(it.get("source", ""))
        cat_str = str(it.get("category", ""))
        row_vals = [
            f"TRD-{idx:03d}",
            pub[:10] if len(pub) >= 10 else "",
            pub[:7] if len(pub) >= 7 else "",
            cat_str,
            sub_topic(title_str, summary),
            infer_affected(title_str, source_str, cat_str),
            score,
            impact_tier(score),
            it.get("verification_status", ""),
            it.get("cross_verification_status", ""),
            it.get("corroborating_sources", ""),
            it.get("claims_detected", ""),
            source_str,
            (urlparse(url).hostname or "").replace("www.", ""),
            title_str,
            infer_problem_solved(title_str, summary),
            summary,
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
        print(f"[OK] Built single-sheet Excel -> {out}")


if __name__ == "__main__":
    main()
