'use client';

import Image from 'next/image';

// Design tokens — same burgundy / pink / gold system as the rest of the storefront.
// Palette: #6B0D3B #E60062 #C9A0DC #FDE7EF #FFF9F4 #D4AF37 #2E1A27 #6C6C6C
const INK = '#2E1A27';
const INK_SOFT = '#6C6C6C';
const PRIMARY = '#6B0D3B';      // selected chips, low-stock notes
const LINE = '#F0D3DF';         // slightly deeper pink so borders stay visible on cream
const BACKGROUND = '#FFF9F4';
const WASH = '#FDE7EF';         // image placeholder fill (light pink tint)
const DISABLED = '#B8A5AF';     // text on sold-out options (muted plum-grey)

// Colour options shown as photo thumbnails (the first image of each variant).
// Falls back to the colour hex when a variant has no photo.
function ImageSelector({ label, variants, activeVariant, onChange }) {
  return (
    <div>
      <p className="text-sm mb-2.5" style={{ color: INK_SOFT }}>
        {label}{' '}
        <span className="font-medium" style={{ color: INK }}>{activeVariant?.color}</span>
      </p>

      <div className="flex gap-3 flex-wrap">
        {variants.map((v, i) => {
          const isActive = activeVariant?._id === v._id;
          const image = v.images?.[0];
          const name = v.color?.trim() || `Option ${i + 1}`;
          // Sold-out colours stay clickable so shoppers can still view the photos
          const soldOut = !!v.sizes?.length && v.sizes.every((s) => s.stock <= 0);

          return (
            <button
              key={v._id}
              type="button"
              onClick={() => onChange(v)}
              title={soldOut ? `${name} (sold out)` : name}
              aria-label={soldOut ? `${name}, sold out` : name}
              aria-pressed={isActive}
              className="relative w-14 h-[70px] sm:w-16 sm:h-20 shrink-0 overflow-hidden transition-shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
              style={{
                borderRadius: '4px',
                background: image ? WASH : v.colorHex || WASH,
                outlineColor: PRIMARY,
                boxShadow: isActive
                  ? `0 0 0 2px ${BACKGROUND}, 0 0 0 4px ${PRIMARY}`
                  : `0 0 0 1px ${LINE}`,
              }}
            >
              {image && (
                <Image
                  src={image}
                  alt=""
                  fill
                  sizes="64px"
                  quality={50}
                  className="object-cover"
                  style={{ opacity: soldOut ? 0.45 : 1 }}
                />
              )}
              {soldOut && (
                <span
                  className="absolute bottom-0 left-0 right-0 py-0.5 text-[10px] font-medium"
                  style={{ background: 'rgba(255,249,244,0.92)', color: INK }}
                >
                  Sold out
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function AddonSelector({ label, options, activeId, onChange, formatINR }) {
  if (!options?.length) return null;
  const active = options.find((o) => o._id === activeId);

  return (
    <div>
      <p className="text-sm mb-2.5" style={{ color: INK_SOFT }}>{label}</p>
      <div className="flex gap-2.5 flex-wrap">
        {/* Explicit "None" choice — covers "without pant" / "without shawl" */}
        <button
          type="button"
          onClick={() => onChange('')}
          className="h-9 px-3 text-sm font-medium transition-colors"
          style={{
            borderRadius: '4px',
            border: `1px solid ${!activeId ? PRIMARY : LINE}`,
            background: !activeId ? PRIMARY : BACKGROUND,
            color: !activeId ? BACKGROUND : INK,
          }}
        >
          None
        </button>

        {options.map((opt) => {
          const outOfStock = (opt.stock ?? 0) <= 0;
          const isActive = activeId === opt._id;
          return (
            <button
              key={opt._id}
              type="button"
              disabled={outOfStock}
              onClick={() => onChange(opt._id)}
              className="flex items-center gap-2 h-9 pl-1.5 pr-3 text-sm font-medium transition-colors"
              style={{
                borderRadius: '4px',
                border: `1px solid ${outOfStock ? LINE : isActive ? PRIMARY : LINE}`,
                background: isActive ? PRIMARY : BACKGROUND,
                color: outOfStock ? DISABLED : isActive ? BACKGROUND : INK,
                textDecoration: outOfStock ? 'line-through' : 'none',
                cursor: outOfStock ? 'not-allowed' : 'pointer',
              }}
            >
              {opt.image && (
                <span
                  className="w-6 h-6 rounded-sm overflow-hidden shrink-0"
                  style={{ background: WASH }}
                >
                  <img src={opt.image} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                </span>
              )}
              {opt.name}
              {opt.price > 0 && (
                <span style={{ opacity: 0.75 }}>+{formatINR(opt.price)}</span>
              )}
            </button>
          );
        })}
      </div>

      {active?.image && (
        <div className="mt-2.5 w-16 h-16 rounded-md overflow-hidden" style={{ background: WASH }}>
          <img src={active.image} alt={active.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
        </div>
      )}
      {active && active.stock > 0 && active.stock <= 5 && (
        <p className="mt-2 text-xs font-medium" style={{ color: PRIMARY }}>
          Only {active.stock} left in stock
        </p>
      )}
    </div>
  );
}

export default function ColorSizeSelector({
  variants,
  activeVariant,
  onColorChange,
  activeSize,
  onSizeChange,
  categoryType,
  sizeChartImages,
  onViewSizeChart,
  sleeveOptions,
  activeSleeve,
  onSleeveChange,
  zipOptions,
  activeZip,
  onZipChange,
  pantOptions,
  activePantId,
  onPantChange,
  shawlOptions,
  activeShawlId,
  onShawlChange,
  formatINR,
}) {
  const isJewellery = categoryType === 'jewellery';
  const sizeStock = (size) => activeVariant?.sizes?.find((s) => s.size === size)?.stock ?? 0;

  // Per-size pricing: a size may carry its own price, otherwise the variant price applies.
  const variantPrice = Number(activeVariant?.price) || 0;
  const priceOfSize = (s) => (Number(s?.price) > 0 ? Number(s.price) : variantPrice);
  const showSizePrices = !!activeVariant?.sizes?.some((s) => priceOfSize(s) !== variantPrice);

  const hasColors = variants?.length > 1 || variants?.some((v) => v.color && v.color.trim());
  const hasSizeChart = Array.isArray(sizeChartImages) && sizeChartImages.length > 0;
  const hasSleeveOptions = Array.isArray(sleeveOptions) && sleeveOptions.length > 0;
  const hasZipOptions = Array.isArray(zipOptions) && zipOptions.length > 0;

  return (
    <div className="space-y-6">

      {/* Color selector (image thumbnails) */}
      {hasColors && (
        <ImageSelector
          label={isJewellery ? 'Material/Colour' : 'Color'}
          variants={variants}
          activeVariant={activeVariant}
          onChange={onColorChange}
        />
      )}

      {/* Jewellery attributes — plain labels separated by a dot, no chips */}
      {isJewellery && (activeVariant?.material || activeVariant?.purity || activeVariant?.weight > 0) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" style={{ color: INK_SOFT }}>
          {[activeVariant?.material, activeVariant?.purity, activeVariant?.weight > 0 ? `${activeVariant.weight}g` : null]
            .filter(Boolean)
            .map((label, i, arr) => (
              <span key={label} className="flex items-center gap-2">
                <span style={{ color: INK }}>{label}</span>
                {i < arr.length - 1 && <span style={{ color: LINE }}>·</span>}
              </span>
            ))}
        </div>
      )}

      {/* Size selector */}
      <div>
        <p className="text-sm mb-2.5" style={{ color: INK_SOFT }}>
          {isJewellery ? 'Ring/Bangle Size' : 'Size'}
        </p>

        <div className="flex gap-2 flex-wrap">
          {activeVariant?.sizes?.map((s) => {
            const outOfStock = s.stock <= 0;
            const active = activeSize === s.size;
            return (
              <button
                key={s.size}
                disabled={outOfStock}
                onClick={() => onSizeChange(s.size)}
                className={`${showSizePrices ? 'min-w-[64px] h-[48px] px-3 flex flex-col items-center justify-center leading-tight' : 'min-w-[40px] h-[36px] px-2.5'} text-sm font-medium transition-colors`}
                style={{
                  borderRadius: '4px',
                  border: `1px solid ${outOfStock ? LINE : active ? PRIMARY : LINE}`,
                  background: active ? PRIMARY : BACKGROUND,
                  color: outOfStock ? DISABLED : active ? BACKGROUND : INK,
                  textDecoration: outOfStock ? 'line-through' : 'none',
                  cursor: outOfStock ? 'not-allowed' : 'pointer',
                }}
              >
                {s.size}
                {showSizePrices && (
                  <span className="text-[11px] font-normal" style={{ opacity: 0.75 }}>
                    {formatINR(priceOfSize(s))}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeSize && sizeStock(activeSize) <= 5 && sizeStock(activeSize) > 0 && (
          <p className="mt-2.5 text-xs font-medium" style={{ color: PRIMARY }}>
            Only {sizeStock(activeSize)} left in stock
          </p>
        )}

        {/* Size chart — resolved by the parent as product.sizeChart, falling
            back to category.sizeChart. Opens a swipeable carousel when there's
            more than one image. */}
        {hasSizeChart && (
          <button
            type="button"
            onClick={onViewSizeChart}
            className="mt-2.5 text-xs font-medium underline underline-offset-2"
            style={{ color: INK_SOFT }}
          >
            View size chart{sizeChartImages.length > 1 ? ` (${sizeChartImages.length})` : ''}
          </button>
        )}
      </div>

      {/* Sleeve type selector — product-level, shown only if the admin
          picked one or more allowed options for this product. */}
      {hasSleeveOptions && (
        <div>
          <p className="text-sm mb-2.5" style={{ color: INK_SOFT }}>Sleeve Type</p>
          <div className="flex gap-2 flex-wrap">
            {sleeveOptions.map((opt) => {
              const active = activeSleeve === opt;
              return (
                <button
                  key={opt}
                  onClick={() => onSleeveChange(opt)}
                  className="h-[36px] px-3 text-sm font-medium transition-colors"
                  style={{
                    borderRadius: '4px',
                    border: `1px solid ${active ? PRIMARY : LINE}`,
                    background: active ? PRIMARY : BACKGROUND,
                    color: active ? BACKGROUND : INK,
                    cursor: 'pointer',
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Zip type selector — same pattern as sleeve type */}
      {hasZipOptions && (
        <div>
          <p className="text-sm mb-2.5" style={{ color: INK_SOFT }}>Zip Type</p>
          <div className="flex gap-2 flex-wrap">
            {zipOptions.map((opt) => {
              const active = activeZip === opt;
              return (
                <button
                  key={opt}
                  onClick={() => onZipChange(opt)}
                  className="h-[36px] px-3 text-sm font-medium transition-colors"
                  style={{
                    borderRadius: '4px',
                    border: `1px solid ${active ? PRIMARY : LINE}`,
                    background: active ? PRIMARY : BACKGROUND,
                    color: active ? BACKGROUND : INK,
                    cursor: 'pointer',
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Pant selector — optional add-on. "None" covers "without pant". */}
      <AddonSelector
        label="Pant"
        options={pantOptions}
        activeId={activePantId}
        onChange={onPantChange}
        formatINR={formatINR}
      />

      {/* Shawl selector — same pattern as Pant */}
      <AddonSelector
        label="Shawl"
        options={shawlOptions}
        activeId={activeShawlId}
        onChange={onShawlChange}
        formatINR={formatINR}
      />
    </div>
  );
}