import React from 'react';
import { ROUTE_CATALOG } from '../content/site';
import snapshot from '../generated/snapshot.json';
import CodeSnippet from '../components/CodeSnippet';
import { useSiteOrigin } from '../lib/site';

export default function DocsPage() {
  const origin = useSiteOrigin();
  return (
    <div className="page-stack">
      <section className="card">
        <h1>API Documentation</h1>
        <p className="section-sub">
          Keyless JSON REST API backed by the official India Post All India Pincode Directory (
          {snapshot.meta.total_rows.toLocaleString('en-US')} rows across {snapshot.meta.unique_pins.toLocaleString('en-US')}{' '}
          unique PINs). No API key, CORS <code>*</code> enabled, 100 requests per 15 minutes per IP. Does not provide geocoding or latitude/longitude coordinates.
        </p>

        <h2>Endpoints</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Method</th>
                <th>Route</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              {ROUTE_CATALOG.map((r) => (
                <tr key={`${r.method}-${r.path}`}>
                  <td className="mono">{r.method}</td>
                  <td className="mono">{r.path}</td>
                  <td>{r.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Parsing &amp; Batch Limits</h2>
        <ul>
          <li>
            <strong>Single address limit:</strong> up to <code>300</code> characters per query or{' '}
            <code>address</code> string. Exceeding 300 characters returns HTTP <code>400</code>{' '}
            <code>INPUT_TOO_LONG</code> without echoing input text.
          </li>
          <li>
            <strong>Batch parsing limit:</strong> <code>POST /v1/parse/batch</code> accepts <code>1</code> to{' '}
            <code>100</code> strings in <code>addresses[]</code> within a <code>64 KB</code> JSON body limit (HTTP{' '}
            <code>413</code> if exceeded).
          </li>
          <li>
            <strong>Privacy guarantee:</strong> the backend skips request-body logging cleanly and never echoes raw input keys in error responses.
          </li>
        </ul>
      </section>

      <section className="card">
        <h2>Curl Examples</h2>
        <CodeSnippet
          code={`# Parse one address via GET\ncurl -s "${origin}/v1/parse?q=Flat%2012%2C%20MG%20Road%2C%20near%20City%20Mall%2C%20Bengaluru%20560001"\n\n# Validate PIN vs district and state\ncurl -s -X POST "${origin}/v1/validate" \\\n  -H "Content-Type: application/json" \\\n  -d '{"pin":"504273","district":"Kumuram Bheem Asifabad","state":"Telangana"}'\n\n# Batch parse checkout addresses\ncurl -s -X POST "${origin}/v1/parse/batch" \\\n  -H "Content-Type: application/json" \\\n  -d '{"addresses":["Plot 7B Civil Lines New Delhi110001","H.No 4-18 Kothimir Telengana 504273"]}'`}
        />
      </section>
    </div>
  );
}
