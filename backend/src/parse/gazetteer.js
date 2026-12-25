import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const dataDir = path.join(rootDir, "data");

export function normalizeToken(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[.,;:()\[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanOfficeStem(name) {
  return String(name || "")
    .replace(/\s+(?:G\.?P\.?O\.?|H\.?O\.?|S\.?O\.?|B\.?O\.?|P\.?O\.?|NDSO)\b\.?/gi, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function levenshtein(a, b, maxDist = Infinity) {
  if (a === b) return 0;
  const alen = a.length;
  const blen = b.length;
  if (Math.abs(alen - blen) > maxDist) return maxDist + 1;
  const prev = new Array(blen + 1);
  const curr = new Array(blen + 1);
  for (let j = 0; j <= blen; j++) prev[j] = j;
  for (let i = 1; i <= alen; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= blen; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    for (let j = 0; j <= blen; j++) prev[j] = curr[j];
  }
  return prev[blen];
}

export const STATE_ALIASES = new Map([
  ["telengana", "TELANGANA"],
  ["dilli", "DELHI"],
  ["nayi dilli", "DELHI"],
  ["nct of delhi", "DELHI"],
  ["karantaka", "KARNATAKA"],
  ["karnatak", "KARNATAKA"],
  ["maharashtr", "MAHARASHTRA"],
  ["tamilnadu", "TAMIL NADU"],
  ["andra pradesh", "ANDHRA PRADESH"],
  ["rajastan", "RAJASTHAN"],
  ["gujrat", "GUJARAT"],
  ["panjab", "PUNJAB"],
  ["bihaar", "BIHAR"],
  ["uttara khand", "UTTARAKHAND"],
  ["uttaranchal", "UTTARAKHAND"],
  ["paschim bangal", "WEST BENGAL"],
  ["west bangal", "WEST BENGAL"],
  ["orissa", "ODISHA"],
  ["pondicherry", "PUDUCHERRY"],
  ["jammu & kashmir", "JAMMU AND KASHMIR"],
  ["j & k", "JAMMU AND KASHMIR"],
  ["andaman & nicobar islands", "ANDAMAN AND NICOBAR ISLANDS"],
  ["andaman and nicobar", "ANDAMAN AND NICOBAR ISLANDS"],
  ["dadra and nagar haveli and daman and diu", "THE DADRA AND NAGAR HAVELI AND DAMAN AND DIU"],
  ["daman and diu", "THE DADRA AND NAGAR HAVELI AND DAMAN AND DIU"],
  ["dadra and nagar haveli", "THE DADRA AND NAGAR HAVELI AND DAMAN AND DIU"],
]);

export const CITY_ALIASES = [
  { pattern: "new delhi", city: "New Delhi", district: "NEW DELHI", state: "DELHI" },
  { pattern: "nayi dilli", city: "New Delhi", district: "NEW DELHI", state: "DELHI" },
  { pattern: "bengaluru", city: "Bengaluru", district: "BENGALURU URBAN", state: "KARNATAKA" },
  { pattern: "bengalur", city: "Bengaluru", district: "BENGALURU URBAN", state: "KARNATAKA" },
  { pattern: "bangalore", city: "Bengaluru", district: "BENGALURU URBAN", state: "KARNATAKA" },
  { pattern: "mumbai", city: "Mumbai", district: "MUMBAI", state: "MAHARASHTRA" },
  { pattern: "bombay", city: "Mumbai", district: "MUMBAI", state: "MAHARASHTRA" },
  { pattern: "chennai", city: "Chennai", district: "CHENNAI", state: "TAMIL NADU" },
  { pattern: "madras", city: "Chennai", district: "CHENNAI", state: "TAMIL NADU" },
  { pattern: "kolkata", city: "Kolkata", district: "KOLKATA", state: "WEST BENGAL" },
  { pattern: "calcutta", city: "Kolkata", district: "KOLKATA", state: "WEST BENGAL" },
  { pattern: "hyderabad", city: "Hyderabad", district: "HYDERABAD", state: "TELANGANA" },
];

export const DISTRICT_ALIASES = new Map([
  ["bangalore urban", "BENGALURU URBAN"],
  ["bangalore", "BENGALURU URBAN"],
  ["bangalore rural", "BENGALURU RURAL"],
  ["gurgaon", "GURUGRAM"],
  ["mysore", "MYSURU"],
  ["pondicherry", "PONDICHERRY"],
  ["allahabad", "PRAYAGRAJ"],
  ["belgaum", "BELAGAVI"],
]);

let cached = null;

export function getGazetteer() {
  if (cached) return cached;

  const shardDir = path.join(dataDir, "pincodes");
  if (!fs.existsSync(shardDir)) {
    throw new Error("Gazetteer data missing: run `npm run ingest` first");
  }
  // One file per first two PIN digits, read on first use: parsing all of them cost
  // most of the cold start, and a request only needs the PINs it names.
  const shards = new Map();
  const pincode = (pin) => {
    const prefix = String(pin).slice(0, 2);
    if (!/^[1-9][0-9]$/.test(prefix)) return null;
    if (!shards.has(prefix)) {
      const file = path.join(shardDir, `${prefix}.json`);
      shards.set(prefix, fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {});
    }
    return shards.get(prefix)[pin] ?? null;
  };

  const places = JSON.parse(fs.readFileSync(path.join(dataDir, "places.json"), "utf8"));
  const stateNames = Object.keys(places.states)
    .filter((s) => s !== "na")
    .sort((a, b) => b.split(" ").length - a.split(" ").length || b.length - a.length);
  const districtNames = Object.keys(places.districts)
    .filter((d) => d !== "na")
    .sort((a, b) => b.split(" ").length - a.split(" ").length || b.length - a.length);

  cached = {
    pincode,
    places,
    stateNames,
    districtNames,
    maxStateWords: Math.max(...stateNames.map((s) => s.split(" ").length)),
    maxDistrictWords: Math.max(...districtNames.map((d) => d.split(" ").length)),
  };
  return cached;
}
