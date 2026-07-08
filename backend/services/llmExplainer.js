/**
 * LLM layer — deliberately thin and grounded.
 *
 * Design decision: the CLASSIFICATION itself comes from the deterministic
 * rule engine (shared/ruleEngine.js), not the LLM. That keeps the core
 * business logic auditable, fast, free, and reproducible — you don't want
 * an LLM non-deterministically deciding who gets a discount.
 *
 * The LLM is used for what it's actually good at:
 *   1. Turning a pile of weighted signals into a clear, specific, human
 *      explanation an analyst/PM can trust ("why does the system think this?").
 *   2. Drafting on-brand, session-specific nudge copy grounded in the
 *      evidence, instead of a generic templated string.
 *
 * The prompt is constructed so the model can ONLY reason over the evidence
 * we give it — it's told explicitly not to invent behavior that isn't in
 * the event list, which keeps output grounded and reduces hallucination.
 *
 * If no API key is configured, we fall back to a deterministic template
 * so the product still fully works in a demo/offline environment.
 */

const MODEL = 'claude-sonnet-4-6';
const API_URL = 'https://api.anthropic.com/v1/messages';

function buildPrompt({ topState, confidence, evidence, scores, signalCount }) {
  const evidenceLines = evidence
    .filter((e) => e.type !== 'derived_signal')
    .map((e) => `- ${e.type}${e.meta ? ' ' + JSON.stringify(e.meta) : ''}`)
    .join('\n');

  const derivedLines = evidence
    .filter((e) => e.type === 'derived_signal')
    .map((e) => `- ${e.note}`)
    .join('\n');

  return `You are an ecommerce personalization analyst. A rules engine has already classified a shopper session. Your job is ONLY to explain the classification in plain English and draft one short on-site nudge. Do not change the classification and do not invent events that are not listed below.

Classification: ${topState.label} (confidence: ${confidence})
State scores (higher = stronger signal): ${JSON.stringify(scores)}
Total events observed: ${signalCount}

Raw event evidence:
${evidenceLines || '(none)'}

Derived/contextual signals:
${derivedLines || '(none)'}

Default action template for this state: "${topState.defaultAction}"

Respond ONLY with JSON, no markdown fences, no preamble, matching exactly this shape:
{
  "explanation": "2-3 sentences, grounded strictly in the evidence above, explaining why this shopper looks like a ${topState.label}",
  "confidence_note": "1 sentence on what would increase or decrease confidence",
  "recommended_nudge": {
    "headline": "short on-site nudge headline, <=8 words, on-brand for an outdoor/athletic retailer",
    "body": "1 sentence of supporting nudge copy",
    "channel": "one of: on_site_modal, banner, email, sms"
  }
}`;
}

function fallbackExplanation({ topState, confidence, evidence, signalCount }) {
  const eventTypes = [...new Set(evidence.filter(e => e.type !== 'derived_signal').map(e => e.type))];
  return {
    explanation: `Rule engine fallback (no LLM key configured): classified as ${topState.label} from ${signalCount} events including ${eventTypes.slice(0, 4).join(', ') || 'no strong signals'}.`,
    confidence_note: 'Confidence would rise with more events or a clearer dominant signal; set ANTHROPIC_API_KEY to enable LLM-generated explanations.',
    recommended_nudge: {
      headline: topState.label === 'Insufficient Signal' ? 'Keep exploring' : `${topState.label} nudge`,
      body: topState.defaultAction,
      channel: 'on_site_modal',
    },
    source: 'fallback',
  };
}

async function explainClassification(classification) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return fallbackExplanation(classification);
  }

  const prompt = buildPrompt(classification);

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 500,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('Anthropic API error', response.status, text);
      return { ...fallbackExplanation(classification), source: 'fallback_after_api_error' };
    }

    const data = await response.json();
    const textBlock = data.content.find((c) => c.type === 'text');
    if (!textBlock) return { ...fallbackExplanation(classification), source: 'fallback_no_text_block' };

    const cleaned = textBlock.text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return { ...parsed, source: 'llm' };
  } catch (err) {
    console.error('LLM explain failed:', err.message);
    return { ...fallbackExplanation(classification), source: 'fallback_after_exception' };
  }
}

module.exports = { explainClassification, buildPrompt };
