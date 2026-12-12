# Indian Address Parser API

Free, keyless REST API for parsing free-text Indian postal addresses and validating PIN codes, districts, states, and Post Office delivery status against the official India Post All India Pincode Directory (`data.gov.in` GODL resource `5c2f62fe-5afa-4119-a499-fec9d604d5bd`).

Status: prod-audit-passed (awaiting owner deploy)

## Endpoints

- `GET /` and `GET /health` — Service metadata, gazetteer coverage, and measured accuracy summary
- `GET /v1/parse?q=` — Parse a single free-text Indian address (max 300 characters)
- `POST /v1/parse` — Parse a single address supplied as JSON `{ "address": "..." }`
- `POST /v1/parse/batch` — Parse up to 100 addresses per request (JSON body ≤ 64 KB)
- `POST /v1/validate` — Validate `{ pin, district, state }` consistency and delivery status
- `GET /v1/pincode/:pin` — Support lookup returning state, districts, and post offices for a 6-digit PIN

Privacy note: The API never logs request bodies or input address strings.

## Licence

- Code: MIT (`LICENSE`)
- Reference Data: India Post "All India Pincode Directory till last month" via [data.gov.in](https://data.gov.in/resource/all-india-pincode-directory-till-last-month) under Government Open Data License – India (GODL).

<!-- identity:start -->
## Built by

Built and maintained by [Shrinivas Nemagoudar](https://www.shrinivasn.com/) ([GitHub](https://github.com/shrinivas-sn)). Why this API exists, and how to report a bug, a data error or a feature request: [About page](https://indian-address-parser-api.vercel.app/about).
More free India data APIs by Shrinivas Nemagoudar: [23 more on the About page](https://indian-address-parser-api.vercel.app/about#more-apis).
<!-- identity:end -->
