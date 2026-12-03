import test from "node:test";
import assert from "node:assert/strict";
import { parseAddress } from "../backend/src/parse/parse.js";
import { validateAddress } from "../backend/src/parse/validate.js";

test("parses representative Bangalore address with city before PIN", () => {
  const res = parseAddress("Flat 12, MG Road, near City Mall, Bengaluru 560001");
  assert.equal(res.fields.pin, "560001");
  assert.equal(res.fields.state, "KARNATAKA");
  assert.equal(res.fields.district, "BENGALURU URBAN");
  assert.equal(res.fields.city, "Bengaluru");
  assert.equal(res.fields.house, "Flat 12");
  assert.ok(res.fields.street && res.fields.street.includes("MG Road"));
  assert.ok(res.confidence.pin >= 0.9);
  assert.ok(Array.isArray(res.issues));
});

test("parses glued city+PIN and minor state spelling typo via edit distance <= 2", () => {
  const res = parseAddress("H.No 4-18, Station Road, Kothimir, Kumuram Bheem Asifabad, Telengana 504273");
  assert.equal(res.fields.pin, "504273");
  assert.equal(res.fields.state, "TELANGANA");
  assert.equal(res.fields.district, "KUMURAM BHEEM ASIFABAD");
  assert.equal(res.fields.locality, "Kothimir B.O");
});

test("parses PIN glued directly to city token without commas", () => {
  const res = parseAddress("Plot 7B Civil Lines Connaught Place New Delhi110001");
  assert.equal(res.fields.pin, "110001");
  assert.equal(res.fields.state, "DELHI");
  assert.equal(res.fields.district, "NEW DELHI");
});

test("parses Latin-script Hindi/regional state spelling (Dilli, Nayi Dilli)", () => {
  const res = parseAddress("B-14, opp. Rail Bhawan, Janpath, Nayi Dilli 110001");
  assert.equal(res.fields.pin, "110001");
  assert.equal(res.fields.state, "DELHI");
  assert.equal(res.fields.district, "NEW DELHI");
});

test("parses Latin-script Kannada spelling (Karantaka / Bengalur)", () => {
  const res = parseAddress("Door No 8, Temple Street, Malleswaram, Bengalur, Karantaka 560003");
  assert.equal(res.fields.pin, "560003");
  assert.equal(res.fields.state, "KARNATAKA");
  assert.equal(res.fields.district, "BENGALURU URBAN");
  assert.equal(res.fields.locality, "Malleswaram S.O");
});

test("parses address without PIN using gazetteer district and state match", () => {
  const res = parseAddress("Shop 5, Bazar Road, behind Bus Stand, Mysuru, Karnataka");
  assert.equal(res.fields.pin, null);
  assert.equal(res.fields.state, "KARNATAKA");
  assert.equal(res.fields.district, "MYSURU");
});

test("parses address with Delivery office and PIN- -prefix", () => {
  const res = parseAddress("22/4A, Park Street, Baghbazar, Kolkata, West Bengal PIN-700003");
  assert.equal(res.fields.pin, "700003");
  assert.equal(res.fields.state, "WEST BENGAL");
  assert.equal(res.fields.district, "KOLKATA");
  assert.equal(res.fields.locality, "Baghbazar SO");
});

test("flags mismatched state vs PIN in issues", () => {
  const res = parseAddress("Flat 2, Nehru Road, Mylapore, Chennai, Maharashtra 600004");
  assert.equal(res.fields.pin, "600004");
  assert.ok(res.issues.length > 0, "Expected mismatch issue when Maharashtra paired with Chennai PIN 600004");
});

test("validateAddress confirms Kothimir PIN 504273 delivery and matches", () => {
  const v = validateAddress({
    pin: "504273",
    district: "Kumuram Bheem Asifabad",
    state: "Telangana",
  });
  assert.equal(v.pin_exists, true);
  assert.equal(v.district_matches, true);
  assert.equal(v.state_matches, true);
  assert.equal(v.deliverable, true);
  assert.deepEqual(v.suggestions, []);
});

test("validateAddress detects district/state mismatch and suggests valid district/state", () => {
  const v = validateAddress({
    pin: "560001",
    district: "Pune",
    state: "Maharashtra",
  });
  assert.equal(v.pin_exists, true);
  assert.equal(v.district_matches, false);
  assert.equal(v.state_matches, false);
  assert.equal(v.deliverable, true);
  assert.ok(v.suggestions.length >= 1);
  assert.equal(v.suggestions[0].state, "KARNATAKA");
});
