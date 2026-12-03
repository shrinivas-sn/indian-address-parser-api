import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";

export const RESOURCE_ID = "5c2f62fe-5afa-4119-a499-fec9d604d5bd";
export const BASE_URL = `https://api.data.gov.in/resource/${RESOURCE_ID}`;
export const MAX_SINGLE_BYTES = 15 * 1024 * 1024;
const PAGE_SIZE = 1000;
const CONCURRENCY = 2;
const PACE_MS = 300;

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(rootDir, "data");
const docsDir = path.join(rootDir, "DOCS");

function normalizePlace(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function normalizeUpper(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

async function fetchJsonWithRetry(url, fetchImpl = fetch, retries = 8, headers = undefined) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(30000) });
      if (!res.ok) {
        const retryAfter = Number(res.headers?.get?.("retry-after") || 0);
        const err = new Error(`HTTP ${res.status} from data.gov.in`);
        err.status = res.status;
        err.retryAfterMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 0;
        throw err;
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        const baseWait = err.status === 429 ? 10000 * attempt : 1500 * attempt;
        await new Promise((r) => setTimeout(r, Math.max(baseWait, err.retryAfterMs || 0)));
      }
    }
  }
  throw lastErr;
}

function readExistingUpdatedDate() {
  const notesPath = path.join(docsDir, "DATA-NOTES.md");
  if (!fs.existsSync(notesPath)) return null;
  const content = fs.readFileSync(notesPath, "utf8");
  const match = content.match(/updated_date\*{0,2}:\*{0,2}\s*`([^`]+)`/);
  return match ? match[1] : null;
}

export function buildGazetteerFromRecords(records, meta = {}) {
  const pincodes = {};
  const statePins = new Map();
  const districtPins = new Map();
  let keptRows = 0;
  let skippedInvalidPin = 0;

  for (const row of records) {
    const pin = String(row.pincode ?? "").trim();
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      skippedInvalidPin += 1;
      continue;
    }

    const state = normalizeUpper(row.statename);
    const district = normalizeUpper(row.district);
    const name = String(row.officename ?? "").trim();
    const type = String(row.officetype ?? "").trim();
    const delivery = String(row.delivery ?? "").trim();

    if (!state || !district || !name) continue;
    keptRows += 1;

    if (!pincodes[pin]) {
      pincodes[pin] = {
        state,
        districts: [district],
        offices: [{ name, type, delivery }],
      };
    } else {
      const entry = pincodes[pin];
      if (entry.state === "NA" && state !== "NA") {
        entry.state = state;
      }
      if (district !== "NA") {
        const naIdx = entry.districts.indexOf("NA");
        if (naIdx !== -1) entry.districts.splice(naIdx, 1);
        if (!entry.districts.includes(district)) entry.districts.push(district);
      } else if (entry.districts.length === 0) {
        entry.districts.push("NA");
      }
      const dup = entry.offices.some(
        (o) => o.name === name && o.type === type && o.delivery === delivery
      );
      if (!dup) entry.offices.push({ name, type, delivery });
    }

    if (state !== "NA") {
      const normState = normalizePlace(state);
      if (!statePins.has(normState)) statePins.set(normState, new Set());
      statePins.get(normState).add(pin);
    }

    if (district !== "NA") {
      const normDistrict = normalizePlace(district);
      if (!districtPins.has(normDistrict)) districtPins.set(normDistrict, new Set());
      districtPins.get(normDistrict).add(pin);
    }
  }

  const states = {};
  for (const k of [...statePins.keys()].sort()) {
    states[k] = [...statePins.get(k)].sort();
  }
  const districts = {};
  for (const k of [...districtPins.keys()].sort()) {
    districts[k] = [...districtPins.get(k)].sort();
  }

  return {
    pincodes,
    places: {
      meta: {
        resource_id: RESOURCE_ID,
        updated_date: meta.updated_date || null,
        fetched_at: new Date().toISOString(),
        total_rows: keptRows,
        skipped_invalid_pin: skippedInvalidPin,
        unique_pins: Object.keys(pincodes).length,
        unique_states: Object.keys(states).length,
        unique_districts: Object.keys(districts).length,
      },
      states,
      districts,
    },
  };
}

export async function runIngest({ ifChanged = false } = {}) {
  const apiKey = process.env.DATA_GOV_API_KEY;
  if (!apiKey) {
    throw new Error("DATA_GOV_API_KEY environment variable is required");
  }
  const relayUrl = (process.env.DATA_GOV_RELAY_URL || "").trim();
  const relaySecret = (process.env.INGEST_RELAY_SECRET || "").trim();
  const relayHeaders = relayUrl
    ? {
        "x-data-gov-api-key": apiKey,
        ...(relaySecret ? { authorization: `Bearer ${relaySecret}` } : {}),
      }
    : undefined;
  const pageUrl = (limit, offset) =>
    relayUrl
      ? `${relayUrl}?resource=${RESOURCE_ID}&offset=${offset}&limit=${limit}`
      : `${BASE_URL}?api-key=${encodeURIComponent(apiKey)}&format=json&limit=${limit}&offset=${offset}`;

  const probe = await fetchJsonWithRetry(pageUrl(1, 0), fetch, 8, relayHeaders);
  const total = Number(probe.total || 0);
  const updatedDate = String(probe.updated_date || "").trim();

  if (ifChanged) {
    const existing = readExistingUpdatedDate();
    if (existing && existing === updatedDate) {
      console.log(`[ingest] updated_date unchanged (${updatedDate}); skipping rebuild.`);
      return { skipped: true, updatedDate, total };
    }
  }

  const offsets = [];
  for (let off = 0; off < total; off += PAGE_SIZE) {
    offsets.push(off);
  }

  console.log(`[ingest] Fetching ${total} rows across ${offsets.length} pages (limit=${PAGE_SIZE})...`);
  const allRecords = new Array(total);
  let cursor = 0;

  async function worker() {
    while (cursor < offsets.length) {
      const idx = cursor++;
      const off = offsets[idx];
      const json = await fetchJsonWithRetry(pageUrl(PAGE_SIZE, off), fetch, 8, relayHeaders);
      const batch = Array.isArray(json.records) ? json.records : [];
      for (let i = 0; i < batch.length; i++) {
        allRecords[off + i] = batch[i];
      }
      if ((idx + 1) % 25 === 0 || idx + 1 === offsets.length) {
        console.log(`[ingest] Page ${idx + 1}/${offsets.length} (offset ${off})`);
      }
      await new Promise((r) => setTimeout(r, PACE_MS));
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const cleanRecords = allRecords.filter(Boolean);
  if (cleanRecords.length !== total) {
    throw new Error(`Expected ${total} records, fetched ${cleanRecords.length}`);
  }

  const { pincodes, places } = buildGazetteerFromRecords(cleanRecords, { updated_date: updatedDate });
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(docsDir, { recursive: true });

  const singlePath = path.join(dataDir, "pincodes.json");
  const shardDir = path.join(dataDir, "pincodes");
  const pincodesBuf = Buffer.from(JSON.stringify(pincodes), "utf8");
  const writtenFiles = [];

  if (pincodesBuf.length <= MAX_SINGLE_BYTES) {
    if (fs.existsSync(shardDir)) fs.rmSync(shardDir, { recursive: true, force: true });
    fs.writeFileSync(singlePath, pincodesBuf);
    writtenFiles.push({
      file: "data/pincodes.json",
      bytes: pincodesBuf.length,
      sha256: sha256(pincodesBuf),
    });
  } else {
    if (fs.existsSync(singlePath)) fs.unlinkSync(singlePath);
    fs.mkdirSync(shardDir, { recursive: true });
    const shards = {};
    for (const [pin, entry] of Object.entries(pincodes)) {
      const d = pin[0];
      if (!shards[d]) shards[d] = {};
      shards[d][pin] = entry;
    }
    for (const d of Object.keys(shards).sort()) {
      const buf = Buffer.from(JSON.stringify(shards[d]), "utf8");
      const shardPath = path.join(shardDir, `${d}.json`);
      fs.writeFileSync(shardPath, buf);
      writtenFiles.push({
        file: `data/pincodes/${d}.json`,
        bytes: buf.length,
        sha256: sha256(buf),
      });
    }
  }

  const placesPath = path.join(dataDir, "places.json");
  const placesBuf = Buffer.from(JSON.stringify(places), "utf8");
  fs.writeFileSync(placesPath, placesBuf);
  writtenFiles.push({
    file: "data/places.json",
    bytes: placesBuf.length,
    sha256: sha256(placesBuf),
  });

  const fileRows = writtenFiles
    .map((f) => `| \`${f.file}\` | ${f.bytes.toLocaleString("en-US")} | \`${f.sha256}\` |`)
    .join("\n");

  const notes = `# Data Notes — Indian Address Parser API

- **Source:** India Post "All India Pincode Directory till last month" via [data.gov.in](https://data.gov.in/resource/all-india-pincode-directory-till-last-month) (resource \`${RESOURCE_ID}\`)
- **Licence:** Government Open Data License – India (GODL)
- **Fetched At:** \`${new Date().toISOString()}\`
- **Upstream updated_date:** \`${updatedDate}\`
- **Upstream Total Rows:** ${total.toLocaleString("en-US")}
- **Valid Retained Rows:** ${places.meta.total_rows.toLocaleString("en-US")} (skipped invalid PIN rows: ${places.meta.skipped_invalid_pin})
- **Unique 6-digit PINs:** ${places.meta.unique_pins.toLocaleString("en-US")}
- **Unique States/UTs:** ${places.meta.unique_states}
- **Unique Districts:** ${places.meta.unique_districts}

## Committed Gazetteer Artifacts

| File | Bytes | SHA-256 |
|---|---|---|
${fileRows}
`;

  fs.writeFileSync(path.join(docsDir, "DATA-NOTES.md"), notes, "utf8");
  console.log(
    `[ingest] Done: ${places.meta.unique_pins} unique PINs from ${places.meta.total_rows} rows; files: ${writtenFiles.map((f) => `${f.file} (${f.bytes}B)`).join(", ")}`
  );
  return { skipped: false, meta: places.meta, writtenFiles };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const ifChanged = process.argv.includes("--if-changed");
  runIngest({ ifChanged }).catch((err) => {
    console.error("[ingest] FAILED:", err);
    process.exit(1);
  });
}
