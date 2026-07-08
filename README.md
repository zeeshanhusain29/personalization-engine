# Signal — Ecommerce Personalization Rules Engine

A small, real, LLM-assisted engine that turns a raw shopper event stream into
a **shopper state** (Browser / Comparer / Discount Seeker / Cart Abandoner /
Loyal Customer), an evidence-grounded explanation, a confidence score, and a
recommended on-site nudge — with a live simulator to poke at it in real time.

Built as a take-home submission. ~5 hours.

## Try it in 60 seconds

```bash
# Terminal 1
cd backend && npm install && npm start

# Terminal 2
cd frontend && npm install && npm run dev
```

Open http://localhost:5173. Click a demo archetype chip (e.g. "Cart abandoner")
to seed a session, watch the score meter and classification update live, then
try adding events manually or toggling "returning visitor" to see the
classification react.

Requires **Node ≥ 22.5** (for the built-in `node:sqlite` module — see
"Why no database dependency" below). No API key required to run; without one
the app runs in a fully-functional deterministic fallback mode (see below).

To enable live LLM explanations, copy `backend/.env.example` to `backend/.env`
and set `ANTHROPIC_API_KEY`.

## The product decision that shapes everything else

The brief says "LLM-powered." The tempting, lazy version of this tool asks an
LLM "here are some events, what kind of shopper is this?" and prints whatever
comes back. That's a bad product decision for this specific use case:

- **The classification drives real actions** (discounts, popups, email
  sequences). Those need to be deterministic, auditable, and cheap to run at
  the volume a real event stream produces — you can't call an LLM on every
  pageview for every visitor, and you don't want a merchandiser asking "why
  did this shopper get a coupon?" and the honest answer being "the model felt
  like it."
- **LLMs are good at language, not scoring.** Asking one to both weigh
  evidence *and* explain itself in the same call tends to produce
  explanations that sound confident regardless of whether the underlying
  signal was strong.

So the architecture splits the job:

| Layer | Does | Why |
|---|---|---|
| **Rule engine** (`shared/ruleEngine.js`) | Classifies the session — pure, deterministic, weighted scoring over the event list | Auditable, instant, free, unit-testable, reproducible |
| **LLM layer** (`backend/services/llmExplainer.js`) | Takes the *already-decided* classification + evidence and writes a grounded human explanation and a specific nudge | This is what LLMs are actually good at — turning structured evidence into clear language and on-brand copy, without touching the decision itself |

The LLM prompt explicitly hands over the evidence list and forbids inventing
events that aren't in it, which keeps the explanation grounded instead of
hallucinated. If you disagree with this split for your use case (e.g. you'd
rather the LLM do fuzzy classification of ambiguous multi-signal sessions),
that's a reasonable alternative — `llmExplainer.js` is written so it would be
a small change to feed the LLM raw events instead of a finished classification.

## How classification works

`shared/ruleEngine.js` maintains a weighted signal table — each event type
contributes points toward one or more states (e.g. `apply_coupon` → strong
`discount_seeker` signal; `add_to_cart` → strong `cart_abandoner` signal but
*negative* `comparer` signal, since committing to a cart is the opposite of
still comparing). A few derived signals sit on top of the raw table:

- Repeated views of the **same** product (not just the same category) are a
  stronger "comparer" tell than aimless browsing, so they get a bonus and
  slightly discount the "browser" score.
- Viewing products across multiple categories in one session boosts
  "comparer" (spec/price shopping breadth).
- `cart_abandoner` is guarded against false positives — a session can't be
  classified as cart-abandoned unless it actually contains an `add_to_cart`
  or `checkout_abandon` event, even if other cart-adjacent signals appear.
- A `purchase` event resolves (zeroes out) the cart-abandoner score, since a
  completed order is no longer an abandonment.
- Session context (returning visitor, past purchase count) feeds
  `loyal_customer` directly — this is metadata you'd realistically already
  have in a real customer record, not something you'd infer purely from one
  session's clickstream.

