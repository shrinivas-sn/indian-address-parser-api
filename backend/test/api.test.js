import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createApp } from "../src/app.js";

function withServer(run) {
  return new Promise((resolve, reject) => {
    const { app } = createApp({ rateLimit: false });
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", async () => {
      const addr = server.address();
      const base = `http://127.0.0.1:${addr.port}`;
      try {
        await run(base);
        server.close(resolve);
      } catch (err) {
        server.close(() => reject(err));
      }
    });
  });
}

test("GET /v1/parse rejects queries over 300 characters with 400 and never echoes raw input", async () => {
  await withServer(async (base) => {
    const sentinel = "X_SECRET_LINE_" + "a".repeat(295);
    const res = await fetch(`${base}/v1/parse?q=${encodeURIComponent(sentinel)}`);
    assert.equal(res.status, 400);
    assert.equal(res.headers.get("access-control-allow-origin"), "*");
    const text = await res.text();
    assert.ok(!text.includes(sentinel), "Error response must never echo input address");
    const json = JSON.parse(text);
    assert.equal(json.success, false);
    assert.equal(json.error.code, "INPUT_TOO_LONG");
  });
});

test("POST /v1/parse returns parsed fields without echoing original input key", async () => {
  await withServer(async (base) => {
    const raw = "Flat 12, MG Road, near City Mall, Bengaluru 560001";
    const res = await fetch(`${base}/v1/parse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: raw }),
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("access-control-allow-origin"), "*");
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.data.fields.pin, "560001");
    assert.equal(json.data.fields.state, "KARNATAKA");
    assert.equal(json.data.fields.house, "Flat 12");
    assert.equal("raw" in json.data, false);
    assert.equal("input" in json.data, false);
    assert.equal("address" in json.data, false);
  });
});

test("POST /v1/parse/batch enforces max 100 addresses and <= 64 KB body", async () => {
  await withServer(async (base) => {
    const overBatch = Array.from({ length: 101 }, (_, i) => `Flat ${i + 1}, MG Road, Bengaluru 560001`);
    const res101 = await fetch(`${base}/v1/parse/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addresses: overBatch }),
    });
    assert.equal(res101.status, 400);
    const body101 = await res101.json();
    assert.equal(body101.error.code, "BATCH_LIMIT_EXCEEDED");

    const huge = JSON.stringify({ addresses: ["A".repeat(70000)] });
    const resBig = await fetch(`${base}/v1/parse/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: huge,
    });
    assert.equal(resBig.status, 413);
  });
});

test("POST /v1/validate checks PIN/district/state consistency and /v1/pincode/:pin works", async () => {
  await withServer(async (base) => {
    const valRes = await fetch(`${base}/v1/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: "504273", district: "Kumuram Bheem Asifabad", state: "Telangana" }),
    });
    assert.equal(valRes.status, 200);
    const valJson = await valRes.json();
    assert.equal(valJson.data.pin_exists, true);
    assert.equal(valJson.data.district_matches, true);
    assert.equal(valJson.data.state_matches, true);
    assert.equal(valJson.data.deliverable, true);

    const pinRes = await fetch(`${base}/v1/pincode/504273`);
    assert.equal(pinRes.status, 200);
    const pinJson = await pinRes.json();
    assert.equal(pinJson.data.pin, "504273");
    assert.equal(pinJson.data.state, "TELANGANA");
    assert.ok(pinJson.data.offices.some((o) => o.name === "Kothimir B.O"));

    const badPin = await fetch(`${base}/v1/pincode/000000`);
    assert.equal(badPin.status, 400);
  });
});

test("Known truths and /health metadata match India Post directory facts", async () => {
  await withServer(async (base) => {
    const hRes = await fetch(`${base}/health`);
    assert.equal(hRes.status, 200);
    assert.equal(hRes.headers.get("access-control-allow-origin"), "*");
    const hJson = await hRes.json();
    assert.equal(hJson.success, true);
    assert.ok(hJson.data.unique_pins >= 19000);
    assert.ok(hJson.data.source_rows === 165627);

    const truths = [
      ["504273", "TELANGANA", "KUMURAM BHEEM ASIFABAD"],
      ["560001", "KARNATAKA", "BENGALURU URBAN"],
      ["110001", "DELHI", "NEW DELHI"],
      ["400001", "MAHARASHTRA", "MUMBAI"],
      ["600001", "TAMIL NADU", "CHENNAI"],
    ];
    for (const [pin, st, dist] of truths) {
      const r = await fetch(`${base}/v1/pincode/${pin}`);
      assert.equal(r.status, 200);
      const j = await r.json();
      assert.equal(j.data.state, st);
      assert.ok(j.data.districts.includes(dist));
    }
  });
});
