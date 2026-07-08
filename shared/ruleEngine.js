const { STATES } = require('./states');

/**
 * Weighted signal table.
 * Each event type contributes points toward one or more states.
 * Weights were chosen deliberately (not learned) so behavior is auditable
 * and explainable — a requirement for a rules engine that will drive
 * on-site nudges. Tune here as real conversion data comes in.
 */
const SIGNAL_WEIGHTS = {
  session_start:      {},
  page_view:           { browser: 1 },
  product_view:        { browser: 2, comparer: 1 },
  search:              { browser: 1, comparer: 2 },
  filter_applied:      { comparer: 3 },
  add_to_cart:         { cart_abandoner: 4, comparer: -1 },
  remove_from_cart:    { comparer: 2, discount_seeker: 1 },
  wishlist_add:        { comparer: 2, loyal_customer: 1 },
  coupon_page_view:    { discount_seeker: 4 },
  apply_coupon:        { discount_seeker: 5 },
  coupon_invalid:      { discount_seeker: 3 },
  checkout_start:      { cart_abandoner: 3 },
  checkout_abandon:    { cart_abandoner: 6 },
  purchase:            { loyal_customer: 5, cart_abandoner: -10, discount_seeker: -2 },
  review_view:         { comparer: 2 },
  exit_intent:         { cart_abandoner: 2, discount_seeker: 1 },
  return_visit:        { loyal_customer: 4 },
};

// Repeated product_view on the SAME product id is a strong "comparer" tell
// (spec-checking) rather than aimless "browser" tell, so we re-weight it
// dynamically in scoreSession() instead of the static table above.

const REPEAT_PRODUCT_VIEW_BONUS = { comparer: 2, browser: -1 };
const MULTI_CATEGORY_BONUS = { comparer: 2 };
const PAST_PURCHASE_BONUS = { loyal_customer: 6 };

function emptyScores() {
  return {
    browser: 0,
    comparer: 0,
    discount_seeker: 0,
    cart_abandoner: 0,
    loyal_customer: 0,
  };
}

/**
 * @param {Array} events - chronological array of {type, ts, meta} objects
 * @param {Object} sessionContext - {isReturningVisitor, pastPurchaseCount}
 * @returns {Object} { scores, topState, confidence, evidence: [{event, reason, states}] }
 */
function scoreSession(events, sessionContext = {}) {
  const scores = emptyScores();
  const evidence = [];
  const productViewCounts = {};
  const categoriesSeen = new Set();

  let hasAddToCart = false;
  let hasPurchase = false;
  let hasCheckoutAbandon = false;

  for (const evt of events) {
    const weights = SIGNAL_WEIGHTS[evt.type] || {};
    const reasons = [];

    for (const [state, weight] of Object.entries(weights)) {
      scores[state] = (scores[state] || 0) + weight;
      if (weight !== 0) reasons.push({ state, weight });
    }

    if (evt.type === 'product_view' && evt.meta?.productId) {
      productViewCounts[evt.meta.productId] = (productViewCounts[evt.meta.productId] || 0) + 1;
      if (productViewCounts[evt.meta.productId] > 1) {
        for (const [state, weight] of Object.entries(REPEAT_PRODUCT_VIEW_BONUS)) {
          scores[state] += weight;
        }
        reasons.push({ state: 'comparer', weight: REPEAT_PRODUCT_VIEW_BONUS.comparer, note: 'repeat product view' });
      }
      if (evt.meta.category) categoriesSeen.add(evt.meta.category);
    }

    if (evt.type === 'add_to_cart') hasAddToCart = true;
    if (evt.type === 'purchase') hasPurchase = true;
    if (evt.type === 'checkout_abandon') hasCheckoutAbandon = true;

    evidence.push({
      type: evt.type,
      ts: evt.ts,
      meta: evt.meta || null,
      contributedTo: reasons,
    });
  }

  if (categoriesSeen.size > 1) {
    scores.comparer += MULTI_CATEGORY_BONUS.comparer;
    evidence.push({ type: 'derived_signal', note: `Viewed products across ${categoriesSeen.size} categories`, contributedTo: [{ state: 'comparer', weight: MULTI_CATEGORY_BONUS.comparer }] });
  }

  // cart_abandoner requires an actual cart event with no purchase — guard
  // against false positives from checkout_start-only sessions with a live cart.
  if (!hasAddToCart && !hasCheckoutAbandon) {
    scores.cart_abandoner = Math.min(scores.cart_abandoner, 0);
  }
  if (hasPurchase) {
    scores.cart_abandoner = 0; // resolved, not abandoned
  }

  if (sessionContext.isReturningVisitor) {
    scores.loyal_customer += 3;
    evidence.push({ type: 'derived_signal', note: 'Returning visitor (context)', contributedTo: [{ state: 'loyal_customer', weight: 3 }] });
  }
  if (sessionContext.pastPurchaseCount > 0) {
    scores.loyal_customer += PAST_PURCHASE_BONUS.loyal_customer;
    evidence.push({ type: 'derived_signal', note: `${sessionContext.pastPurchaseCount} past purchase(s) on file`, contributedTo: [{ state: 'loyal_customer', weight: PAST_PURCHASE_BONUS.loyal_customer }] });
  }

  // Clamp negatives to 0 for readability/ranking; raw scores kept in evidence.
  const clamped = {};
  for (const [k, v] of Object.entries(scores)) clamped[k] = Math.max(0, v);

  const totalSignal = events.length;
  const sortedStates = Object.entries(clamped).sort((a, b) => b[1] - a[1]);
  const [topStateId, topScore] = sortedStates[0];
  const secondScore = sortedStates[1] ? sortedStates[1][1] : 0;

  let topState;
  let confidence;

  if (totalSignal < 2 || topScore === 0) {
    topState = STATES.NEW_UNCLASSIFIED;
    confidence = totalSignal === 0 ? 0 : Math.min(0.3, totalSignal * 0.1);
  } else {
    topState = Object.values(STATES).find((s) => s.id === topStateId);
    // Confidence blends (a) how dominant the top state is over the runner-up
    // and (b) how much total signal we have (more events = more confident).
    const dominance = topScore === 0 ? 0 : (topScore - secondScore) / topScore; // 0..1
    const volumeFactor = Math.min(1, totalSignal / 8); // saturates at 8 events
    confidence = Math.min(0.98, 0.35 + dominance * 0.4 + volumeFactor * 0.25);
    confidence = Math.round(confidence * 100) / 100;
  }

  return {
    scores: clamped,
    rawScores: scores,
    topState,
    confidence,
    evidence,
    signalCount: totalSignal,
  };
}

module.exports = { scoreSession, SIGNAL_WEIGHTS, emptyScores };
