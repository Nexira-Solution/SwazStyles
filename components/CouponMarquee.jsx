'use client';

import { useEffect, useState } from 'react';
import { Tag, Truck, Sparkles } from 'lucide-react';
import { MARQUEE_DEFAULTS } from '@/lib/marquee';

// Palette: #6B0D3B #E60062 #C9A0DC #FDE7EF #FFF9F4 #D4AF37 #2E1A27 #6C6C6C
// Keep these tokens in sync with Navbar if you tweak the palette.
const BG = '#6B0D3B';                       // deep burgundy bar
const TEXT = '#FFF9F4';                     // cream text
const TEXT_FAINT = 'rgba(255, 249, 244, 0.65)';
const ACCENT = '#D4AF37';                   // gold icons / coupon code underline

// A quiet serif, matched to the wordmark used elsewhere on the site,
// so the marquee reads as part of the same brand rather than generic UI text.
const FONT = "Georgia, 'Times New Roman', serif";

// Replaces {placeholders} in a template with values. Unknown ones are left as typed.
const fill = (tpl, vars) =>
  String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

export default function CouponMarquee() {
  const [coupons, setCoupons] = useState([]);
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    fetch('/api/coupons?active=true')
      .then((r) => r.json())
      .then((d) => setCoupons(d.coupons || []))
      .catch(() => {});

    fetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => setSettings(d.settings || {}))
      .catch(() => {});
  }, []);

  const m = { ...MARQUEE_DEFAULTS, ...(settings?.marquee || {}) };
  if (!m.enabled) return null;

  const freeAbove = Number(settings?.freeShippingAbove) || 0;

  const allItems = [
    ...(m.showCoupons ? coupons.map((c) => ({ ...c, kind: 'coupon' })) : []),
    ...(m.showFreeShipping && freeAbove > 0 && m.freeShippingText
      ? [{ kind: 'freeshipping', text: fill(m.freeShippingText, { amount: freeAbove }) }]
      : []),
    ...(m.customMessages || []).filter(Boolean).map((text) => ({ kind: 'custom', text }))
  ];
  if (!allItems.length) return null;

  const items = [...allItems, ...allItems];

  // Renders the coupon template, styling {code} as the gold underlined code.
  function renderCoupon(c) {
    const discount = c.type === 'percent' ? `${c.value}%` : `₹${c.value}`;
    const parts = fill(m.couponText, { discount, min: c.minOrderValue }).split('{code}');
    return parts.map((part, idx) => (
      <span key={idx}>
        {part}
        {idx < parts.length - 1 && (
          <span className="italic px-1.5" style={{ color: ACCENT, borderBottom: `1px solid ${ACCENT}` }}>
            {c.code}
          </span>
        )}
      </span>
    ));
  }

  return (
    <div className="relative overflow-hidden py-2" style={{ background: BG }}>
      {/* Fade edges */}
      <div
        className="pointer-events-none absolute left-0 top-0 bottom-0 w-12 z-10"
        style={{ background: `linear-gradient(to right, ${BG}, transparent)` }}
      />
      <div
        className="pointer-events-none absolute right-0 top-0 bottom-0 w-12 z-10"
        style={{ background: `linear-gradient(to left, ${BG}, transparent)` }}
      />

      <div className="flex animate-marquee whitespace-nowrap w-max">
        {items.map((c, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-2 mx-8 text-[12px] tracking-[0.3px]"
            style={{ color: TEXT, fontFamily: FONT }}
          >
            {i > 0 && <span className="mr-4" style={{ color: ACCENT }}>—</span>}

            {c.kind === 'freeshipping' && (
              <>
                <Truck size={12} strokeWidth={1.25} className="shrink-0" style={{ color: ACCENT }} />
                {c.text}
              </>
            )}

            {c.kind === 'custom' && (
              <>
                <Sparkles size={12} strokeWidth={1.25} className="shrink-0" style={{ color: ACCENT }} />
                {c.text}
              </>
            )}

            {c.kind === 'coupon' && (
              <>
                <Tag size={12} strokeWidth={1.25} className="shrink-0" style={{ color: ACCENT }} />
                {renderCoupon(c)}
                {c.minOrderValue > 0 && m.couponMinText && (
                  <span style={{ color: TEXT_FAINT }}>
                    {' '}{fill(m.couponMinText, { min: c.minOrderValue })}
                  </span>
                )}
              </>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}