import React, { useEffect, useState } from 'react';
import snapshot from '../generated/snapshot.json';
import JsonViewer from '../components/JsonViewer';
import StatusBadge from '../components/StatusBadge';

export default function StatusPage() {
  const [live, setLive] = useState(null);

  useEffect(() => {
    let active = true;
    fetch('/health')
      .then((r) => r.json())
      .then((j) => {
        if (active) setLive(j);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="page-stack">
      <section className="card">
        <h1>Service &amp; Gazetteer Status</h1>
        <p className="section-sub">
          Reference gazetteer snapshot coverage and live <code>/health</code> status.
        </p>

        <div className="metric-grid">
          <div className="metric-cell">
            <StatusBadge status="operational" />
            <span className="metric-label">API Runtime</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.unique_pins.toLocaleString('en-US')}</span>
            <span className="metric-label">Unique 6-Digit PINs</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.unique_districts}</span>
            <span className="metric-label">Districts Covered</span>
          </div>
          <div className="metric-cell">
            <span className="metric-num">{snapshot.meta.unique_states}</span>
            <span className="metric-label">States &amp; UTs</span>
          </div>
        </div>

        <JsonViewer data={live || { snapshotMeta: snapshot.meta }} label="Health Payload" />
      </section>
    </div>
  );
}
