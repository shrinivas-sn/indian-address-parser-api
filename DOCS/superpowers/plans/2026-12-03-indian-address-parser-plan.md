# Implementation Plan: Indian Address Parser API

**Date:** 2026-12-03  
**Design Spec:** [2026-12-03-indian-address-parser-design.md](../specs/2026-12-03-indian-address-parser-design.md)

## Tasks

1. **Task 3.2 — PIN Gazetteer (`ingest/build-gazetteer.js`, `data/pincodes*`, `data/places.json`):**
   - Write `test/gazetteer.test.js` first verifying PIN `504273` (`Kothimir B.O`, `KUMURAM BHEEM ASIFABAD`, `TELANGANA`) and strict `^[1-9][0-9]{5}$` key constraints + size limit.
   - Fetch all `165,627` rows of `5c2f62fe-5afa-4119-a499-fec9d604d5bd` and build compact gazetteer files + `DOCS/DATA-NOTES.md` (with SHA-256 & row count) + `.github/workflows/refresh-gazetteer.yml` (`cron: '41 5 3 * *'`, PR-based updates).
2. **Task 3.3 — 300-Address Labelled Set, Parser & Accuracy (`backend/src/parse/`):**
   - Write `test/parse.test.js` first (10 representative cases incl. `"Flat 12, MG Road, near City Mall, Bengaluru 560001"`).
   - Hand-author 300 non-PII addresses in `test/fixtures/addresses.labelled.json` derived from gazetteer office/district/state names and common structural patterns.
   - Implement `parse.js`, `validate.js`, and `scripts/measure-accuracy.js` (`npm run accuracy` -> `DOCS/ACCURACY.md`), iterating rules up to 3 rounds if below `PIN >= 99%`, `state >= 95%`, `district >= 85%`.
3. **Task 3.4 — Express API, SSG Portal & Quality Gates:**
   - Write `backend/test/api.test.js` first (`q > 300` -> `400`, `batch > 100` -> `400`, `> 64 KB` -> `413/400`, zero body logging/echoing, CORS `*`, >=5 known truths).
   - Implement `backend/src/{app.js,index.js}`, `api/index.js`, `backend/openapi.v1.json`, `vercel.json`, and `frontend/*` SSG portal + `/about` + `sync-identity`.
   - Run `npm run verify`, `npm run accuracy`, `real-data-gate.js`, `manifest.js validate`, `sync-identity.js --check`, offline probes, Playwright Edge (`1280x800` & `390x844`), and 3 side-by-side raw-row parity checks.
