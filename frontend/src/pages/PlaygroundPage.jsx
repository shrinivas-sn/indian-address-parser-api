import React, { useState } from 'react';
import JsonViewer from '../components/JsonViewer';
import { useSiteOrigin } from '../lib/site';

const PRESETS = [
  {
    label: 'GET /v1/parse?q=...560001',
    method: 'GET',
    path: '/v1/parse?q=Flat%2012%2C%20MG%20Road%2C%20near%20City%20Mall%2C%20Bengaluru%20560001',
    body: '',
  },
  {
    label: 'POST /v1/validate (mismatch)',
    method: 'POST',
    path: '/v1/validate',
    body: JSON.stringify({ pin: '560001', district: 'Pune', state: 'Maharashtra' }, null, 2),
  },
  {
    label: 'POST /v1/parse/batch',
    method: 'POST',
    path: '/v1/parse/batch',
    body: JSON.stringify(
      {
        addresses: [
          'H.No 4-18, Station Road, Kothimir, Kumuram Bheem Asifabad, Telengana 504273',
          'Plot 7B Civil Lines Connaught Place New Delhi110001',
        ],
      },
      null,
      2
    ),
  },
  {
    label: 'GET /v1/pincode/504273',
    method: 'GET',
    path: '/v1/pincode/504273',
    body: '',
  },
];

export default function PlaygroundPage() {
  const origin = useSiteOrigin();
  const [idx, setIdx] = useState(0);
  const [reqPath, setReqPath] = useState(PRESETS[0].path);
  const [method, setMethod] = useState(PRESETS[0].method);
  const [reqBody, setReqBody] = useState(PRESETS[0].body);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);

  async function runRequest(e) {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const init = { method };
      if (method === 'POST') {
        init.headers = { 'Content-Type': 'application/json' };
        init.body = reqBody;
      }
      const res = await fetch(reqPath, init);
      setStatus(res.status);
      const json = await res.json();
      setResult(json);
    } catch (err) {
      setResult({ error: err.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="card">
        <h1>Interactive Playground</h1>
        <p className="section-sub">
          Inspect live JSON envelopes returned by <code>{origin}</code>. Select a preset or edit the path/body.
        </p>

        <div className="preset-row">
          {PRESETS.map((p, i) => (
            <button
              key={p.label}
              type="button"
              className={idx === i ? 'btn-chip active' : 'btn-chip'}
              onClick={() => {
                setIdx(i);
                setMethod(p.method);
                setReqPath(p.path);
                setReqBody(p.body);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        <form className="playground-form" onSubmit={runRequest}>
          <div className="play-row">
            <span className="method-pill">{method}</span>
            <input
              type="text"
              className="text-input"
              aria-label="Endpoint path"
              value={reqPath}
              onChange={(e) => setReqPath(e.target.value)}
            />
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Sending...' : 'Send Request'}
            </button>
          </div>

          {method === 'POST' ? (
            <textarea
              className="json-textarea"
              rows={5}
              aria-label="JSON request body"
              value={reqBody}
              onChange={(e) => setReqBody(e.target.value)}
            />
          ) : null}
        </form>

        {status !== null ? <p className="status-line">HTTP Status: <strong>{status}</strong></p> : null}
        {result ? <JsonViewer data={result} label="Response Body" /> : null}
      </section>
    </div>
  );
}
