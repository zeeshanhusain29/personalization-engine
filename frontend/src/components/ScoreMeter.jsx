import React from 'react';
import { STATE_META } from '../stateMeta';

const ORDER = ['browser', 'comparer', 'discount_seeker', 'cart_abandoner', 'loyal_customer'];

export default function ScoreMeter({ scores }) {
  const values = ORDER.map((id) => scores?.[id] ?? 0);
  const max = Math.max(1, ...values);

  return (
    <div className="score-meter">
      {ORDER.map((id) => {
        const meta = STATE_META[id];
        const value = scores?.[id] ?? 0;
        const pct = Math.round((value / max) * 100);
        return (
          <div className="score-row" key={id}>
            <div className="score-label">
              <span className="swatch" style={{ background: meta.color }} />
              {meta.label}
            </div>
            <div className="score-track">
              <div
                className="score-fill"
                style={{ width: `${pct}%`, background: meta.color }}
              />
            </div>
            <div className="score-value">{value.toFixed(1)}</div>
          </div>
        );
      })}
    </div>
  );
}
