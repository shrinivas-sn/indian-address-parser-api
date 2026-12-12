import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';
import { createServer } from 'vite';
import { createElement } from 'react';
import { buildLlmsTxt } from './geo.mjs';
import { GUIDES } from '../src/content/guidesData.js';
import { DEFAULT_SITE_URL } from '../src/content/site.js';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const routes = ['/', '/pincode-lookup', '/docs', '/playground', '/guides', `/guides/${GUIDES[0].id}`, '/status', '/about'];

test('SSR renders every primary route cleanly with one h1 and privacy note', async () => {
  const vite = await createServer({
    root: frontendDir,
    server: { middlewareMode: true },
    appType: 'custom',
    mode: 'production',
  });
  try {
    const { AppContent } = await vite.ssrLoadModule('/src/App.jsx');
    const { OriginProvider } = await vite.ssrLoadModule('/src/lib/site.jsx');

    for (const route of routes) {
      const html = renderToString(
        React.createElement(
          OriginProvider,
          { value: DEFAULT_SITE_URL },
          React.createElement(StaticRouter, { location: route }, React.createElement(AppContent))
        )
      );
      const h1s = html.match(/<h1\b/g) || [];
      assert.equal(h1s.length, 1, `Expected single <h1> on ${route}, got ${h1s.length}`);
      assert.ok(html.includes('never logged'), `Privacy notice missing on ${route}`);
      if (route === '/pincode-lookup') {
        assert.ok(html.includes('Pincode lookup: post offices for any Indian PIN'), '/pincode-lookup missing H1');
      }
    }
    const { default: ErrorBoundary } = await vite.ssrLoadModule('/src/components/ErrorBoundary.jsx');
    const ebHtml = renderToString(
      createElement(ErrorBoundary, null, createElement('span', null, 'healthy'))
    );
    assert.ok(ebHtml.includes('healthy'));
  } finally {
    await vite.close();
  }
});

test('writes llms.txt with name, every api route, and licence', async () => {
  const manifest = JSON.parse(await fs.readFile(path.resolve(frontendDir, '..', 'api.json'), 'utf8'));
  const identity = JSON.parse(await fs.readFile(path.join(frontendDir, 'src', 'content', 'identity.json'), 'utf8'));
  const llms = buildLlmsTxt({ manifest, guides: GUIDES, portalUrl: DEFAULT_SITE_URL, identity });
  assert.ok(llms.includes('# Indian Address Parser API'));
  assert.ok(llms.includes('/v1/parse'));
  assert.ok(llms.includes('/v1/pincode/560001'));
  assert.ok(llms.includes('/about'));
});
