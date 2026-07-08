const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const STORAGE_FILE = path.join(DATA_DIR, 'personalization.json');

const initialStore = {
  meta: { nextEventId: 1, nextClassificationId: 1 },
  sessions: [],
  events: [],
  classifications: [],
};

let store = initialStore;

function loadStore() {
  if (!fs.existsSync(STORAGE_FILE)) {
    return;
  }

  try {
    const raw = fs.readFileSync(STORAGE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    store = {
      meta: parsed.meta || { nextEventId: 1, nextClassificationId: 1 },
      sessions: parsed.sessions || [],
      events: parsed.events || [],
      classifications: parsed.classifications || [],
    };
  } catch (err) {
    console.warn('Failed to load persistence file, starting fresh:', err.message);
    store = initialStore;
  }
}

function saveStore() {
  fs.writeFileSync(STORAGE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function now() {
  return new Date().toISOString();
}

function findSession(sessionId) {
  return store.sessions.find((session) => session.id === sessionId);
}

function upsertSession(sessionId, { userId = null, isReturningVisitor = false, pastPurchaseCount = 0 } = {}) {
  const session = findSession(sessionId);
  const timestamp = now();

  if (session) {
    session.user_id = userId ?? session.user_id;
    session.is_returning_visitor = isReturningVisitor ? 1 : 0;
    session.past_purchase_count = pastPurchaseCount;
    session.updated_at = timestamp;
  } else {
    store.sessions.push({
      id: sessionId,
      user_id: userId,
      is_returning_visitor: isReturningVisitor ? 1 : 0,
      past_purchase_count: pastPurchaseCount,
      created_at: timestamp,
      updated_at: timestamp,
    });
  }

  saveStore();
}

function addEvent(sessionId, event) {
  store.events.push({
    id: store.meta.nextEventId++,
    session_id: sessionId,
    type: event.type,
    ts: event.ts,
    meta: event.meta || null,
  });
  saveStore();
}

function getEvents(sessionId) {
  return store.events
    .filter((event) => event.session_id === sessionId)
    .sort((a, b) => {
      if (a.ts === b.ts) return a.id - b.id;
      return a.ts < b.ts ? -1 : 1;
    })
    .map((event) => ({ type: event.type, ts: event.ts, meta: event.meta }));
}

function getSessionContext(sessionId) {
  const session = findSession(sessionId);
  if (!session) return { isReturningVisitor: false, pastPurchaseCount: 0 };
  return {
    isReturningVisitor: !!session.is_returning_visitor,
    pastPurchaseCount: session.past_purchase_count || 0,
  };
}

function saveClassification(sessionId, classification, explanation) {
  store.classifications.push({
    id: store.meta.nextClassificationId++,
    session_id: sessionId,
    state_id: classification.topState.id,
    confidence: classification.confidence,
    scores: classification.scores,
    explanation: explanation.explanation,
    nudge: explanation.recommended_nudge || null,
    source: explanation.source,
    created_at: now(),
  });
  saveStore();
}

function listSessions() {
  return store.sessions
    .map((session) => {
      const sessionEvents = store.events.filter((event) => event.session_id === session.id);
      const sessionClassifications = store.classifications
        .filter((classification) => classification.session_id === session.id)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

      return {
        id: session.id,
        created_at: session.created_at,
        updated_at: session.updated_at,
        is_returning_visitor: session.is_returning_visitor,
        past_purchase_count: session.past_purchase_count,
        event_count: sessionEvents.length,
        latest_state: sessionClassifications[0]?.state_id || null,
        latest_confidence: sessionClassifications[0]?.confidence || null,
      };
    })
    .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))
    .slice(0, 100);
}

function deleteSession(sessionId) {
  store.sessions = store.sessions.filter((session) => session.id !== sessionId);
  store.events = store.events.filter((event) => event.session_id !== sessionId);
  store.classifications = store.classifications.filter((classification) => classification.session_id !== sessionId);
  saveStore();
}

loadStore();

module.exports = {
  upsertSession,
  addEvent,
  getEvents,
  getSessionContext,
  saveClassification,
  listSessions,
  deleteSession,
};

