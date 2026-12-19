// app/api/admin/settings/route.js  (FULL FILE)
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { dbConnect } from '@/lib/mongodb';
import Settings from '@/models/Settings';
import { requireAdmin } from '@/lib/apiAuth';
import { calculateShipping } from '@/lib/shipping';
import { computeCartWeight } from '@/lib/cartWeight';
import { getYouTubeId } from '@/lib/youtube';
import { MARQUEE_DEFAULTS, MARQUEE_MAX_LEN, MARQUEE_MAX_CUSTOM } from '@/lib/marquee';

const numOrNull = (v) =>
  v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v);

// Cleans the state rules coming from the admin form: trims names, drops
// blanks, de-duplicates (last one wins), converts empty inputs to null.
function sanitizeStateShipping(list) {
  if (!Array.isArray(list)) return [];
  const map = new Map();
  for (const r of list) {
    const state = String(r?.state || '').trim();
    if (!state) continue;
    map.set(state.toLowerCase(), {
      state,
      enabled: r.enabled !== false,
      pricePerKg: numOrNull(r.pricePerKg),
      defaultShippingCharge: numOrNull(r.defaultShippingCharge),
      freeShippingAbove: numOrNull(r.freeShippingAbove),
      basePieceCharge: numOrNull(r.basePieceCharge),
      extraPieceCharge: numOrNull(r.extraPieceCharge),
      freeShippingPieces: numOrNull(r.freeShippingPieces)
    });
  }
  return [...map.values()];
}

// Cleans the YouTube live links: trims, caps title length, and blanks any
// URL that isn't a valid YouTube link.
function sanitizeLiveStreams(ls) {
  const out = {};
  for (const day of ['yesterday', 'today', 'tomorrow']) {
    const url = String(ls?.[day]?.url || '').trim();
    out[day] = {
      title: String(ls?.[day]?.title || '').trim().slice(0, 120),
      url: getYouTubeId(url) ? url : ''
    };
  }
  return out;
}

// Cleans the marquee settings: trims, caps length, falls back to defaults
// for blank main templates, drops empty custom messages.
function sanitizeMarquee(m) {
  const d = MARQUEE_DEFAULTS;
  const clean = (v) => String(v ?? '').trim().slice(0, MARQUEE_MAX_LEN);
  return {
    enabled: m?.enabled !== false,
    showCoupons: m?.showCoupons !== false,
    showFreeShipping: m?.showFreeShipping !== false,
    freeShippingText: clean(m?.freeShippingText) || d.freeShippingText,
    couponText: clean(m?.couponText) || d.couponText,
    couponMinText: clean(m?.couponMinText), // blank is allowed = hide the "min order" part
    customMessages: Array.isArray(m?.customMessages)
      ? m.customMessages.map(clean).filter(Boolean).slice(0, MARQUEE_MAX_CUSTOM)
      : []
  };
}

export async function GET() {
  await dbConnect();
  let settings = await Settings.findOne({ key: 'global' });
  if (!settings) settings = await Settings.create({ key: 'global' });
  return NextResponse.json({ settings });
}

export const PUT = requireAdmin(async (req) => {
  await dbConnect();
  const body = await req.json();
  if ('stateShipping' in body) body.stateShipping = sanitizeStateShipping(body.stateShipping);
  if ('liveStreams' in body) body.liveStreams = sanitizeLiveStreams(body.liveStreams);
  if ('marquee' in body) body.marquee = sanitizeMarquee(body.marquee);
  const settings = await Settings.findOneAndUpdate({ key: 'global' }, body, { new: true, upsert: true });
  revalidatePath('/'); // homepage uses ISR (600s), so refresh it right away
  return NextResponse.json({ settings });
});

// POST /api/admin/settings — used by checkout to calculate shipping.
// Body: { subtotal, totalQty, state, items }
//   subtotal — cart subtotal in ₹ (after discount), for the free-shipping threshold.
//   totalQty — total physical pieces in the cart (used only when `items` is not sent).
//   state    — customer's delivery state: state-wise rates / blocking / per-product free shipping.
//   items    — cart lines; pieces and weight are computed server-side.
//              Products with free shipping (for this state) are left out.
export async function POST(req) {
  try {
    const { subtotal, totalQty, state, items } = await req.json();

    await dbConnect();
    const settings = await Settings.findOne({ key: 'global' }).lean();
    if (!settings) {
      return NextResponse.json({ error: 'Settings not configured' }, { status: 500 });
    }

    let totalWeightGrams = 0;
    let shippablePieces = Number(totalQty) || 0;
    let allItemsFree = false;

    if (Array.isArray(items) && items.length) {
      const result = await computeCartWeight(items, Number(settings.weightPerPiece) || 0, state);
      totalWeightGrams = result.totalGrams;
      shippablePieces = result.totalPieces; // paid pieces only
      allItemsFree = result.allFree;
    }

    return NextResponse.json(
      calculateShipping(settings, {
        subtotal,
        totalQty: shippablePieces,
        totalWeightGrams,
        state,
        allItemsFree
      })
    );
  } catch (err) {
    console.error('Shipping calculate error:', err);
    return NextResponse.json({ error: 'Could not calculate shipping' }, { status: 500 });
  }
}