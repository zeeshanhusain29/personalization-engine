const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreSession } = require('../shared/ruleEngine');
const { generateMockSession } = require('../shared/mockEvents');

function ts(offset) {
  return new Date(Date.now() - offset * 1000).toISOString();
}

test('empty session classifies as insufficient signal', () => {
  const result = scoreSession([]);
  assert.equal(result.topState.id, 'new_unclassified');
  assert.equal(result.confidence, 0);
});

test('single page view is insufficient signal, not a strong browser classification', () => {
  const result = scoreSession([{ type: 'page_view', ts: ts(10) }]);
  assert.equal(result.topState.id, 'new_unclassified');
});

test('repeated product views on same product classify as comparer', () => {
  const events = [
    { type: 'product_view', ts: ts(90), meta: { productId: 'rs-101', category: 'running-shoes' } },
    { type: 'filter_applied', ts: ts(70), meta: { filter: 'price' } },
    { type: 'product_view', ts: ts(50), meta: { productId: 'rs-101', category: 'running-shoes' } },
    { type: 'review_view', ts: ts(30), meta: { productId: 'rs-101' } },
  ];
  const result = scoreSession(events);
  assert.equal(result.topState.id, 'comparer');
  assert.ok(result.confidence > 0.3);
});

test('coupon page visit + invalid coupon classifies as discount_seeker', () => {
  const events = [
    { type: 'product_view', ts: ts(60), meta: { productId: 'jk-201', category: 'jackets' } },
    { type: 'coupon_page_view', ts: ts(50) },
    { type: 'add_to_cart', ts: ts(40), meta: { productId: 'jk-201' } },
    { type: 'apply_coupon', ts: ts(30), meta: { code: 'SAVE10' } },
    { type: 'coupon_invalid', ts: ts(20), meta: { code: 'SAVE10' } },
  ];
  const result = scoreSession(events);
  assert.equal(result.topState.id, 'discount_seeker');
});

test('add to cart + checkout abandon classifies as cart_abandoner', () => {
  const events = [
    { type: 'product_view', ts: ts(80), meta: { productId: 'bp-301', category: 'backpacks' } },
    { type: 'add_to_cart', ts: ts(60), meta: { productId: 'bp-301' } },
    { type: 'checkout_start', ts: ts(40) },
    { type: 'exit_intent', ts: ts(30) },
    { type: 'checkout_abandon', ts: ts(20) },
  ];
  const result = scoreSession(events);
  assert.equal(result.topState.id, 'cart_abandoner');
});

test('purchase resolves cart_abandoner signal to zero', () => {
  const events = [
    { type: 'add_to_cart', ts: ts(60), meta: { productId: 'ac-401' } },
    { type: 'checkout_start', ts: ts(40) },
    { type: 'purchase', ts: ts(20), meta: { orderId: 'ord-1' } },
  ];
  const result = scoreSession(events);
  assert.equal(result.rawScores.cart_abandoner <= 0, true);
});

test('purchase + returning visitor context classifies as loyal_customer', () => {
  const events = [
    { type: 'product_view', ts: ts(60), meta: { productId: 'ac-401', category: 'accessories' } },
    { type: 'add_to_cart', ts: ts(40), meta: { productId: 'ac-401' } },
    { type: 'purchase', ts: ts(20), meta: { orderId: 'ord-2' } },
  ];
  const result = scoreSession(events, { isReturningVisitor: true, pastPurchaseCount: 2 });
  assert.equal(result.topState.id, 'loyal_customer');
});

test('cart_abandoner is never triggered without an actual cart/checkout event', () => {
  const events = [
    { type: 'product_view', ts: ts(60), meta: { productId: 'rs-101', category: 'running-shoes' } },
    { type: 'exit_intent', ts: ts(30) },
  ];
  const result = scoreSession(events);
  assert.notEqual(result.topState.id, 'cart_abandoner');
});

test('confidence increases with more corroborating signal', () => {
  const thin = scoreSession([
    { type: 'coupon_page_view', ts: ts(30) },
  ]);
  const thick = scoreSession([
    { type: 'coupon_page_view', ts: ts(90) },
    { type: 'add_to_cart', ts: ts(70), meta: { productId: 'x' } },
    { type: 'apply_coupon', ts: ts(50) },
    { type: 'coupon_invalid', ts: ts(40) },
    { type: 'remove_from_cart', ts: ts(30), meta: { productId: 'x' } },
  ]);
  assert.ok(thick.confidence >= thin.confidence);
});

test('mock generator produces sessions that classify as their intended archetype', () => {
  const archetypes = ['browser', 'comparer', 'discount_seeker', 'cart_abandoner', 'loyal_customer'];
  for (const archetype of archetypes) {
    const events = generateMockSession(archetype);
    const result = scoreSession(events);
    assert.equal(
      result.topState.id,
      archetype,
      `expected ${archetype} archetype to classify as ${archetype}, got ${result.topState.id}`
    );
  }
});
