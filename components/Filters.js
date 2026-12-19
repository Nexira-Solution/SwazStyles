'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { ChevronDown } from 'lucide-react';

// Palette: #6B0D3B #E60062 #C9A0DC #FDE7EF #FFF9F4 #D4AF37 #2E1A27 #6C6C6C
const INK = '#2E1A27';
const INK_FAINT = '#6C6C6C';
const GOLD = '#D4AF37';
const HAIRLINE = '#F0D3DF';   // slightly deeper pink so the lines stay visible on cream
const BACKGROUND = '#FFF9F4';

export default function Filters({ sort, size = '', sizes = [], onSortChange }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Any filter change keeps the other filters and goes back to page 1.
  const update = (key, value) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.set('page', '1');
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleSort = (value) => {
    if (typeof onSortChange === 'function') onSortChange(value);
    else update('sort', value);
  };

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3 px-1"
      style={{ background: BACKGROUND, borderBottom: `1px solid ${HAIRLINE}` }}
    >
      {/* Size */}
      {sizes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by size">
          <span
            className="text-[11px] font-normal tracking-[1.5px] uppercase mr-1"
            style={{ color: INK_FAINT }}
          >
            Size
          </span>
          {sizes.map((s) => {
            const active = s === size;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => update('size', active ? '' : s)} // click again to clear
                className="min-w-[34px] px-2.5 py-1 text-[12px] tracking-wide transition-colors"
                style={{
                  color: active ? BACKGROUND : INK,
                  background: active ? INK : 'transparent',
                  border: `1px solid ${active ? INK : HAIRLINE}`,
                }}
                onMouseEnter={(e) => { if (!active) e.currentTarget.style.borderColor = GOLD; }}
                onMouseLeave={(e) => { if (!active) e.currentTarget.style.borderColor = HAIRLINE; }}
              >
                {s}
              </button>
            );
          })}
          {size && (
            <button
              type="button"
              onClick={() => update('size', '')}
              className="text-[11px] tracking-wide underline underline-offset-2 ml-1"
              style={{ color: INK_FAINT }}
            >
              Clear
            </button>
          )}
        </div>
      ) : (
        <span />
      )}

      {/* Sort */}
      <div className="flex items-center gap-2.5 shrink-0 ml-auto">
        <span
          className="text-[11px] font-normal tracking-[1.5px] uppercase"
          style={{ color: INK_FAINT }}
        >
          Sort
        </span>

        <div className="relative">
          <select
            value={sort}
            onChange={(e) => handleSort(e.target.value)}
            className="appearance-none bg-transparent outline-none text-[12px] tracking-wide pr-6 py-1"
            style={{ color: INK, borderBottom: `1px solid ${HAIRLINE}` }}
            onFocus={(e) => (e.currentTarget.style.borderBottomColor = GOLD)}
            onBlur={(e) => (e.currentTarget.style.borderBottomColor = HAIRLINE)}
          >
            <option value="newarrival">New Arrival</option>
            <option value="bestselling">Best Selling</option>
            <option value="priceLow">Price: Low to High</option>
            <option value="priceHigh">Price: High to Low</option>
          </select>
          <ChevronDown
            size={12}
            strokeWidth={1.5}
            className="absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: INK_FAINT }}
          />
        </div>
      </div>
    </div>
  );
}