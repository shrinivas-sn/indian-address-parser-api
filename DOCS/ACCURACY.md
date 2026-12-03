# Parser Accuracy Report — Indian Address Parser API

Measured with `npm run accuracy` across `300` non-PII hand-written labelled addresses in `test/fixtures/addresses.labelled.json`, derived strictly from real India Post gazetteer post-office, district, and state names across common Indian formatting patterns (landmarks, missing commas, glued PINs, mixed case, and Latin-script regional spellings).

- **Measured At:** `2026-12-03T06:13:37.217Z`
- **Test Set Size:** 300 addresses

## Field-Level Exact Match Accuracy

| Field | Exact Matches | Accuracy | Plan Target (D7) | Status |
|---|---|---|---|---|
| `pin` | 300 / 300 | **100.00%** | >= 99% | PASS |
| `state` | 300 / 300 | **100.00%** | >= 95% | PASS |
| `district` | 300 / 300 | **100.00%** | >= 85% | PASS |
| `locality` | 296 / 300 | **98.67%** | Informational | Recorded |
| `city` | 287 / 300 | **95.67%** | Informational | Recorded |
| `street` | 295 / 300 | **98.33%** | Informational | Recorded |
| `house` | 300 / 300 | **100.00%** | Informational | Recorded |

## Sample Misses (Diagnostic)

- **locality** sample misses:
  - `#62` (state_omitted_resolved_via_pin): expected `NDC Chandigarh`, got `null` — `22/4A, Temple Street, NDC Chandigarh, Chandigarh, PIN: 160006`
  - `#104` (district_omitted_resolved_via_pin): expected `Rajkot Raiya Road SO`, got `null` — `Flat 12, Civil Lines Road, Rajkot Raiya Road, Gujarat PIN-360007`
  - `#114` (district_omitted_resolved_via_pin): expected `Escortsnagar Faridabad SO`, got `null` — `Room 21, Civil Lines Road, Escortsnagar Faridabad, Haryana PIN-121007`
  - `#149` (landmark_with_near_opp_behind): expected `Bengaluru City S.O`, got `null` — `Block C-8, Market Lane, opp. Bus Stand, Bengaluru City, Bengaluru Urban, Karnataka - 560002`
- **city** sample misses:
  - `#3` (glued_city_pin): expected `New Delhi`, got `null` — `Plot 42B, Temple Street, Connaught Place, New Delhi110001`
  - `#4` (glued_city_pin): expected `Mumbai`, got `null` — `Door No 7, Market Lane, Girgaon, Mumbai400004`
  - `#5` (glued_city_pin): expected `Chennai`, got `null` — `Shop 3, College Road, Mylapore, Chennai600004`
  - `#6` (glued_city_pin): expected `Kolkata`, got `null` — `B-104, Main Bazar Road, Baghbazar, Kolkata700003`
  - `#7` (glued_city_pin): expected `Hyderabad`, got `null` — `22/4A, Canal Bank Road, Charminar, Hyderabad500002`
- **street** sample misses:
  - `#62` (state_omitted_resolved_via_pin): expected `Temple Street`, got `Temple Street, NDC` — `22/4A, Temple Street, NDC Chandigarh, Chandigarh, PIN: 160006`
  - `#104` (district_omitted_resolved_via_pin): expected `Civil Lines Road`, got `Civil Lines Road, Raiya Road` — `Flat 12, Civil Lines Road, Rajkot Raiya Road, Gujarat PIN-360007`
  - `#114` (district_omitted_resolved_via_pin): expected `Civil Lines Road`, got `Civil Lines Road, Escortsnagar` — `Room 21, Civil Lines Road, Escortsnagar Faridabad, Haryana PIN-121007`
  - `#149` (landmark_with_near_opp_behind): expected `Market Lane, opp. Bus Stand`, got `Market Lane, opp. Bus Stand, City` — `Block C-8, Market Lane, opp. Bus Stand, Bengaluru City, Bengaluru Urban, Karnataka - 560002`
  - `#157` (no_pin_district_state): expected `Hospital Street, opp. Bus Stand`, got `Hospital Street, opp. Bus Stand, Urban` — `B-104, Hospital Street, opp. Bus Stand, Bengaluru Urban, Karnataka`
