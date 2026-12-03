export const GUIDES = [
  {
    id: 'measured-parser-accuracy-benchmark',
    title: 'Measured Parser Accuracy Across 300 Non-PII Labelled Addresses',
    seoTitle: 'Parser Accuracy Benchmark — Indian Address Parser API',
    summary:
      'Field-level accuracy from DOCS/ACCURACY.md across 300 labelled Indian addresses with glued PINs, landmarks, and spelling variants.',
    date: '2026-12-03',
    readTime: '4 min read',
    sections: [
      {
        heading: 'Exact match benchmark on 300 hand-written non-PII addresses',
        paragraphs: [
          'Every release of Indian Address Parser API runs npm run accuracy against test/fixtures/addresses.labelled.json — 300 non-PII addresses built from India Post gazetteer post-office, district, and state names with landmarks, missing commas, glued city-PIN tokens, mixed case, and Latin-script regional spellings.',
          'Measured results recorded in DOCS/ACCURACY.md: pin 300/300 (100.00%, target >= 99%), state 300/300 (100.00%, target >= 95%), district 300/300 (100.00%, target >= 85%), locality 296/300 (98.67%), city 287/300 (95.67%), street 295/300 (98.33%), house 300/300 (100.00%).',
        ],
        code: `curl -s "https://indian-address-parser-api.vercel.app/v1/parse?q=Flat%2012%2C%20MG%20Road%2C%20near%20City%20Mall%2C%20Bengaluru%20560001"`,
        responseSnippet: `{
  "success": true,
  "data": {
    "fields": {
      "house": "Flat 12",
      "street": "MG Road, near City Mall",
      "locality": null,
      "city": "Bengaluru",
      "district": "BENGALURU URBAN",
      "state": "KARNATAKA",
      "pin": "560001"
    },
    "confidence": {
      "house": 0.92,
      "street": 0.88,
      "locality": 0,
      "city": 1,
      "district": 0.96,
      "state": 0.96,
      "pin": 1
    },
    "issues": []
  }
}`,
      },
      {
        heading: 'How rule priority avoids slicing multi-word districts and offices',
        paragraphs: [
          'When a valid 6-digit PIN is detected, the parser matches that PINs own gazetteer districts and post office stems (with B.O/S.O/H.O suffix normalization) before running general state or city scans. This prevents places like North Goa or Narmada Nagar from being split by single-word state or district tokens.',
          'This API intentionally does not provide geocoding or latitude/longitude coordinates because coordinate fields contain NA entries in the underlying India Post directory.',
        ],
      },
    ],
  },
  {
    id: 'validating-pin-district-state-and-batch-checkout',
    title: 'Validating PIN Consistency and Batch Parsing Checkout Addresses',
    seoTitle: 'PIN Validation & Batch Guide — Indian Address Parser API',
    summary:
      'Check PIN existence, delivery office status, district/state conflicts, and clean up to 100 checkout or CRM addresses per API call without request logging.',
    date: '2026-12-03',
    readTime: '3 min read',
    sections: [
      {
        heading: 'Pre-dispatch consistency checks with POST /v1/validate',
        paragraphs: [
          'Before printing a cash-on-delivery shipping label, send the extracted pin, district, and state to POST /v1/validate to confirm pin_exists, district_matches, state_matches, and whether at least one post office under that PIN marks delivery: Delivery.',
          'If a customer selects Maharashtra with PIN 560001, the validator returns suggestions naming KARNATAKA and BENGALURU URBAN alongside the matching sample post office.',
        ],
        code: `curl -s -X POST "https://indian-address-parser-api.vercel.app/v1/validate" -H "Content-Type: application/json" -d '{"pin":"504273","district":"Kumuram Bheem Asifabad","state":"Telangana"}'`,
        responseSnippet: `{
  "success": true,
  "data": {
    "pin": "504273",
    "pin_exists": true,
    "district_matches": true,
    "state_matches": true,
    "deliverable": true,
    "suggestions": []
  }
}`,
      },
      {
        heading: 'Batch limits and stateless address privacy',
        paragraphs: [
          'POST /v1/parse/batch accepts up to 100 strings per call with a 300-character limit per address and a strict 64 KB JSON body ceiling.',
          'For caller privacy, the Express backend disables request-body logging and never echoes unparsed input text back in HTTP 400 validation errors.',
        ],
        code: `curl -s "https://indian-address-parser-api.vercel.app/v1/pincode/504273"`,
      },
    ],
  },
  {
    id: 'looking-up-india-post-delivery-offices-by-pin',
    title: 'Looking Up Delivery Post Offices and Districts by 6-Digit PIN',
    seoTitle: 'PIN Post Office Lookup Guide — Indian Address Parser API',
    summary:
      'Retrieve state, districts, and branch delivery status from 19,586 unique Indian PINs with GET /v1/pincode/:pin.',
    date: '2026-12-03',
    readTime: '3 min read',
    sections: [
      {
        heading: 'Checking branch delivery capability',
        paragraphs: [
          'Call GET /v1/pincode/:pin to inspect all post offices linked to a 6-digit PIN along with office type (BO, SO, HO) and whether the PIN supports mail delivery.',
          'Remember that this API offers only branch delivery metadata from the India Post directory and does not confirm live doorstep delivery or provide latitude/longitude coordinates.',
        ],
        code: `curl -s "https://indian-address-parser-api.vercel.app/v1/pincode/560001"`,
      },
      {
        heading: 'Handling multi-district PIN codes cleanly',
        paragraphs: [
          'Some Indian PIN codes span adjacent district boundaries (for instance PIN 504273 maps to both KUMURAM BHEEM ASIFABAD and MANCHERIAL in TELANGANA).',
          'Both /v1/pincode/:pin and /v1/validate evaluate against the full districts[] array so boundary addresses do not trigger false mismatch alerts.',
        ],
        code: `curl -s "https://indian-address-parser-api.vercel.app/v1/validate?pin=504273&district=Kumuram%20Bheem%20Asifabad&state=Telangana"`,
      },
    ],
  },
];
