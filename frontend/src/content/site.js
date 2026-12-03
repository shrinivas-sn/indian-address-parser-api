export const SITE_NAME = 'Indian Address Parser API';
export const DEFAULT_SITE_URL = 'https://indian-address-parser-api.vercel.app';
export const DISPLAY_UPDATED = '2026-12-03';
export const SOURCE_LABEL = 'India Post All India Pincode Directory (GODL)';
export const PRIVACY_NOTE =
  'Stateless parsing and validation: request bodies and address inputs are never logged or stored. This API does not provide geocoding or latitude/longitude coordinates.';

export const ROUTE_CATALOG = [
  { method: 'GET', path: '/v1/parse?q=', summary: 'Parse one free-text Indian address (max 300 chars)' },
  { method: 'POST', path: '/v1/parse', summary: 'Parse one Indian address sent as JSON { "address": "..." }' },
  { method: 'POST', path: '/v1/parse/batch', summary: 'Parse up to 100 addresses per request (JSON body <= 64 KB)' },
  { method: 'POST', path: '/v1/validate', summary: 'Validate PIN, district, state match and delivery status' },
  { method: 'GET', path: '/v1/pincode/:pin', summary: 'Return state, districts, and post offices for one PIN' },
  { method: 'GET', path: '/health', summary: 'Gazetteer counts and service status' },
];
