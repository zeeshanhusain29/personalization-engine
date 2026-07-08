import React, { useState, useCallback } from 'react';
import { api } from '../api';
import { EVENT_TYPES, ARCHETYPES, STATE_META } from '../stateMeta';
import EventTimeline from './EventTimeline';
import ClassificationCard from './ClassificationCard';

const PRODUCT_IDS = ['rs-101', 'rs-102', 'jk-201', 'bp-301', 'ac-401'];

function newSessionId() {
  return 'sess-' + Math.random().toString(36).slice(2, 10);
}

export default function SessionSimulator({ onSessionChanged }) {
  const [sessionId, setSessionId] = useState(newSessionId());
  const [events, setEvents] = useState([]);
  const [classification, setClassification] = useState(null);
  const [explanation, setExplanation] = useState(null);
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [selectedEventType, setSelectedEventType] = useState(EVENT_TYPES[0]);
  const [isReturningVisitor, setIsReturningVisitor] = useState(false);
  const [error, setError] = useState(null);

  const applyResult = (result) => {
    setClassification(result.classification);
    setExplanation(result.explanation);
    setEvents(result.events || []);
    onSessionChanged?.();
  };

  const handleAddEvent = useCallback(async () => {
    setError(null);
    setLoadingExplain(true);
    const meta = ['product_view', 'add_to_cart', 'remove_from_cart', 'wishlist_add'].includes(selectedEventType)
      ? { productId: PRODUCT_IDS[Math.floor(Math.random() * PRODUCT_IDS.length)], category: 'running-shoes' }
      : undefined;
    try {
      const result = await api.addEvent(sessionId, { type: selectedEventType, meta });
      applyResult(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingExplain(false);
    }
  }, [sessionId, selectedEventType]);

  const handleLoadDemo = useCallback(async (archetype) => {
    setError(null);
    setLoadingExplain(true);
    const sid = newSessionId();
    setSessionId(sid);
    try {
      const generated = await api.generateMock(archetype);
      const context = { isReturningVisitor, pastPurchaseCount: archetype === 'loyal_customer' ? 2 : 0 };
      const result = await api.bulkLoad(sid, generated.events, context);
      applyResult(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingExplain(false);
    }
  }, [isReturningVisitor]);

  const handleReset = () => {
    setSessionId(newSessionId());
    setEvents([]);
    setClassification(null);
    setExplanation(null);
    setError(null);
  };

  const handleToggleReturning = async (checked) => {
    setIsReturningVisitor(checked);
    if (events.length === 0) return;
    setLoadingExplain(true);
    try {
      await api.bulkLoad(sessionId, [], { isReturningVisitor: checked, pastPurchaseCount: checked ? 1 : 0 });
      const result = await api.reclassify(sessionId);
      applyResult(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingExplain(false);
    }
  };

  return (
    <div className="sim-grid">
      <div className="panel">
        <p className="panel-title">
          Session <span className="mono">{sessionId}</span>
        </p>

        <p className="section-label">Load a demo archetype</p>
        <div className="archetype-row">
          {ARCHETYPES.map((a) => (
            <button key={a.id} className="chip" onClick={() => handleLoadDemo(a.id)}>
              {a.id !== 'random' && (
                <span className="swatch" style={{ background: STATE_META[a.id]?.color }} />
              )}
              {a.label}
            </button>
          ))}
        </div>

        <p className="section-label">Or add one event manually</p>
        <div className="event-composer">
          <select
            className="event-select"
            value={selectedEventType}
            onChange={(e) => setSelectedEventType(e.target.value)}
          >
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <button className="btn primary" onClick={handleAddEvent}>Add event</button>
        </div>

        <EventTimeline events={events} />

        <div className="context-toggle">
          <input
            type="checkbox"
            id="returning"
            checked={isReturningVisitor}
            onChange={(e) => handleToggleReturning(e.target.checked)}
          />
          <label htmlFor="returning">Mark as returning visitor with purchase history</label>
        </div>

        <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
          <button className="btn ghost" onClick={handleReset}>Reset session</button>
        </div>

        {error && (
          <div style={{ color: 'var(--accent-discount)', fontSize: 12.5, marginTop: 10, fontFamily: 'var(--font-mono)' }}>
            {error}
          </div>
        )}
      </div>

      <div className="panel">
        <p className="panel-title">Live classification</p>
        <ClassificationCard classification={classification} explanation={explanation} loading={loadingExplain} />
      </div>
    </div>
  );
}
