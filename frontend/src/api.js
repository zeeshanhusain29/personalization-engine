// In dev, Vite proxies /api -> the backend (see vite.config.js).
// In production (e.g. Docker), set VITE_API_BASE at build time to the
// backend's public URL, e.g. VITE_API_BASE=http://localhost:4000/api
const BASE = import.meta.env.VITE_API_BASE || '/api';
const HEALTH_URL = import.meta.env.VITE_API_BASE
  ? import.meta.env.VITE_API_BASE.replace(/\/api$/, '/health')
  : '/health';

async function handle(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  health: () => fetch(HEALTH_URL).then(handle),

  listSessions: () => fetch(`${BASE}/sessions`).then(handle),

  getSession: (id) => fetch(`${BASE}/sessions/${id}`).then(handle),

  createSession: (payload = {}) =>
    fetch(`${BASE}/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(handle),

  addEvent: (sessionId, event) =>
    fetch(`${BASE}/sessions/${sessionId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
    }).then(handle),

  bulkLoad: (sessionId, events, context) =>
    fetch(`${BASE}/sessions/${sessionId}/events/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events, context }),
    }).then(handle),

  reclassify: (sessionId) =>
    fetch(`${BASE}/sessions/${sessionId}/classify`, { method: 'POST' }).then(handle),

  deleteSession: (id) => fetch(`${BASE}/sessions/${id}`, { method: 'DELETE' }).then(handle),

  generateMock: (archetype) =>
    fetch(`${BASE}/simulate/generate?archetype=${archetype}`).then(handle),
};
