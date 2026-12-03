import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { GUIDES } from '../content/guidesData';
import { DISPLAY_UPDATED } from '../content/site';
import snapshot from '../generated/snapshot.json';
import CodeSnippet from '../components/CodeSnippet';
import JsonViewer from '../components/JsonViewer';
import NotFoundPage from './NotFoundPage';

const ACCURACY_ROWS = [
  { key: 'pin', target: '>= 99%' },
  { key: 'state', target: '>= 95%' },
  { key: 'district', target: '>= 85%' },
  { key: 'locality', target: 'Informational' },
  { key: 'city', target: 'Informational' },
  { key: 'street', target: 'Informational' },
  { key: 'house', target: 'Informational' },
];

export default function GuideDetailPage() {
  const { slug } = useParams();
  const guide = GUIDES.find((g) => g.id === slug);
  if (!guide) return <NotFoundPage />;

  return (
    <div className="page-stack">
      <article className="card guide-article">
        <header className="guide-header">
          <p className="mono guide-crumb">
            <Link to="/guides">Guides</Link> · {guide.readTime}
          </p>
          <h1>{guide.title}</h1>
          <p className="hero-lead">{guide.summary}</p>
          <p className="about-updated">{`Last updated: ${DISPLAY_UPDATED}`}</p>
        </header>

        {guide.id === 'measured-parser-accuracy-benchmark' ? (
          <section className="guide-section">
            <h2>Published Field-Level Accuracy Table (DOCS/ACCURACY.md)</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Exact Matches</th>
                    <th>Accuracy</th>
                    <th>Plan Target (D7)</th>
                  </tr>
                </thead>
                <tbody>
                  {ACCURACY_ROWS.map((item) => {
                    const row = snapshot.accuracy[item.key];
                    return (
                      <tr key={item.key}>
                        <td className="mono">{item.key}</td>
                        <td>
                          {row.correct} / {row.total}
                        </td>
                        <td>
                          <strong>{row.pct.toFixed(2)}%</strong>
                        </td>
                        <td>{item.target}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {guide.sections.map((sec) => (
          <section key={sec.heading} className="guide-section">
            <h2>{sec.heading}</h2>
            {sec.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {sec.code ? <CodeSnippet language="bash" code={sec.code} /> : null}
            {sec.responseSnippet ? <JsonViewer data={sec.responseSnippet} /> : null}
          </section>
        ))}
      </article>
    </div>
  );
}
