const CATEGORIES = ['running-shoes', 'jackets', 'backpacks', 'accessories'];
const PRODUCT_IDS = {
  'running-shoes': ['rs-101', 'rs-102', 'rs-103'],
  jackets: ['jk-201', 'jk-202'],
  backpacks: ['bp-301', 'bp-302'],
  accessories: ['ac-401', 'ac-402', 'ac-403'],
};

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function ts(offsetSeconds) {
  return new Date(Date.now() - offsetSeconds * 1000).toISOString();
}

/**
 * Generates a plausible event sequence biased toward a given archetype,
 * for demos and tests. `archetype` is optional — omit for a random mix.
 */
function generateMockSession(archetype = 'random', seedTime = 900) {
  const events = [];
  let t = seedTime;
  const step = () => (t -= Math.floor(Math.random() * 40 + 10));

  events.push({ type: 'session_start', ts: ts(t) });

  const addProductView = (category, productId) => {
    events.push({ type: 'product_view', ts: ts(step()), meta: { category, productId } });
  };

  if (archetype === 'browser') {
    const cat = pick(CATEGORIES);
    events.push({ type: 'page_view', ts: ts(step()) });
    addProductView(cat, pick(PRODUCT_IDS[cat]));
    events.push({ type: 'page_view', ts: ts(step()) });
    addProductView(cat, pick(PRODUCT_IDS[cat]));
  } else if (archetype === 'comparer') {
    const cat = pick(CATEGORIES);
    const ids = PRODUCT_IDS[cat];
    addProductView(cat, ids[0]);
    addProductView(cat, ids[1]);
    events.push({ type: 'filter_applied', ts: ts(step()), meta: { filter: 'price_low_high' } });
    addProductView(cat, ids[0]); // repeat view
    events.push({ type: 'review_view', ts: ts(step()), meta: { productId: ids[0] } });
    addProductView(cat, ids[1]); // repeat view
  } else if (archetype === 'discount_seeker') {
    const cat = pick(CATEGORIES);
    addProductView(cat, pick(PRODUCT_IDS[cat]));
    events.push({ type: 'coupon_page_view', ts: ts(step()) });
    events.push({ type: 'add_to_cart', ts: ts(step()), meta: { productId: pick(PRODUCT_IDS[cat]) } });
    events.push({ type: 'apply_coupon', ts: ts(step()), meta: { code: 'SAVE10' } });
    events.push({ type: 'coupon_invalid', ts: ts(step()), meta: { code: 'SAVE10' } });
  } else if (archetype === 'cart_abandoner') {
    const cat = pick(CATEGORIES);
    addProductView(cat, pick(PRODUCT_IDS[cat]));
    events.push({ type: 'add_to_cart', ts: ts(step()), meta: { productId: pick(PRODUCT_IDS[cat]) } });
    events.push({ type: 'checkout_start', ts: ts(step()) });
    events.push({ type: 'exit_intent', ts: ts(step()) });
    events.push({ type: 'checkout_abandon', ts: ts(step()) });
  } else if (archetype === 'loyal_customer') {
    const cat = pick(CATEGORIES);
    addProductView(cat, pick(PRODUCT_IDS[cat]));
    events.push({ type: 'add_to_cart', ts: ts(step()), meta: { productId: pick(PRODUCT_IDS[cat]) } });
    events.push({ type: 'purchase', ts: ts(step()), meta: { orderId: 'ord-' + Math.floor(Math.random() * 9000) } });
  } else {
    // random mix
    const n = 3 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) {
      const cat = pick(CATEGORIES);
      addProductView(cat, pick(PRODUCT_IDS[cat]));
    }
  }

  return events;
}

module.exports = { generateMockSession, CATEGORIES, PRODUCT_IDS };
