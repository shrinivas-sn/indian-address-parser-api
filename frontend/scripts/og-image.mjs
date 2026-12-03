import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const snap = JSON.parse(fs.readFileSync(path.join(frontendDir, 'src', 'generated', 'snapshot.json'), 'utf8'));
const publicDir = path.join(frontendDir, 'public');
const outPng = path.join(publicDir, 'og-image.png');
const tempHtml = path.join(publicDir, '.og-image-render.html');

const chromeCandidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

const browser = chromeCandidates.find((p) => fs.existsSync(p));
if (!browser) {
  throw new Error(`No headless Chrome/Edge binary found in: ${chromeCandidates.join(', ')}`);
}

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: 1200px;
        height: 630px;
        overflow: hidden;
        background: #F7F5F0;
        color: #1C1917;
        font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      }
      .frame {
        width: 1200px;
        height: 630px;
        padding: 48px 58px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        border-top: 10px solid #B91C1C;
      }
      .badge {
        display: inline-block;
        padding: 8px 16px;
        border-radius: 999px;
        background: #EDE9E0;
        color: #B91C1C;
        font-weight: 700;
        font-size: 18px;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        margin-bottom: 22px;
      }
      h1 { font-size: 56px; line-height: 1.08; margin-bottom: 18px; letter-spacing: -0.02em; }
      p { font-size: 25px; line-height: 1.4; color: #57534E; max-width: 960px; }
      .stats {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 20px;
      }
      .stat {
        background: #FFFFFF;
        border: 1px solid #D6D3CD;
        border-radius: 12px;
        padding: 20px 24px;
      }
      .stat strong { display: block; font-size: 36px; color: #B91C1C; }
      .stat span { font-size: 17px; color: #57534E; }
      .foot { font-size: 18px; color: #57534E; display: flex; justify-content: space-between; }
    </style>
  </head>
  <body>
    <div class="frame">
      <div>
        <div class="badge">Free Keyless India Post REST API · GODL Data</div>
        <h1>Indian Address Parser API</h1>
        <p>Parse free-text Indian postal addresses into structured fields and validate PINs, districts, states, and delivery status with published benchmark accuracy.</p>
      </div>
      <div class="stats">
        <div class="stat"><strong>${snap.meta.unique_pins.toLocaleString('en-US')}</strong><span>Valid 6-digit PINs</span></div>
        <div class="stat"><strong>${snap.meta.total_rows.toLocaleString('en-US')}</strong><span>India Post Offices</span></div>
        <div class="stat"><strong>${snap.accuracy.pin.pct}%</strong><span>Measured PIN Accuracy</span></div>
        <div class="stat"><strong>${snap.accuracy.district.pct}%</strong><span>District Accuracy</span></div>
      </div>
      <div class="foot">
        <span>indian-address-parser-api.vercel.app</span>
        <span>Zero Request-Body Logging · JSON Envelope · OpenAPI 3.1</span>
      </div>
    </div>
  </body>
</html>`;

fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(tempHtml, html, 'utf8');
try {
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--window-size=1200,630',
    `--screenshot=${outPng}`,
    `file://${tempHtml.replace(/\\/g, '/')}`,
  ]);
  console.log(`[og-image] Generated ${outPng} (${fs.statSync(outPng).size} bytes)`);
} finally {
  if (fs.existsSync(tempHtml)) fs.unlinkSync(tempHtml);
}
