import React from 'react';

export default function StatusBadge({ status = 'operational' }) {
  return <span className="status-badge">{String(status)}</span>;
}
