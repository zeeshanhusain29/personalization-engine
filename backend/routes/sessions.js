const express = require('express');
const { randomUUID } = require('crypto');
const { scoreSession } = require('../../shared/ruleEngine');
const { explainClassification } = require('../services/llmExplainer');
const db = require('../db');

const router = express.Router();

async function classifyAndPersist(sessionId, { persistExplanation = true } = {}) {
  const events = db.getEvents(sessionId);
  const context = db.getSessionContext(sessionId);
  const classification = scoreSession(events, context);
  const explanation = await explainClassification(classification);
  if (persistExplanation) {
    db.saveClassification(sessionId, classification, explanation);
  }
  return { classification, explanation, events, context };
}

// Create a new session
router.post('/', (req, res) => {
  const sessionId = req.body.sessionId || randomUUID();
  const { userId, isReturningVisitor, pastPurchaseCount } = req.body;
  db.upsertSession(sessionId, { userId, isReturningVisitor, pastPurchaseCount });
  res.json({ sessionId });
});

// List recent sessions
router.get('/', (req, res) => {
  res.json({ sessions: db.listSessions() });
});

// Get full detail for one session (events + latest classification)
router.get('/:id', (req, res) => {
  const events = db.getEvents(req.params.id);
  if (events.length === 0) {
    const exists = db.listSessions().find((s) => s.id === req.params.id);
    if (!exists) return res.status(404).json({ error: 'session not found' });
  }
  const context = db.getSessionContext(req.params.id);
  const classification = scoreSession(events, context);
  res.json({ sessionId: req.params.id, events, context, classification });
});

// Append an event to a session, then re-classify (with LLM explanation)
router.post('/:id/events', async (req, res) => {
  const sessionId = req.params.id;
  const { type, meta } = req.body;
  if (!type) return res.status(400).json({ error: 'event type is required' });

  const exists = db.listSessions().find((s) => s.id === sessionId);
  if (!exists) db.upsertSession(sessionId, {});

  db.addEvent(sessionId, { type, ts: new Date().toISOString(), meta });

  try {
    const result = await classifyAndPersist(sessionId);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'classification failed', detail: err.message });
  }
});

// Bulk-load events (used by the simulator to seed a mock session in one shot)
router.post('/:id/events/bulk', async (req, res) => {
  const sessionId = req.params.id;
  const { events, context } = req.body;
  if (!Array.isArray(events)) return res.status(400).json({ error: 'events must be an array' });

  const exists = db.listSessions().find((s) => s.id === sessionId);
  if (!exists) db.upsertSession(sessionId, context || {});
  else if (context) db.upsertSession(sessionId, context);

  for (const evt of events) {
    db.addEvent(sessionId, evt);
  }

  try {
    const result = await classifyAndPersist(sessionId);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'classification failed', detail: err.message });
  }
});

// Re-run classification without adding an event (e.g. after context change)
router.post('/:id/classify', async (req, res) => {
  try {
    const result = await classifyAndPersist(req.params.id);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'classification failed', detail: err.message });
  }
});

router.delete('/:id', (req, res) => {
  db.deleteSession(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
