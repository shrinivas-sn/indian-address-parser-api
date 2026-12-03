# Decisions Log — Indian Address Parser API

Append-only record of design, architecture, build, and quality-gate decisions.

## 2026-12-03 — Pre-check & Scaffold (Task 3.1)

- **Metadata Re-check:** Queried `https://api.data.gov.in/resource/5c2f62fe-5afa-4119-a499-fec9d604d5bd` on `2026-12-03`; `total: 165627`, `updated_date: 2025-10-03T04:04:14Z` (exact match to research note `165,627` rows, `0%` delta).
- **Privacy & Scope:** No geocoding (`D8`, source has `NA` coordinates); no request body logging anywhere in backend; accuracy measured against 300 non-PII hand-written addresses built from India Post gazetteer terms.
