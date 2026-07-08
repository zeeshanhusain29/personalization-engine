import React from 'react';
import { STATE_META } from '../stateMeta';

function dotColorFor(type) {
  const map = {
    add_to_cart: 'var(--accent-abandoner)',
    checkout_start: 'var(--accent-abandoner)',
    checkout_abandon: 'var(--accent-abandoner)',
    exit_intent: 'var(--accent-abandoner)',
    coupon_page_view: 'var(--accent-discount)',
    apply_coupon: 'var(--accent-discount)',
    coupon_invalid: 'var(--accent-discount)',
    filter_applied: 'var(--accent-comparer)',
    review_view: 'var(--accent-comparer)',
    product_view: 'var(--accent-comparer)',
    purchase: 'var(--accent-loyal)',
    return_visit: 'var(--accent-loyal)',
  };
  return map[type] || 'var(--text-tertiary)';
}

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return ts;
  }
}

export default function EventTimeline({ events, onRemove }) {
  if (!events || events.length === 0) {
    return <div className="timeline-empty">No events yet — add one below or load a demo session.</div>;
  }

  return (
    <div className="timeline">
      {events.map((evt, i) => (
        <div className="timeline-item" key={i}>
          <div className="timeline-dot-col">
            <span className="timeline-dot" style={{ background: dotColorFor(evt.type) }} />
            {i < events.length - 1 && <span className="timeline-line" />}
          </div>
          <div className="timeline-content">
            <div className="timeline-type">{evt.type}</div>
            {evt.meta && (
              <div className="timeline-meta">{JSON.stringify(evt.meta)}</div>
            )}
          </div>
          <div className="timeline-ts">{formatTime(evt.ts)}</div>
        </div>
      ))}
    </div>
  );
}
