import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import identity from '../content/identity.json';
import { PRIVACY_NOTE } from '../content/site';

const NAV_ITEMS = [
  { to: '/', label: 'Parser', end: true },
  { to: '/playground', label: 'Playground' },
  { to: '/docs', label: 'Docs' },
  { to: '/guides', label: 'Guides' },
  { to: '/about', label: 'About' },
  { to: '/status', label: 'Status' },
];

export default function Layout({ children }) {
  const { person, project } = identity;
  return (
    <div className="app-shell">
      <div className="mirror-banner" role="note">
        <div className="container">{PRIVACY_NOTE}</div>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand-link">
            <span className="brand-mark" aria-hidden="true">PIN</span>
            <span className="brand-text">
              <strong>Indian Address Parser API</strong>
              <small>India Post Directory · Parse &amp; Validate</small>
            </span>
          </Link>
          <nav className="primary-nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="container main-content">{children}</main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="footer-grid">
            <div className="footer-meta">
              <p className="footer-builder">
                Built and maintained by <a href={person.url}>{person.name}</a>
              </p>
              <p className="footer-note">
                Reference directory sourced from{' '}
                <a
                  href="https://data.gov.in/resource/all-india-pincode-directory-till-last-month"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  India Post on data.gov.in
                </a>{' '}
                under GODL. {PRIVACY_NOTE} Code licensed under MIT.
              </p>
            </div>
            <nav className="footer-nav" aria-label="Footer navigation">
              <p className="footer-nav-heading">Resources</p>
              <ul className="footer-nav-list">
                <li>
                  <Link to="/about">About &amp; contact</Link>
                </li>
                <li>
                  <Link to="/docs">API Docs</Link>
                </li>
                <li>
                  <Link to="/guides">Guides</Link>
                </li>
                <li>
                  <Link to="/status">Status</Link>
                </li>
                {project.repo ? (
                  <li>
                    <a href={project.repo} target="_blank" rel="noopener noreferrer">
                      Source on GitHub
                    </a>
                  </li>
                ) : null}
              </ul>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
