// Defaults + placeholders for the top marquee bar.
// Placeholders: {code} {discount} {min} {amount}
export const MARQUEE_DEFAULTS = {
  enabled: true,
  showCoupons: true,
  showFreeShipping: true,
  freeShippingText: 'Free shipping on orders above ₹{amount}',
  couponText: 'Use {code} for {discount} off',
  couponMinText: 'on orders above ₹{min}', // shown only when the coupon has a minimum; blank = hide
  customMessages: []
};

export const MARQUEE_MAX_LEN = 200;
export const MARQUEE_MAX_CUSTOM = 10;