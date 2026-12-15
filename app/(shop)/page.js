import { dbConnect } from '@/lib/mongodb';
import Banner from '@/models/Banner';
import Product from '@/models/Product';
import Review from '@/models/Review';
import Combo from '@/models/Combo';
import Category from '@/models/Category';
import Settings from '@/models/Settings';
import BannerCarousel from '@/components/BannerCarousel';
import HomeProductSections from '@/components/HomeProductSections';
import SectionHeader from '@/components/SectionHeader';
import ReviewSection from '@/components/ReviewSection';
import LiveSection from '@/components/LiveSection';
import Reel from '@/models/Reel';
import ReelsSection from '@/components/ReelsSection';

import Link from 'next/link';
import { formatINR } from '@/lib/utils';
import { toCardProduct } from '@/lib/cardProduct';
import { Tag, ArrowRight } from 'lucide-react';

// ISR: the page is built once and served from the CDN, then regenerated in the
// background at most every 10 minutes. Visitors and bots no longer trigger a
// function + DB queries on every request.
// The settings and reels APIs call revalidatePath('/') on save, so those changes
// show instantly. For other admin changes (products, banners, categories, combos,
// reviews) call revalidatePath('/') in those API routes as well.
export const revalidate = 600;

// Design tokens: shared plum / pink / gold theme
// Palette: #6B0D3B #E60062 #C9A0DC #FDE7EF #FFF9F4 #D4AF37 #2E1A27 #6C6C6C
// Keep in sync with Navbar and CouponMarquee.
const PRIMARY = '#6B0D3B';                    // primary brand / CTA, headings
const INK = '#2E1A27';                        // primary text
const INK_FAINT = '#6C6C6C';                  // secondary text
const GOLD = '#D4AF37';                       // accent / hover / badges
const BLUSH = '#FDE7EF';                      // soft fills, placeholders
const HAIRLINE = '#F6CFDD';                   // hairlines and borders, visible on cream (derived)
const BLUSH_SOFT = 'rgba(253, 231, 239, 0.6)'; // image placeholder / tinted section background
const PAPER = '#FFF9F4';                      // page background

const FONT_SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

// Where the "Explore All Collections" button goes.
// Change this to your all-products / all-collections page.
const SHOP_ALL_HREF = '/products';

// ── Product flags ──────────────────────────────────────────────
// These match the field names in the Product model.
// New Arrivals keeps using `isActiveSeller` + newest first (as before).
const FLAGS = {
  bestSeller: 'isBestSeller',
  topSeller: 'isTopSeller',
};

// How many products each section loads
const NEW_ARRIVALS_LIMIT = 6;
const BEST_SELLERS_LIMIT = 8;
const TOP_SELLERS_LIMIT = 8;

// How many reels to show in the "Shop by Reels" row
const REELS_LIMIT = 10;

// Display order for the size filter pills
const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL', '5XL', 'FREE', 'FREE SIZE'];
const sizeRank = (s) => {
  const i = SIZE_ORDER.indexOf(String(s).toUpperCase());
  return i === -1 ? 1000 : i;
};
const sortSizes = (list) =>
  [...list].sort(
    (a, b) => sizeRank(a) - sizeRank(b) || String(a).localeCompare(String(b), undefined, { numeric: true })
  );

// Sizes of a product that are in stock in at least one colour
const inStockSizes = (p) => [
  ...new Set(
    (p.variants || [])
      .flatMap((v) => (v.sizes || []).filter((s) => (s.stock ?? 0) > 0).map((s) => s.size))
      .filter(Boolean)
  ),
];

async function getData() {
  await dbConnect();
  // Only fetch what the page actually renders.
  const [
    banners,
    newArrivals,
    bestSellers,
    topSellers,
    reviews,
    combos,
    categories,
    reels,
    settings,
  ] = await Promise.all([
    Banner.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
    Product.find({ isActive: true, isActiveSeller: true })
      .sort({ createdAt: -1 })
      .limit(NEW_ARRIVALS_LIMIT)
      .lean(),
    Product.find({ isActive: true, [FLAGS.bestSeller]: true })
      .sort({ createdAt: -1 })
      .limit(BEST_SELLERS_LIMIT)
      .lean(),
    Product.find({ isActive: true, [FLAGS.topSeller]: true })
      .sort({ createdAt: -1 })
      .limit(TOP_SELLERS_LIMIT)
      .lean(),
    Review.find({ isApproved: true, isFeatured: true }).populate('product', 'name').limit(10).lean(),
    Combo.find({ isActive: true }).limit(5).lean(),
    // Only main categories here: subcategories are excluded from the
    // homepage "Shop by Category" grid.
    Category.find({ isActive: true, parent: null }).limit(10).lean(),
    // Reels: manual order from admin first, then newest first, with the linked
    // product's name + slug for the caption and "Shop now" link.
    Reel.find({ isActive: true })
      .sort({ sortOrder: 1, createdAt: -1 })
      .populate('product', 'name slug')
      .limit(REELS_LIMIT)
      .lean(),
    // YouTube live links (Yesterday / Today / Tomorrow) set in admin settings
    Settings.findOne({ key: 'global' }).select('liveStreams').lean(),
  ]);

  // Pair each product's card data with its in-stock sizes (used by the size filter)
  const toEntry = (p) => ({ card: toCardProduct(p), sizes: inStockSizes(p) });
  const newEntries = newArrivals.map(toEntry);
  const bestEntries = bestSellers.map(toEntry);
  const topEntries = topSellers.map(toEntry);

  const sizes = sortSizes([
    ...new Set([...newEntries, ...bestEntries, ...topEntries].flatMap((e) => e.sizes)),
  ]);

  // Serialize once (ObjectId/Date -> plain values) for client components
  return JSON.parse(
    JSON.stringify({
      banners,
      newEntries,
      bestEntries,
      topEntries,
      sizes,
      reviews,
      combos,
      categories,
      reels,
      liveStreams: settings?.liveStreams || null,
    })
  );
}

