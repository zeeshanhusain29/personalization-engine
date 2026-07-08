export const STATE_META = {
  browser: { label: 'Browser', color: 'var(--accent-browser)' },
  comparer: { label: 'Comparer', color: 'var(--accent-comparer)' },
  discount_seeker: { label: 'Discount Seeker', color: 'var(--accent-discount)' },
  cart_abandoner: { label: 'Cart Abandoner', color: 'var(--accent-abandoner)' },
  loyal_customer: { label: 'Loyal Customer', color: 'var(--accent-loyal)' },
  new_unclassified: { label: 'Insufficient Signal', color: 'var(--accent-neutral)' },
};

export const EVENT_TYPES = [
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

export const ARCHETYPES = [
  { id: 'random', label: 'Random mix' },
  { id: 'browser', label: 'Browser' },
  { id: 'comparer', label: 'Comparer' },
  { id: 'discount_seeker', label: 'Discount seeker' },
  { id: 'cart_abandoner', label: 'Cart abandoner' },
  { id: 'loyal_customer', label: 'Loyal customer' },
];
