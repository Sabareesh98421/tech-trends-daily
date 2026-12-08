# Verified Daily Tech, AI & Cybersecurity Trends

Automated, zero-AI-dependency pipeline that fetches verified technical news across **32 official primary sources** (AI labs, arXiv, CISA KEV & Advisories, Google Project Zero, Cloudflare, GitHub, AWS, Kubernetes, Linux Kernel, Rust, NVIDIA Developer, Apple ML, official GitHub orgs for xAI/Anthropic/OpenAI/DeepSeek/Meta, and tech leaders' personal blogs), prunes marketing/PR fluff, cross-verifies claims & CVEs across independent domains, and exports a clean single-sheet Excel workbook (`data/latest/verified_tech_trends.xlsx`).

## Files
- `fetch_tech_trends.mjs` — Node.js 18+ fetcher + anti-rumor, anti-marketing/PR, and cross-verification engine (zero npm deps).
- `export_trends_xlsx.py` — Exports a single-sheet Excel workbook (`Verified_Tech_Trends`, 19 columns) using `openpyxl`.
- `daily_runner.mjs` — Standalone daily runner + Apprise/Telegram notifier.
- `data/latest/verified_tech_trends.xlsx` — Latest verified news Excel sheet (`data/YYYY-MM-DD/` holds daily archives).

## Run Locally
```bash
node fetch_tech_trends.mjs
```