// Works out cover image + pricing for a combo (normal or color-pack)
function comboInfo(c) {
  const isColorPack = c.type === 'color-pack';
  const cheapestPack = isColorPack && c.packOptions?.length
    ? c.packOptions.reduce((min, p) => (p.price < min.price ? p : min), c.packOptions[0])
    : null;

  // Support both the current `images[]` array and, defensively, a
  // legacy singular `image` field on older documents.
  const cover = c.images?.[0] || c.image;

  const displayPrice = isColorPack ? cheapestPack?.price ?? 0 : c.comboPrice;
  const displayOriginal = isColorPack ? cheapestPack?.originalPrice ?? 0 : c.originalPrice;
  const savings = displayOriginal > displayPrice ? displayOriginal - displayPrice : 0;
  const pct = displayOriginal > 0 ? Math.round((savings / displayOriginal) * 100) : 0;

  return { isColorPack, cover, displayPrice, displayOriginal, savings, pct };
}

export default async function HomePage() {
  const {
    banners,
    newEntries,
    bestEntries,
    topEntries,
    sizes,
    reviews,
    combos,
    categories,
    reels,
    liveStreams,
  } = await getData();

  const [featuredCombo, ...otherCombos] = combos || [];
  const featured = featuredCombo ? comboInfo(featuredCombo) : null;
  const sideCombos = otherCombos.slice(0, 4);

  return (
    <div className="overflow-x-hidden" style={{ background: PAPER }}>

      {/* Banner */}
      <BannerCarousel banners={banners} />

      {/* YouTube live: Yesterday / Today / Tomorrow (hidden if no links set) */}
      {/* <LiveSection streams={liveStreams} /> */}

      {/* Shop by Category */}
      {categories?.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pt-14 pb-6">
          {/* h2 (was a second h1): a page should have only one h1 for SEO */}
          <h2
            className="text-xl sm:text-2xl font-bold tracking-[3px] uppercase mb-6 text-center"
            style={{ color: PRIMARY, fontFamily: FONT_SANS }}
          >
            Shop by Category
          </h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-4 sm:gap-6">
            {categories.map((c) => (
              <Link
                key={c._id}
                href={`/category/${c.slug}`}
                className="group flex flex-col items-center text-center"
              >
                {/* Circular image */}
                <div
                  className="relative w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-full overflow-hidden transition-transform duration-300 group-hover:scale-105"
                  style={{ border: `1px solid ${HAIRLINE}`, background: BLUSH_SOFT }}
                >
                  {c.image ? (
                    <img
                      src={c.image}
                      alt={c.name}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full" style={{ background: BLUSH }} />
                  )}
                </div>

                {/* Label */}
                <span
                  className="mt-2 text-[10.5px] sm:text-[11px] font-bold tracking-wide leading-tight line-clamp-2 max-w-[80px]"
                  style={{ color: INK, fontFamily: FONT_SANS }}
                >
                  {c.name}
                </span>
              </Link>
            ))}
          </div>

          {/* Shop all CTA */}
          <div className="mt-10 flex justify-center">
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

      {/* Size filter + New Arrivals + Best Sellers + (Combo Offers) + Top Sellers.
          The product sections live in a client component so picking a size
          filters them instantly. The Combo Offers section is passed in as
          children and shows between Best Sellers and Top Sellers. */}
      <HomeProductSections
        newArrivals={newEntries}
        bestSellers={bestEntries}
        topSellers={topEntries}
        sizes={sizes}
      >
        {/* ── Combo Offers: one big feature + compact list ── */}
        {featuredCombo && (
          <section className="py-16 border-t" style={{ background: PAPER, borderColor: HAIRLINE }}>
            <div className="max-w-6xl mx-auto px-4">
              <SectionHeader eyebrow="Save more" title="Combo Offers" href="/combos" />

              <div className="grid lg:grid-cols-5 gap-5">
                {/* Feature combo: full-bleed image with text overlay */}
                <Link
                  href={`/combo/${featuredCombo.slug}`}
                  className={`group relative block overflow-hidden min-h-[360px] lg:min-h-[520px] ${
                    sideCombos.length ? 'lg:col-span-3' : 'lg:col-span-5'
                  }`}
                  style={{ background: BLUSH_SOFT, border: `1px solid ${HAIRLINE}`, borderRadius: '4px' }}
                >
                  {featured.cover ? (
                    <img
                      src={featured.cover}
                      alt={featuredCombo.name}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  ) : (
                    <div className="absolute inset-0" style={{ background: BLUSH }} />
                  )}

                  <div
                    className="absolute inset-0"
                    style={{ background: 'linear-gradient(to top, rgba(46,26,39,0.82) 0%, rgba(46,26,39,0) 60%)' }}
                  />

                  <div className="absolute top-4 left-4 flex gap-2">
                    {featured.pct > 0 && (
                      <span
                        className="text-[10px] font-bold px-2 py-1 flex items-center gap-1"
                        style={{ color: INK, background: GOLD, fontFamily: FONT_SANS }}
                      >
                        <Tag size={9} /> {featured.pct}% off
                      </span>
                    )}
                    {featured.isColorPack && (
                      <span
                        className="text-[10px] font-medium px-2 py-1"
                        style={{ background: PRIMARY, color: PAPER, fontFamily: FONT_SANS }}
                      >
                        Color Pack
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-7">
                    <h3
                      className="text-2xl sm:text-3xl leading-tight"
                      style={{ color: PAPER, fontFamily: FONT_SERIF, fontWeight: 400 }}
                    >
                      {featuredCombo.name}
                    </h3>
                    <div className="flex items-baseline gap-3 mt-2" style={{ fontFamily: FONT_SANS }}>
                      <span className="font-bold text-lg" style={{ color: PAPER }}>
                        {featured.isColorPack && 'From '}{formatINR(featured.displayPrice)}
                      </span>
                      {featured.savings > 0 && (
                        <>
                          <span className="text-sm line-through font-light" style={{ color: 'rgba(255,249,244,0.7)' }}>
                            {formatINR(featured.displayOriginal)}
                          </span>
                          <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: GOLD }}>
                            Save {formatINR(featured.savings)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </Link>

                {/* Other combos: compact horizontal rows */}
                {sideCombos.length > 0 && (
                  <div className="lg:col-span-2 flex flex-col gap-3">
                    {sideCombos.map((c) => {
                      const info = comboInfo(c);
                      return (
                        <Link
                          key={c._id}
                          href={`/combo/${c.slug}`}
                          className="group flex flex-1 gap-4 p-3 transition-colors hover:bg-[#FDE7EF]"
                          style={{ background: PAPER, border: `1px solid ${HAIRLINE}`, borderRadius: '4px' }}
                        >
                          <div
                            className="relative w-24 sm:w-28 shrink-0 aspect-square overflow-hidden"
                            style={{ background: BLUSH_SOFT, borderRadius: '2px' }}
                          >
                            {info.cover ? (
                              <img
                                src={info.cover}
                                alt={c.name}
                                loading="lazy"
                                decoding="async"
                                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                            ) : (
                              <div className="w-full h-full" style={{ background: BLUSH }} />
                            )}
                          </div>

                          <div className="flex flex-col justify-center min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              {info.pct > 0 && (
                                <span
                                  className="text-[10px] font-bold px-1.5 py-0.5"
                                  style={{ color: INK, background: GOLD, fontFamily: FONT_SANS }}
                                >
                                  {info.pct}% off
                                </span>
                              )}
                              {info.isColorPack && (
                                <span
                                  className="text-[10px] font-medium px-1.5 py-0.5"
                                  style={{ background: PRIMARY, color: PAPER, fontFamily: FONT_SANS }}
                                >
                                  Color Pack
                                </span>
                              )}
                            </div>
                            <p
                              className="text-[13px] font-bold tracking-wide line-clamp-1"
                              style={{ color: INK, fontFamily: FONT_SANS }}
                            >
                              {c.name}
                            </p>
                            <div className="flex items-baseline gap-2 mt-1" style={{ fontFamily: FONT_SANS }}>
                              <span className="font-bold text-sm" style={{ color: PRIMARY }}>
                                {info.isColorPack && 'From '}{formatINR(info.displayPrice)}
                              </span>
                              {info.savings > 0 && (
                                <span className="text-[11px] line-through font-light" style={{ color: INK_FAINT }}>
                                  {formatINR(info.displayOriginal)}
                                </span>
                              )}
                            </div>
                            {info.savings > 0 && (
                              <p
                                className="text-[10.5px] font-bold mt-1 tracking-wide uppercase"
                                style={{ color: INK_FAINT, fontFamily: FONT_SANS }}
                              >
                                Save {formatINR(info.savings)}
                              </p>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </HomeProductSections>

      {/* Reviews */}
      <ReviewSection reviews={reviews} />

      {/* Reels */}
      <ReelsSection reels={reels} />

    </div>
  );
}