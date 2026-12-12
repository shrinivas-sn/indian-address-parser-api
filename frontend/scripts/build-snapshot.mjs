import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getGazetteer } from '../../backend/src/parse/gazetteer.js';
import { parseAddress } from '../../backend/src/parse/parse.js';
import { validateAddress } from '../../backend/src/parse/validate.js';
import { evaluateAccuracy } from '../../scripts/measure-accuracy.js';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(frontendDir, 'src', 'generated', 'snapshot.json');

const gaz = getGazetteer();
const accuracy = evaluateAccuracy();

const SAMPLE_ADDRESSES = [
  'Flat 12, MG Road, near City Mall, Bengaluru 560001',
  'H.No 4-18, Station Road, Kothimir, Kumuram Bheem Asifabad, Telengana 504273',
  'Plot 7B Civil Lines Connaught Place New Delhi110001',
  '22/4A, Park Street, Baghbazar, Kolkata, West Bengal PIN-700003',
];

const sampleParses = SAMPLE_ADDRESSES.map((input) => ({
  sample: input,
  parsed: parseAddress(input),
}));

const samplePins = ['504273', '560001', '110001', '400001', '600001'].map((pin) => {
  const entry = gaz.pincodes[pin];
  return {
    pin,
    state: entry.state,
    districts: entry.districts,
    office_count: entry.offices.length,
    sample_office: entry.offices[0]?.name || null,
    deliverable: entry.offices.some((o) => String(o.delivery || '').toLowerCase() === 'delivery'),
  };
});

const sampleValidation = validateAddress({
  pin: '504273',
  district: 'Kumuram Bheem Asifabad',
  state: 'Telangana',
});

const payload = {
  generatedAt: new Date().toISOString(),
  meta: gaz.places.meta,
  accuracy: accuracy.summary,
  sampleParses,
  samplePins,
  sampleValidation,
};

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(payload, null, 2), 'utf8');

const lookupExamples = ['560001', '110001', '400001', '600001', '700001', '500001'].map((pin) => {
  const entry = gaz.pincodes[pin];
  const deliverable = entry.offices.some((o) => String(o.delivery || '').toLowerCase() === 'delivery');
  return {
    pin,
    state: entry.state,
    districts: entry.districts,
    deliverable,
    offices: entry.offices,
  };
});

fs.writeFileSync(
  path.join(frontendDir, 'src', 'generated', 'pincode-lookup.json'),
  JSON.stringify(
    {
      meta: gaz.places.meta,
      example: lookupExamples[0],
      presets: lookupExamples,
    },
    null,
    2,
  ),
  'utf8',
);

console.log(
  `[snapshot] Wrote ${gaz.places.meta.unique_pins} PINs, PIN accuracy ${accuracy.summary.pin.pct}%`
);
