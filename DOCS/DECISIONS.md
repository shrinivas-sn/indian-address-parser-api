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

## 2026-12-03 — Quality Gates & Verification Audit (Task 3.4)

- **no-ai-slop attempt 1:** PASS — "Postal & Logistics Sorting Ledger" palette (`#F7F5F0` canvas, `#1C1917` charcoal ink, `#B91C1C` vermilion accent, `#EDE9E0` well), semantic layout, zero gradients/glassmorphism/boilerplate hero copy, 0px overflow on desktop and mobile.
- **no-ai-slop-writing attempt 1:** PASS — Plain engineering prose grounded in India Post dataset numbers (`165,627` rows, `19,586` PINs) and `DOCS/ACCURACY.md` measurements, honest geocoding/privacy boundaries, zero AI filler clichés.
- **security-review attempt 1:** PASS — Restricted `/v1/validate` parameter normalization strictly to primitives (`string | number`), zero request-body logging or input reflection on 400/413/500 errors, `express.json({ limit: "64kb" })`, `x-powered-by` disabled, security headers set (`nosniff`, `DENY`, `strict-origin-when-cross-origin`), `q <= 300`, batch `<= 100`.
- **prod-bug-auditor attempt 1:** PASS (scorecard >= 4/5 across all 8 dimensions; caught and fixed `NA` state/district row pollution in `ingest/build-gazetteer.js`, fixed multi-word district/office token slicing order in `backend/src/parse/parse.js`, and fixed `site-url.mjs` origin fallback).
- **Pipeline & Browser Verification:**
  - `npm run verify`: PASS (`17/17` unit/gazetteer/parser/API tests, `300/300` PIN `100.00%`, `state` `100.00%`, `district` `100.00%`, `locality` `98.67%`, `city` `95.67%`, `street` `98.33%`, `house` `100.00%`, `2/2` SSR tests, `2/2` dist tests, `verify:seo` `0 errors, 0 warnings`).
  - `real-data-gate.js`: PASS (`0 finding(s)`).
  - `manifest.js validate`: `valid: api.json`.
  - `sync-identity.js --check`: `OK 1 projects`.
  - Offline probes (`portal-routing-config`, `no-localhost-source`, `license-file`, `guide-claims`): all PASS.
  - Playwright Edge (`1280x800` desktop + `390x844` mobile across `/, /playground, /docs, /about, /guides, /status`): `0` console errors, `0` page errors, `0px` horizontal overflow, Playground live query returned `744`-byte `success: true` JSON.

### Live Parity Check — 3 Non-First PINs Side by Side (Parsed PIN -> Gazetteer -> Raw `data.gov.in` Row)

| PIN | Parsed Fields (`POST /v1/parse`) | Gazetteer (`data/pincodes.json`) | Live `data.gov.in` Row (`5c2f62fe`) |
|---|---|---|---|
| `504273` | `H.No 4-18`, `Station Road`, `Kothimir B.O`, `KUMURAM BHEEM ASIFABAD`, `TELANGANA`, `504273` | `state: TELANGANA`, `districts: [KUMURAM BHEEM ASIFABAD, MANCHERIAL]`, `office_count: 14`, `first_office: Kothimir B.O` | `pincode: "504273"`, `statename: "TELANGANA"`, `district: "MANCHERIAL" / "KUMURAM BHEEM ASIFABAD"`, `officename: "Mallidi B.O" / "Kothimir B.O"` |
| `560003` | `Door No 8`, `Temple Street`, `Malleswaram S.O`, `city: Bengaluru`, `BENGALURU URBAN`, `KARNATAKA`, `560003` | `state: KARNATAKA`, `districts: [BENGALURU URBAN]`, `office_count: 4`, `first_office: Swimming Pool Extn S.O` | `pincode: "560003"`, `statename: "KARNATAKA"`, `district: "BENGALURU URBAN"`, `officename: "Swimming Pool Extn S.O"` |
| `700003` | `22/4A`, `Park Street`, `Baghbazar SO`, `KOLKATA`, `WEST BENGAL`, `700003` | `state: WEST BENGAL`, `districts: [KOLKATA]`, `office_count: 3`, `first_office: Amrita Bazar Patrika SO` | `pincode: "700003"`, `statename: "WEST BENGAL"`, `district: "KOLKATA"`, `officename: "Amrita Bazar Patrika SO"` |
