'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ProductCard from './ProductCard';
import SectionHeader from './SectionHeader';

// Design tokens: keep in sync with the homepage
const PRIMARY = '#6B0D3B';
const GOLD = '#D4AF37';
const INK_FAINT = '#6C6C6C';
const HAIRLINE = '#F6CFDD';
const BLUSH_SOFT = 'rgba(253, 231, 239, 0.6)';
const PAPER = '#FFF9F4';
const FONT_SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

// Where the "Explore All Collections" button goes.
const SHOP_ALL_HREF = '/products';

// Each list item is { card, sizes }: `card` is the product card data and
// `sizes` are the sizes that are in stock for that product.
// `children` (the Combo Offers section) is shown between Best Sellers and Top Sellers.
export default function HomeProductSections({ newArrivals, bestSellers, topSellers, sizes, children }) {
  const [size, setSize] = useState('');

  const filter = (list) => (size ? list.filter((item) => item.sizes.includes(size)) : list);
  const newItems = filter(newArrivals);
  const bestItems = filter(bestSellers);
  const topItems = filter(topSellers);

  const nothingMatches = size && !newItems.length && !bestItems.length && !topItems.length;

  return (
    <>
      {/* ── Size filter: pick a size and only that size is shown below ── */}
      {/* {sizes.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pt-6">
          <div
            className="flex items-center gap-3 py-3"
            style={{ borderTop: `1px solid ${HAIRLINE}`, borderBottom: `1px solid ${HAIRLINE}` }}
          >
            <span
              className="shrink-0 text-[11px] font-bold uppercase tracking-[2px]"
              style={{ color: INK_FAINT, fontFamily: FONT_SANS }}
            >
              Shop by size
            </span>
            <div className="flex gap-2 overflow-x-auto no-scrollbar py-0.5">
              {['', ...sizes].map((s) => {
                const active = s === size;
                return (
                  <button
                    key={s || 'all'}
                    type="button"
                    onClick={() => setSize(s)}
                    aria-pressed={active}
                    className={`shrink-0 min-w-[40px] h-9 px-3.5 inline-flex items-center justify-center rounded-full border text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#6B0D3B] border-[#6B0D3B] text-[#FFF9F4]'
                        : 'border-[#F6CFDD] text-[#2E1A27] hover:bg-[#FDE7EF]'
                    }`}
                    style={{ fontFamily: FONT_SANS }}
                  >
                    {s || 'All'}
                  </button>
                );
              })}
            </div>
          </div>

          {nothingMatches && (
            <div className="text-center py-12">
              <p className="text-base font-medium" style={{ color: PRIMARY, fontFamily: FONT_SANS }}>
                No styles available in size {size} right now.
              </p>
              <button
                type="button"
                onClick={() => setSize('')}
                className="mt-2 text-sm underline"
                style={{ color: PRIMARY, fontFamily: FONT_SANS }}
              >
                Show all sizes
              </button>
            </div>
          )}
        </section>
      )} */}

      {/* ── New Arrivals: sticky intro panel on the left, product grid on the right ── */}
      {newItems.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 py-14">
          <div className="grid lg:grid-cols-[300px_1fr] gap-8 lg:gap-10 items-start">
            <aside
              className="lg:sticky lg:top-32 p-8 text-center lg:text-left"
              style={{ background: PRIMARY, borderRadius: '4px' }}
            >
              <p
                className="text-[11px] font-bold uppercase tracking-[3px]"
                style={{ color: GOLD, fontFamily: FONT_SANS }}
              >
                Just landed
              </p>
              <h2
                className="mt-3 text-3xl leading-tight"
                style={{ color: PAPER, fontFamily: FONT_SERIF, fontWeight: 400 }}
              >
                New Arrivals
              </h2>
              <span className="block mt-4 h-px w-12 mx-auto lg:mx-0" style={{ background: GOLD }} />
              <p
                className="mt-4 text-[13px] leading-relaxed font-light"
                style={{ color: 'rgba(255,249,244,0.78)', fontFamily: FONT_SANS }}
              >
                Fresh styles, straight from the loom. Be the first to wear what&rsquo;s new this season.
              </p>
              <Link
                href="/products?sort=newarrival"
                className="inline-flex items-center gap-2 mt-6 px-6 py-3 text-[12px] font-bold tracking-[2px] uppercase transition-colors bg-[#D4AF37] hover:bg-[#FFF9F4] text-[#2E1A27]"
                style={{ fontFamily: FONT_SANS }}
              >
                Shop new <ArrowRight size={14} />
              </Link>
            </aside>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6">
              {newItems.map((item) => (
                <ProductCard key={item.card._id} product={item.card} />
              ))}
            </div>
          </div>

          {/* Explore all collections CTA, right after New Arrivals */}
          <div className="mt-12 flex justify-center">
            <Link
              href={SHOP_ALL_HREF}
              className="group inline-flex items-center gap-2 px-8 py-3 text-[12px] font-bold uppercase tracking-[3px] transition-colors duration-300 hover:bg-[#6B0D3B] hover:text-[#FFF9F4]"
              style={{
                color: PRIMARY,
                border: `1px solid ${PRIMARY}`,
                borderRadius: '4px',
                fontFamily: FONT_SANS,
              }}
            >
              Explore All Collections
              <ArrowRight
                size={14}
                className="transition-transform duration-300 group-hover:translate-x-1"
              />
            </Link>
          </div>
        </section>
      )}

      {/* ── Best Sellers: swipeable row with big outlined rank numbers ── */}
      {bestItems.length > 0 && (
        <section className="py-14 border-t" style={{ background: BLUSH_SOFT, borderColor: HAIRLINE }}>
          <div className="max-w-6xl mx-auto px-4">
            <SectionHeader
              eyebrow="Most loved"
              title="Best Sellers"
              href="/products?sort=bestselling"
            />

            <div className="flex gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
              {bestItems.map((item, i) => (
                <div
                  key={item.card._id}
                  className="shrink-0 snap-start w-[200px] sm:w-[230px] lg:w-[250px]"
                >
                  <span
                    className="block mb-2 text-[48px] leading-none select-none"
                    style={{
                      fontFamily: FONT_SERIF,
                      color: 'transparent',
                      WebkitTextStroke: `1px ${PRIMARY}`,
                    }}
                    aria-hidden="true"
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <ProductCard product={item.card} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Combo Offers (rendered by the page, not affected by the size filter) */}
      {children}

      {/* ── Top Sellers: full-width burgundy band, cards on cream tiles ── */}
      {topItems.length > 0 && (
        <section className="py-16" style={{ background: PRIMARY }}>
          <div className="max-w-6xl mx-auto px-4">
            <SectionHeader
              eyebrow="Customer favourites"
              title="Top Sellers"
              href="/products"
              linkLabel="Shop all"
              light
            />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {topItems.map((item) => (
                <div
                  key={item.card._id}
                  className="p-3 sm:p-4"
                  style={{ background: PAPER, borderRadius: '4px' }}
                >
                  <ProductCard product={item.card} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}