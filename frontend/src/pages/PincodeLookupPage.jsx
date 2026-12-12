import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CodeSnippet from '../components/CodeSnippet';
import pinData from '../generated/pincode-lookup.json';
import { useSiteOrigin } from '../lib/site';

export default function PincodeLookupPage() {
  const origin = useSiteOrigin();
  const [pinInput, setPinInput] = useState(pinData.example.pin);
  const [result, setResult] = useState(pinData.example);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function lookupPin(targetPin) {
    const clean = String(targetPin || '').trim();
    if (!/^\d{6}$/.test(clean)) {
      setError('Enter a 6-digit Indian PIN code (for example 560001).');
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/v1/pincode/${encodeURIComponent(clean)}`, { signal: ctrl.signal });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setResult(null);
        setError(json?.error?.message || `No India Post offices found for PIN ${clean}.`);
        return;
      }
      setResult(json.data);
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message || 'Lookup failed.');
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="hero card">
        <h1>Pincode lookup: post offices for any Indian PIN</h1>
        <p className="hero-lead">
          Look up all India Post post offices for any 6-digit PIN across{' '}
          {pinData.meta.total_rows.toLocaleString('en-US')} records ({pinData.meta.unique_pins.toLocaleString('en-US')}{' '}
          unique PINs, updated <code>{pinData.meta.updated_date}</code>). Latitude and longitude coordinates are not
          included, and device-location lookup is not provided.
        </p>

        <form
          className="parse-form"
          onSubmit={(e) => {
            e.preventDefault();
            lookupPin(pinInput);
          }}
        >
          <div className="field-group">
            <label htmlFor="pincode-input">6-Digit Indian PIN Code</label>
            <input
              id="pincode-input"
              className="text-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="e.g. 560001"
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Looking up…' : 'Look Up PIN'}
          </button>
        </form>

        <div className="preset-row">
          {pinData.presets.map((item) => (
            <button
              key={item.pin}
              type="button"
              className="btn-chip"
              onClick={() => {
                setPinInput(item.pin);
                setResult(item);
                setError('');
              }}
            >
              {item.pin} ({item.districts?.[0] || item.state})
            </button>
          ))}
        </div>

        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
      </section>

      {result && (
        <section className="card">
          <h2>
            PIN {result.pin} — {(result.districts || []).join(', ')}, {result.state}
          </h2>
          <p className="section-sub">
            {result.offices.length} India Post offices listed · Deliverable PIN:{' '}
            <strong>{result.deliverable ? 'Yes' : 'No (non-delivery offices only)'}</strong>
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Post Office Name</th>
                  <th>Office Type</th>
                  <th>Delivery Status</th>
                  <th>District</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                {result.offices.map((o) => (
                  <tr key={`${o.name}-${o.type}-${o.delivery}`}>
                    <td>{o.name}</td>
                    <td>{o.type}</td>
                    <td>{o.delivery}</td>
                    <td>{(result.districts || []).join(', ')}</td>
                    <td>{result.state}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="card">
        <h2>Use this as an API</h2>
        <p className="section-sub">Stateless JSON endpoint (request bodies are never logged or stored):</p>
        <CodeSnippet code={`curl -s "${origin}/v1/pincode/${result?.pin || '560001'}"`} />
        <p>
          <Link to="/docs">Read /v1/pincode documentation</Link>
        </p>
      </section>
    </div>
  );
}
