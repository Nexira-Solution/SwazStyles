// lib/shipping.js  (FULL FILE)
// Single source of truth for shipping.
// Used by BOTH:
//   - POST /api/admin/settings   (checkout page shipping estimate)
//   - buildOrderItemsAndTotals   (amount charged through Razorpay / stored on the order)
//
// Rules:
//   0. If the customer's state has a rule with enabled === false -> not deliverable.
//   1. Effective values = state override if set (not null/undefined), else global.
//   2. PIECE pricing (when basePieceCharge > 0):
//        cost = basePieceCharge + extraPieceCharge x (pieces - 1)
//   3. Otherwise weight pricing, then the flat defaultShippingCharge.
//   4. Free if:
//        - allItemsFree, OR
//        - freeShippingPieces > 0 and paid pieces >= it, OR
//        - freeShippingAbove > 0 and subtotal >= it.

const norm = (s) => String(s || '').trim().toLowerCase();
const has = (v) => v !== null && v !== undefined && v !== '';

export function findStateRule(settings, state) {
  if (!state) return null;
  const target = norm(state);
  return (settings?.stateShipping || []).find((r) => norm(r.state) === target) || null;
}

export function calculateShipping(
  settings,
  { subtotal, totalQty, totalWeightGrams: weightIn, state, allItemsFree = false }
) {
  const rule = findStateRule(settings, state);
  const pick = (key) => (has(rule?.[key]) ? Number(rule[key]) : Number(settings?.[key]) || 0);

  const weightPerPiece = Number(settings?.weightPerPiece) || 0; // grams, global only
  const pricePerKg = pick('pricePerKg');
  const defaultShippingCharge = pick('defaultShippingCharge');
  const freeShippingAbove = pick('freeShippingAbove');
  const basePieceCharge = pick('basePieceCharge');
  const extraPieceCharge = pick('extraPieceCharge');
  const freeShippingPieces = pick('freeShippingPieces');
  const qty = Number(totalQty) || 0;
  const manualWeight = Number(weightIn) || 0;

  const common = {
    freeShippingAbove,
    freeShippingPieces,
    basePieceCharge,
    extraPieceCharge,
    weightPerPiece,
    pricePerKg,
    defaultShippingCharge,
  };

  // State switched off: no delivery, no price.
  if (rule && rule.enabled === false) {
    return {
      ...common,
      deliverable: false,
      shippingCost: 0,
      piecesToFree: 0,
      totalWeightGrams: 0,
      billableKg: 0,
      usedFallback: false,
      freeByProduct: false,
      state: rule.state,
      stateRuleApplied: true,
    };
  }

  const byPiece = basePieceCharge > 0;
  const byWeight = !byPiece && pricePerKg > 0 && (manualWeight > 0 || weightPerPiece > 0);

  let totalWeightGrams = 0;
  let billableKg = 0;
  let baseCost;

  if (byPiece) {
    baseCost = qty > 0 ? basePieceCharge + extraPieceCharge * (qty - 1) : 0;
  } else if (byWeight) {
    totalWeightGrams = manualWeight > 0 ? manualWeight : qty * weightPerPiece;
    billableKg = totalWeightGrams > 0 ? Math.max(1, Math.ceil(totalWeightGrams / 1000)) : 0;
    baseCost = billableKg * pricePerKg;
  } else {
    baseCost = defaultShippingCharge;
  }

  const freeByAmount = freeShippingAbove > 0 && Number(subtotal) >= freeShippingAbove;
  const freeByPieces = freeShippingPieces > 0 && qty >= freeShippingPieces;
  const isFree = allItemsFree || freeByAmount || freeByPieces;

  return {
    ...common,
    deliverable: true,
    shippingCost: isFree ? 0 : baseCost,
    piecesToFree: !isFree && freeShippingPieces > 0 ? freeShippingPieces - qty : 0,
    totalWeightGrams,
    billableKg,
    usedFallback: !byPiece && !byWeight,
    freeByProduct: !!allItemsFree,
    state: rule?.state || state || '',
    stateRuleApplied: Boolean(rule),
  };
}
