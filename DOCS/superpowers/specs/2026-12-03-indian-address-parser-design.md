# Design Spec: Indian Address Parser API

**Date:** 2026-12-03  
**Status:** Design approved  
**Research:** [DOCS/RESEARCH.md](../DOCS/RESEARCH.md)

## Overview

A free, keyless Node 22 + Express 5 REST API and prerendered React/Vite portal that parses unstructured Indian postal addresses into structured fields (`house`, `street`, `locality`, `city`, `district`, `state`, `pin`) and validates PIN/district/state consistency and delivery availability against the official India Post All India Pincode Directory (`data.gov.in` GODL resource `5c2f62fe-5afa-4119-a499-fec9d604d5bd`, `165,627` rows, `updated_date 2025-10-03`).

## Architecture & Data

1. **Gazetteer (`ingest/build-gazetteer.js`):**
   - Pages through `5c2f62fe-5afa-4119-a499-fec9d604d5bd` via `DATA_GOV_API_KEY`.
   - Builds `data/pincodes.json` (keys `^[1-9][0-9]{5}$`, values `{ state, districts[], offices: [{ name, type, delivery }] }`) — or shards by leading digit (`data/pincodes/<d>.json`) if uncompressed size exceeds 15 MB.
   - Builds `data/places.json` mapping normalized state and district tokens (plus canonical transliteration aliases such as Bengaluru/Bangalore, Karnataka/Karantaka transliterations, Dilli/Delhi, etc.) to `{ states, districts }` and PIN lists.
   - Writes row counts, `updated_date`, and SHA-256 digests into `DOCS/DATA-NOTES.md`.
2. **Parser & Validator (`backend/src/parse/{parse.js,validate.js}`):**
   - `parse(text)`: normalizes whitespace/punctuation, extracts 6-digit Indian PIN (`^[1-9][0-9]{5}$`) even when glued to city tokens (`Bengaluru560001`), resolves state (canonical + Latin-script Hindi/Kannada variants + edit distance <= 2), resolves district (preferring the PIN's gazetteer district/state when valid, falling back to normalized gazetteer token match / edit distance <= 2), extracts city/locality from PIN post offices (stripping `B.O`/`S.O`/`H.O` suffixes during token match), detects landmark phrases (`near`, `opp.`, `behind`, `beside`), splits remaining leading tokens into `house` and `street`, and emits `{ fields, confidence, issues }`.
   - `validate({ pin, district, state })`: returns `{ pin_exists, district_matches, state_matches, deliverable, suggestions[] }`.
3. **Endpoints:**
   - `GET /`, `GET /health`
   - `GET /v1/parse?q=` (max 300 chars) & `POST /v1/parse` (`{ address }` / `{ q }`)
   - `POST /v1/parse/batch` (`{ addresses: [...] }`, max 100 items, JSON body <= 64 KB)
   - `POST /v1/validate` (`{ pin, district, state }`)
   - `GET /v1/pincode/:pin`
4. **Accuracy & Portal:**
   - `npm run accuracy` evaluates `parse()` across 300 non-PII hand-written labelled addresses (`test/fixtures/addresses.labelled.json`) and generates `DOCS/ACCURACY.md` (`D7` targets: `PIN >= 99%`, `state >= 95%`, `district >= 85%`).
   - Portal (`frontend/`) uses the "Postal & Logistics Sorting Ledger" design (`#F7F5F0` canvas, `#B91C1C` vermilion accent, `#1C1917` charcoal ink) with `/`, `/docs`, `/playground`, `/guides` (including the published accuracy table from `DOCS/ACCURACY.md`), `/status`, `/about`, plus `/llms.txt`, `/openapi.json`, `/sitemap.xml`, `/robots.txt`.
