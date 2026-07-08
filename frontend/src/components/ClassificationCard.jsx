import React from 'react';
import { STATE_META } from '../stateMeta';
import ScoreMeter from './ScoreMeter';

export default function ClassificationCard({ classification, explanation, loading }) {
  if (!classification) {
    return (
      <div className="empty-state mono">
        Add events or load a demo session to see a classification.
      </div>
    );
  }

  const { topState, confidence, scores, signalCount } = classification;
  const meta = STATE_META[topState.id];

  return (
    <div>
      <div className="result-header">
        <span
          className="state-badge"
          style={{ background: `${meta.color}22`, borderColor: `${meta.color}55`, color: meta.color }}
        >
          <span className="swatch" style={{ background: meta.color }} />
          {meta.label}
        </span>
        <span className="confidence-pill">
          confidence {Math.round(confidence * 100)}%
        </span>
      </div>

      <p className="state-description">{topState.description}</p>

      <p className="section-label">Signal strength ({signalCount} events)</p>
      <ScoreMeter scores={scores} />

      <p className="section-label" style={{ marginTop: 20 }}>Why the engine thinks this</p>
      {loading ? (
        <div className="loading-row"><span className="spinner" /> generating explanation…</div>
      ) : explanation ? (
        <>
          <div className="explanation-box">{explanation.explanation}</div>
          <div className="confidence-note">{explanation.confidence_note}</div>
        </>
      ) : null}

      {explanation?.recommended_nudge && (
        <>
          <p className="section-label" style={{ marginTop: 20 }}>Recommended action</p>
          <div className="nudge-card">
            <div className="nudge-channel">{explanation.recommended_nudge.channel?.replace('_', ' ')}</div>
            <div className="nudge-headline">{explanation.recommended_nudge.headline}</div>
            <div className="nudge-body">{explanation.recommended_nudge.body}</div>
          </div>
          <div className="source-tag">
            source: {explanation.source === 'llm' ? 'claude-sonnet-4-6' : 'deterministic fallback (no API key configured)'}
          </div>
        </>
      )}
    </div>
  );
}
