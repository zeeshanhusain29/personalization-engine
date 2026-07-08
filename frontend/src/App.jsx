import React, { useState, useEffect } from 'react';
import { api } from './api';
import SessionSimulator from './components/SessionSimulator';
import SessionList from './components/SessionList';

export default function App() {
  const [tab, setTab] = useState('simulator');
  const [llmOn, setLlmOn] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    api.health().then((h) => setLlmOn(h.llmConfigured)).catch(() => setLlmOn(false));
  }, []);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" />
          <span className="brand-name">Signal</span>
          <span className="brand-sub">shopper state engine</span>
        </div>

        <nav className="tabs">
          <button className={`tab ${tab === 'simulator' ? 'active' : ''}`} onClick={() => setTab('simulator')}>
            Simulator
          </button>
          <button className={`tab ${tab === 'sessions' ? 'active' : ''}`} onClick={() => setTab('sessions')}>
            Sessions
          </button>
        </nav>

        <div className="llm-status">
          <span className={`dot ${llmOn ? 'on' : 'off'}`} />
          {llmOn === null ? 'checking…' : llmOn ? 'LLM connected' : 'LLM offline (fallback mode)'}
        </div>
      </header>

      <main className="main">
        {tab === 'simulator' ? (
          <SessionSimulator onSessionChanged={() => setRefreshKey((k) => k + 1)} />
        ) : (
          <div className="panel">
            <p className="panel-title">All sessions</p>
            <SessionList refreshKey={refreshKey} />
          </div>
        )}
      </main>
    </div>
  );
}
