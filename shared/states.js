/**
 * Shopper state taxonomy.
 * Each state has a display label, a default site action/nudge template,
 * and metadata used by the UI.
 */

const STATES = {
  BROWSER: {
    id: 'browser',
    label: 'Browser',
    description: 'Early-stage, low-commitment exploration. No cart activity yet.',
    defaultAction: 'Show lightweight social proof and a low-friction email capture (10% off) instead of a hard sell.',
  },
  COMPARER: {
    id: 'comparer',
    label: 'Comparer',
    description: 'Actively evaluating options — repeat views, filters, spec/review checking.',
    defaultAction: 'Surface a comparison table or "why customers choose us" module; highlight differentiators (warranty, reviews, delivery speed).',
  },
  DISCOUNT_SEEKER: {
    id: 'discount_seeker',
    label: 'Discount Seeker',
    description: 'Price-sensitive — coupon page visits, failed/removed promo codes, sale-filter usage.',
    defaultAction: 'Trigger a time-boxed, targeted discount or free-shipping nudge rather than a sitewide banner, to protect margin.',
  },
  CART_ABANDONER: {
    id: 'cart_abandoner',
    label: 'Cart Abandoner',
    description: 'Added to cart or started checkout, then disengaged.',
    defaultAction: 'Trigger exit-intent modal with cart contents + urgency (stock/price hold) and schedule an abandoned-cart email/SMS sequence.',
  },
  LOYAL_CUSTOMER: {
    id: 'loyal_customer',
    label: 'Loyal Customer',
    description: 'Repeat visitor/purchaser with an established relationship to the brand.',
    defaultAction: 'Skip discount nudges; surface loyalty perks, early access, or replenishment reminders to protect LTV and margin.',
  },
  NEW_UNCLASSIFIED: {
    id: 'new_unclassified',
    label: 'Insufficient Signal',
    description: 'Not enough events yet to classify confidently.',
    defaultAction: 'Keep observing. Default to neutral, non-intrusive UX (no popups) until more signal accumulates.',
  },
};

const EVENT_TYPES = [
  'session_start',
  'page_view',
  'product_view',
  'search',
  'filter_applied',
  'add_to_cart',
  'remove_from_cart',
  'wishlist_add',
  'coupon_page_view',
  'apply_coupon',
  'coupon_invalid',
  'checkout_start',
  'checkout_abandon',
  'purchase',
  'review_view',
  'exit_intent',
  'return_visit',
];

module.exports = { STATES, EVENT_TYPES };
