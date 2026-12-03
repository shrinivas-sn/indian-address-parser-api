# Decisions Log — Indian Address Parser API

Append-only record of design, architecture, build, and quality-gate decisions.

## 2026-12-03 — Pre-check & Scaffold (Task 3.1)

- **Metadata Re-check:** Queried `https://api.data.gov.in/resource/5c2f62fe-5afa-4119-a499-fec9d604d5bd` on `2026-12-03`; `total: 165627`, `updated_date: 2025-10-03T04:04:14Z` (exact match to research note `165,627` rows, `0%` delta).
- **Privacy & Scope:** No geocoding (`D8`, source has `NA` coordinates); no request body logging anywhere in backend; accuracy measured against 300 non-PII hand-written addresses built from India Post gazetteer terms.

## 2026-12-03 — Design, Identity & Gazetteer Storage Decisions (Task 3.2)

- **Visual Identity ("Postal & Logistics Sorting Ledger"):** Warm unbleached parcel-paper canvas (`#F7F5F0`), clean label cards (`#FFFFFF`), docket wells (`#EDE9E0`), India Post vermilion red primary accent (`#B91C1C`, dark `#991B1B`), dark charcoal-ink body (`#1C1917`), secondary graphite (`#57534E`), and `Public Sans` + `JetBrains Mono`. Distinct from Google Maps Platform (cool blue/white interactive map) and Zylalabs (purple/dark API marketplace). All text/background pairs verified >= 4.5:1 WCAG AA contrast (`#B91C1C` on `#FFFFFF` = 6.47:1; `#1C1917` on `#F7F5F0` = 16.0:1).
- **Gazetteer Schema (`data/pincodes.json` + `data/places.json`):** Deduplicated per 6-digit PIN (`{ state, districts[], offices: [{ name, type, delivery }] }`), excluding `lat/long` (dropped per `D8` & size budget). If `data/pincodes.json` exceeds 15 MB, automatically shards by leading PIN digit into `data/pincodes/<1-9>.json` with transparent reader loading.
- **Privacy Guarantee:** Backend middleware skips logging `req.body` and `req.query.q`; error payloads never echo raw full input strings on unhandled errors and parsed responses contain only structured extracted fields (`house`, `street`, `locality`, `city`, `district`, `state`, `pin`), `confidence`, and `issues`.
- **Accuracy Target (D7):** Measured on 300 non-PII hand-written addresses (`test/fixtures/addresses.labelled.json`): `PIN >= 99%`, `state >= 95%`, `district >= 85%`. If below target after up to 3 rule iterations, publish measured numbers verbatim in `DOCS/ACCURACY.md` and on the portal Guide page.
- **Build Skill:** Executing TDD implementation plan directly in-session (`executing-plans` + `test-driven-development`).
