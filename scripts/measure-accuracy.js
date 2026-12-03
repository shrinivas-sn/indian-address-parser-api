import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseAddress } from "../backend/src/parse/parse.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixturePath = path.join(rootDir, "test", "fixtures", "addresses.labelled.json");
const outPath = path.join(rootDir, "DOCS", "ACCURACY.md");

const FIELDS = ["pin", "state", "district", "locality", "city", "street", "house"];
const TARGETS = { pin: 99, state: 95, district: 85 };

export function evaluateAccuracy() {
  const dataset = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
  const totals = Object.fromEntries(FIELDS.map((f) => [f, { correct: 0, total: dataset.length, misses: [] }]));

  for (const row of dataset) {
    const res = parseAddress(row.raw);
    for (const f of FIELDS) {
      const exp = row.expected[f] ?? null;
      const got = res.fields[f] ?? null;
      if (got === exp) {
        totals[f].correct += 1;
      } else if (totals[f].misses.length < 5) {
        totals[f].misses.push({ id: row.id, pattern: row.pattern, expected: exp, got, raw: row.raw });
      }
    }
  }

  const summary = {};
  for (const f of FIELDS) {
    const pct = Number(((totals[f].correct / totals[f].total) * 100).toFixed(2));
    summary[f] = { correct: totals[f].correct, total: totals[f].total, pct, misses: totals[f].misses };
  }

  return { count: dataset.length, summary };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { count, summary } = evaluateAccuracy();
  const rows = FIELDS.map((f) => {
    const s = summary[f];
    const target = TARGETS[f] ? `>= ${TARGETS[f]}%` : "Informational";
    const status = TARGETS[f] ? (s.pct >= TARGETS[f] ? "PASS" : "BELOW TARGET") : "Recorded";
    return `| \`${f}\` | ${s.correct} / ${s.total} | **${s.pct.toFixed(2)}%** | ${target} | ${status} |`;
  }).join("\n");

  const missNotes = FIELDS.filter((f) => summary[f].misses.length > 0)
    .map((f) => {
      const items = summary[f].misses
        .map((m) => `  - \`#${m.id}\` (${m.pattern}): expected \`${m.expected}\`, got \`${m.got}\` — \`${m.raw}\``)
        .join("\n");
      return `- **${f}** sample misses:\n${items}`;
    })
    .join("\n");

  const md = `# Parser Accuracy Report — Indian Address Parser API

Measured with \`npm run accuracy\` across \`${count}\` non-PII hand-written labelled addresses in \`test/fixtures/addresses.labelled.json\`, derived strictly from real India Post gazetteer post-office, district, and state names across common Indian formatting patterns (landmarks, missing commas, glued PINs, mixed case, and Latin-script regional spellings).

- **Measured At:** \`${new Date().toISOString().slice(0, 10)}\`
- **Test Set Size:** ${count} addresses

## Field-Level Exact Match Accuracy

| Field | Exact Matches | Accuracy | Plan Target (D7) | Status |
|---|---|---|---|---|
${rows}

${missNotes ? `## Sample Misses (Diagnostic)\n\n${missNotes}\n` : "## Sample Misses\n\nNone (100% exact match across all fields).\n"}`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, md, "utf8");

  console.log(`[accuracy] Evaluated ${count} labelled addresses:`);
  for (const f of FIELDS) {
    const s = summary[f];
    console.log(`  ${f.padEnd(10)} ${s.correct}/${s.total} (${s.pct.toFixed(2)}%)`);
  }
}
