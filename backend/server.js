require('dotenv').config();
const express = require('express');
const cors = require('cors');

const sessionsRouter = require('./routes/sessions');
const simulateRouter = require('./routes/simulate');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (req, res) => {
  res.json({ ok: true, llmConfigured: !!process.env.ANTHROPIC_API_KEY });
});

app.use('/api/sessions', sessionsRouter);
app.use('/api/simulate', simulateRouter);

// Basic error guard for anything unhandled
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'internal server error' });
});

app.listen(PORT, () => {
  console.log(`Personalization engine API listening on http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn('ANTHROPIC_API_KEY not set — LLM explanations will use the deterministic fallback.');
  }
});
