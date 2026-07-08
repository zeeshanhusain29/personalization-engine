const express = require('express');
const { randomUUID } = require('crypto');
const { generateMockSession } = require('../../shared/mockEvents');

const router = express.Router();

const VALID_ARCHETYPES = ['random', 'browser', 'comparer', 'discount_seeker', 'cart_abandoner', 'loyal_customer'];

// Generates a mock event sequence WITHOUT persisting it — the frontend
// simulator uses this to seed the interactive timeline, then the user
// can add/remove events and see reclassification live via /sessions/:id/events.
router.get('/generate', (req, res) => {
  const archetype = VALID_ARCHETYPES.includes(req.query.archetype) ? req.query.archetype : 'random';
  const events = generateMockSession(archetype);
  res.json({ sessionId: randomUUID(), archetype, events });
});

module.exports = router;
