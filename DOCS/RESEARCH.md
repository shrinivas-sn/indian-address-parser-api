# Candidate: Indian Address Parser & Validator API

Validated 2026-12-03 by `api-idea-scout`. The row was queued 2026-12-01 from `docs/SCOUT-PROPOSAL.md` and is updated in place. Area: algorithmic/utility, with a small official reference table.

## Idea

A keyless API that takes a free-text Indian address and returns its structured parts: house or building, street, locality, post office, city, district, state, PIN. It also checks consistency: does this PIN exist, does it belong to the stated district and state, and does it deliver? Where they conflict it suggests the closest valid match.

**Named user:** an Indian e-commerce or logistics developer cleaning checkout addresses before cash-on-delivery dispatch, or a CRM import cleaning messy address columns. Existing tools: Google Maps Address Validation has an India model, but it is a paid, keyed Maps API ([announcement](https://mapsplatform.google.com/resources/blog/announcing-address-validation-api-with-machine-learning-for-india/)). Zylalabs "Indian Address to Pin Code" is a paid marketplace listing. `bharataddress` is an offline Python library (4 stars, MIT). Demand evidence beyond these is thin: no dated forum request was found.

## Data source

- **Reference table:** data.gov.in "All India Pincode Directory till last month", resource `5c2f62fe-5afa-4119-a499-fec9d604d5bd`. India Post data under GODL. 165,627 post-office rows; `updated_date 2025-10-03`.
- **Optional join:** LGD codes, from the pipeline's own `lgd-admin-hierarchy-api` data.

### Three real records (fetched 2026-12-03)

| officename | pincode | officetype | delivery | district | state |
|---|---|---|---|---|---|
| Kothimir B.O | 504273 | BO | Delivery | KUMURAM BHEEM ASIFABAD | TELANGANA |
| Papanpet B.O | 504299 | BO | Delivery | KUMURAM BHEEM ASIFABAD | TELANGANA |
| Kukuda B.O | 504299 | BO | Delivery | KUMURAM BHEEM ASIFABAD | TELANGANA |

(latitude/longitude are `NA` for some rows, so it cannot be geocoded reliably.)

## License findings

GODL via data.gov.in, the same basis as the other data.gov.in builds → pass.

## Duplication check

- A PIN lookup alone is well served (api.postalpincode.in and others). That is why `research/pincode-post-office.md` was rejected. This candidate does not offer lookup as its product: it parses and validates.
- No free, keyless, hosted parser or validator was found. The alternatives are Google (paid, keyed), Zylalabs (paid), and libraries only (`bharataddress`, libpostal, `AddressFormatterAPI`).
- **Result:** pass for parse + validate. A lookup-only endpoint would add nothing.

## Update cadence

Unconfirmed. The resource is titled "till last month", but `updated_date` is 2025-10-03, more than a year old. A monthly cron that checks `updated_date` and re-ingests only on change is enough. Parsing itself has no cadence.

## Scope sketch (v1)

1. `POST /v1/parse` (also `GET ?q=`): returns the structured parts with a confidence score per field.
2. `POST /v1/validate`: PIN, district and state consistency, and the delivery flag.
3. `GET /v1/pincode/:pin`: a support endpoint only.
4. `POST /v1/parse/batch`: up to 100 addresses.
5. `/health`.

Risk: parser accuracy is the whole product. v1 must ship with a labelled test set of at least 300 real-shaped addresses written by hand. No personal data: build them from post-office names and common patterns, never from scraped real addresses. It must also report measured field accuracy, not claim it.

## Scorecard

| # | Criterion | Result |
|---|---|---|
| 1 | Source & licence | pass (GODL) |
| 2 | Not well served | pass (no free hosted parser) |
| 3 | Cadence | unconfirmed (reference data a year old) |
| 4 | Buildable v1 | pass, accuracy risk noted |
| 5 | Awesome-list fit | pass |
| 6 | Demand (proposal) | unconfirmed: no dated request found |
| 7 | Value over file | pass (parsing + validation) |

## Verdict: go (ranked third: weakest demand evidence, highest accuracy risk)
