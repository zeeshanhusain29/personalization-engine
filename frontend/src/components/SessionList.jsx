import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import { STATE_META } from '../stateMeta';

export default function SessionList({ refreshKey }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listSessions();
      setSessions(data.sessions || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  const handleDelete = async (id) => {
    await api.deleteSession(id);
    load();
  };

  if (loading && sessions.length === 0) {
    return <div className="loading-row mono"><span className="spinner" /> loading sessions…</div>;
  }

  if (sessions.length === 0) {
    return <div className="empty-state mono">No sessions yet. Run the simulator to create one.</div>;
  }

  return (
    <table className="session-table">
      <thead>
        <tr>
          <th>Session</th>
          <th>Events</th>
          <th>Latest state</th>
          <th>Confidence</th>
          <th>Updated</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {sessions.map((s) => {
          const meta = STATE_META[s.latest_state] || STATE_META.new_unclassified;
          return (
            <tr key={s.id}>
              <td className="session-id">{s.id}</td>
              <td className="mono">{s.event_count}</td>
              <td>
                <span style={{ color: meta.color, fontWeight: 600, fontSize: 13 }}>
                  <span className="swatch" style={{ background: meta.color, display: 'inline-block', width: 7, height: 7, borderRadius: '50%', marginRight: 6 }} />
                  {meta.label}
                </span>
              </td>
              <td className="mono">{s.latest_confidence != null ? `${Math.round(s.latest_confidence * 100)}%` : '—'}</td>
              <td className="mono" style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                {new Date(s.updated_at + 'Z').toLocaleString()}
              </td>
              <td>
                <button className="row-btn" onClick={() => handleDelete(s.id)}>delete</button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