**Confidence** isn't just "top score" — it blends two things: how dominant
the top state is over the runner-up (a session that's 90% comparer signal and
10% everything else should read more confident than one that's 40/35/25), and
how much total signal exists (2 events should never report high confidence,
even if they happen to point unambiguously one direction). See
`scoreSession()` for the exact formula, and `tests/ruleEngine.test.js` for the
behavior this is meant to guarantee — including a test that a single
`page_view` is *not* enough to confidently call someone a "Browser."

All scoring weights live in one object (`SIGNAL_WEIGHTS`) specifically so
they're easy to tune against real conversion data later without touching
control flow.

## Simulator (the bonus feature)

The frontend's Simulator tab is the interactive piece: load a demo archetype
(random synthetic-but-plausible event sequences per state, see
`shared/mockEvents.js`), or add individual events one at a time from a
dropdown, and watch:

- the score bars race between states in real time,
- the confidence percentage move,
- the LLM (or fallback) explanation and recommended nudge regenerate.

Every add/load action round-trips through the real API and real rule engine —
nothing in the UI fakes the classification client-side, so what you see in
the simulator is exactly what a production event stream would produce.

## Why no database dependency headache

Persistence uses Node's built-in `node:sqlite` (stable-ish/experimental since
Node 22.5) instead of `better-sqlite3`. `better-sqlite3` requires a native
compile step (`node-gyp`) that fails outright in restricted-network or
container environments without internet access to `nodejs.org` for headers —
exactly the kind of thing that silently breaks a `git clone && npm install`
for a reviewer. `node:sqlite` ships with Node itself: zero native deps, zero
install-time compilation, identical experience on any machine with Node 22.5+.
The `db.js` adapter wraps it in the same `.prepare().run()/.get()/.all()`
shape `better-sqlite3` uses, so swapping back is a ~5-line change if you'd
rather target an older Node version — see the comment at the top of
`backend/db.js`.

## What "production ready" means here, concretely

- **Persistence**: sessions/events/classifications are stored in SQLite, not
  memory — restart the server and history survives.
- **Graceful LLM degradation**: no API key, API timeout, malformed JSON
  response, or non-200 from Anthropic all fall through to a deterministic
  explanation template rather than crashing the request. The response always
  includes a `source` field (`llm`, `fallback`, `fallback_after_api_error`,
  etc.) so you can monitor how often the LLM path is actually firing.
- **Tests**: `tests/ruleEngine.test.js` covers the core scoring logic —
  archetype classification, the cart-abandoner false-positive guard, purchase
  resolving abandonment, and confidence scaling with signal volume. Run with
  `npm test` from `backend/` (uses Node's built-in test runner, no framework
  dependency).
- **Input validation & error handling** on every route; unhandled route
  errors are caught by an Express error middleware instead of crashing the
  process.
- **Containerized**: `docker-compose.yml` + per-service `Dockerfile`s for a
  one-command deploy (`docker compose up --build`). Note: the shipped compose
  file points the built frontend at `/api` via the dev proxy pattern; for a
  real production deploy behind a different origin, set `VITE_API_BASE` at
  frontend build time (see `frontend/src/api.js`).
- **Render/Vercel deployment**: the backend can be deployed as a Render web
  service from the repository root using `render.yaml`, and the frontend can
  be deployed from the `frontend/` directory as a Vercel static site. Set the
  frontend `VITE_API_BASE` environment variable to the backend public URL
  (e.g. `https://<your-backend>.onrender.com/api`).
- **No secrets committed**: `.env.example` documents the one optional secret;
  `.gitignore` excludes `.env` and the SQLite file.

## What I'd add with more time

- Real event ingestion (a `/track` endpoint + a tiny JS snippet) instead of
  only the simulator/bulk-load path, so this could sit behind an actual
  storefront.
- A/B tracking on nudges actually shown, so `defaultAction` copy can be
  scored against real conversion lift instead of being a static template.
- Session decay — right now a session's classification is a flat sum over
  all events; a real system would time-weight recent events more heavily.
- Auth + per-merchant data isolation for true multi-tenant use.

## Project structure

```
shared/
  states.js        # state taxonomy + default actions (used by both tiers)
  ruleEngine.js     # deterministic classification — the core logic
  mockEvents.js     # synthetic session generator for demos/tests
backend/
  server.js         # Express app
  db.js             # node:sqlite persistence layer
  routes/
    sessions.js      # CRUD + classify endpoints
    simulate.js      # mock session generation for the simulator
  services/
    llmExplainer.js  # Claude API call + grounded prompt + fallback
frontend/
  src/
    App.jsx
    api.js
    stateMeta.js      # colors/labels for rendering (presentation only)
    components/
      SessionSimulator.jsx
      EventTimeline.jsx
      ClassificationCard.jsx
      ScoreMeter.jsx
      SessionList.jsx
tests/
  ruleEngine.test.js
docker-compose.yml
```
