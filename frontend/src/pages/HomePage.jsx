import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import snapshot from '../generated/snapshot.json';
import CodeSnippet from '../components/CodeSnippet';
import JsonViewer from '../components/JsonViewer';
import { useSiteOrigin } from '../lib/site';

const ACCURACY_ORDER = ['pin', 'state', 'district', 'locality', 'city', 'street', 'house'];
const TARGETS = { pin: '>= 99%', state: '>= 95%', district: '>= 85%' };

export default function HomePage() {
  const origin = useSiteOrigin();
  const [address, setAddress] = useState(snapshot.sampleParses[0].sample);
  const [parsed, setParsed] = useState(snapshot.sampleParses[0].parsed);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function runParse(e) {
    e.preventDefault();
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/v1/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address }),
        signal: ctrl.signal,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message || `HTTP ${res.status}`);
      } else {
        setParsed(json.data);
      }
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="hero card">
        <h1>Free India Pincode API and Address Parser</h1>
        <p className="hero-lead">
          Free, keyless REST API for parsing unstructured Indian postal addresses into house, street, locality, city, district, state, and PIN fields, and validating delivery availability against {snapshot.meta.total_rows.toLocaleString('en-US')} India Post records.
        </p>

        <div className="metric-grid">
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.unique_pins.toLocaleString('en-US')}</span>
            <span className="metric-label">Valid 6-Digit PINs</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.accuracy.pin.pct}%</span>
            <span className="metric-label">Measured PIN Accuracy</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.accuracy.state.pct}%</span>
            <span className="metric-label">State Accuracy</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.accuracy.district.pct}%</span>
            <span className="metric-label">District Accuracy</span>
          </div>
        </div>

        <div className="hero-actions">
          <Link to="/pincode-lookup" className="btn-primary">
            Pincode Lookup
          </Link>
          <Link to="/playground" className="btn-secondary">
            Open Playground
          </Link>
          <Link to="/docs" className="btn-secondary">
            Read API Docs
          </Link>
        </div>
      </section>

      <section className="card">
        <h2>Try Address Parsing Live</h2>
        <p className="section-sub">
          Calls <code>POST /v1/parse</code> directly (max 300 characters, stateless — never logs request bodies).
        </p>

        <form className="parse-form" onSubmit={runParse}>
          <div className="field-group">
            <label htmlFor="home-address">Indian Postal Address</label>
            <input
              id="home-address"
              className="text-input"
              type="text"
              maxLength={300}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Flat 12, MG Road, near City Mall, Bengaluru 560001"
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loading || !address.trim()}>
            {loading ? 'Parsing...' : 'Parse Address'}
          </button>
        </form>

        <div className="preset-row">
          {snapshot.sampleParses.map((item, idx) => (
            <button
              key={idx}
              type="button"
              className="btn-chip"
              onClick={() => {
                setAddress(item.sample);
                setParsed(item.parsed);
              }}
            >
              Sample {idx + 1}: {item.parsed.fields.pin || 'No PIN'}
            </button>
          ))}
        </div>

        {error ? (
          <div className="error-box" role="alert">
            {error}
          </div>
        ) : null}

        <JsonViewer data={parsed} label="Parsed Output" />
      </section>

      <section className="card">
        <h2>Measured Accuracy Across 300 Labelled Addresses</h2>
        <p className="section-sub">
          Evaluated via <code>npm run accuracy</code> against non-PII hand-written addresses built from real gazetteer offices, districts, and states (source updated{' '}
          <code>{snapshot.meta.updated_date}</code>).
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Field</th>
                <th>Exact Matches</th>
                <th>Measured Accuracy</th>
                <th>Benchmark Target</th>
              </tr>
            </thead>
            <tbody>
              {ACCURACY_ORDER.map((field) => {
                const row = snapshot.accuracy[field];
                return (
                  <tr key={field}>
                    <td className="mono">{field}</td>
                    <td>
                      {row.correct} / {row.total}
                    </td>
                    <td>
                      <strong>{row.pct.toFixed(2)}%</strong>
                    </td>
                    <td>{TARGETS[field] || 'Informational'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Quick Example</h2>
        <CodeSnippet
          code={`curl -s "${origin}/v1/parse?q=Flat%2012%2C%20MG%20Road%2C%20near%20City%20Mall%2C%20Bengaluru%20560001"`}
        />
      </section>
    </div>
  );
}
