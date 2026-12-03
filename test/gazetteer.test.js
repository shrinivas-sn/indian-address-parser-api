import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(rootDir, "data");

function loadAllPincodes() {
  const singlePath = path.join(dataDir, "pincodes.json");
  if (fs.existsSync(singlePath)) {
    const stat = fs.statSync(singlePath);
    assert.ok(stat.size < 15 * 1024 * 1024, `pincodes.json too large: ${stat.size} bytes`);
    return JSON.parse(fs.readFileSync(singlePath, "utf8"));
  }
  const shardDir = path.join(dataDir, "pincodes");
  assert.ok(fs.existsSync(shardDir), "Expected data/pincodes.json or data/pincodes/<d>.json");
  const merged = {};
  for (const file of fs.readdirSync(shardDir).filter((f) => f.endsWith(".json"))) {
    const stat = fs.statSync(path.join(shardDir, file));
    assert.ok(stat.size < 15 * 1024 * 1024, `${file} too large: ${stat.size} bytes`);
    Object.assign(merged, JSON.parse(fs.readFileSync(path.join(shardDir, file), "utf8")));
  }
  return merged;
}

test("gazetteer contains valid 6-digit India PINs and known post office 504273", () => {
  const pincodes = loadAllPincodes();
  const keys = Object.keys(pincodes);
  assert.ok(keys.length > 15000, `Expected >15,000 unique PINs, got ${keys.length}`);

  for (const pin of keys) {
    assert.match(pin, /^[1-9][0-9]{5}$/, `Invalid PIN key: ${pin}`);
    const entry = pincodes[pin];
    assert.ok(typeof entry.state === "string" && entry.state.length > 0, `Missing state on ${pin}`);
    assert.ok(Array.isArray(entry.districts) && entry.districts.length >= 1, `Missing districts on ${pin}`);
    assert.ok(Array.isArray(entry.offices) && entry.offices.length >= 1, `Missing offices on ${pin}`);
  }

  const kothimir = pincodes["504273"];
  assert.ok(kothimir, "Expected PIN 504273 to exist");
  assert.equal(kothimir.state, "TELANGANA");
  assert.ok(
    kothimir.districts.includes("KUMURAM BHEEM ASIFABAD"),
    `Expected KUMURAM BHEEM ASIFABAD in ${JSON.stringify(kothimir.districts)}`
  );
  assert.ok(
    kothimir.offices.some((o) => o.name === "Kothimir B.O"),
    `Expected Kothimir B.O in ${JSON.stringify(kothimir.offices)}`
  );
});

test("places.json maps normalized districts and states to PIN arrays", () => {
  const placesPath = path.join(dataDir, "places.json");
  assert.ok(fs.existsSync(placesPath), "Expected data/places.json");
  const places = JSON.parse(fs.readFileSync(placesPath, "utf8"));
  assert.ok(places.states && Object.keys(places.states).length >= 30);
  assert.ok(places.districts && Object.keys(places.districts).length >= 650);
  assert.ok(Array.isArray(places.districts["kumuram bheem asifabad"]));
  assert.ok(places.districts["kumuram bheem asifabad"].includes("504273"));
  assert.ok(Array.isArray(places.states["telangana"]));
  assert.ok(places.states["telangana"].includes("504273"));
});
