import Link from 'next/link';
import { unstable_cache } from 'next/cache';
import ProductCard from '@/components/ProductCard';
import Filters from '@/components/Filters';
import { dbConnect } from '@/lib/mongodb';
import Product from '@/models/Product';
import { toCardProduct } from '@/lib/cardProduct';

const PAGE_SIZE = 24;
const MAX_PAGE = 100; // stops bots from creating endless cache entries

// Keys must match the <option> values in components/Filters.jsx
const SORT_MAP = {
  newarrival: { createdAt: -1 },
  bestselling: { soldCount: -1 },
  priceLow: { basePrice: 1 },
  priceHigh: { basePrice: -1 },
};
const DEFAULT_SORT = 'newarrival';

// Display order for the size chips. Anything not listed goes to the end (A–Z).
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'];
const bySize = (a, b) => {
  const ia = SIZE_ORDER.indexOf(a.toUpperCase());
  const ib = SIZE_ORDER.indexOf(b.toUpperCase());
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  return a.localeCompare(b);
};

// Use the first colour that has an image, not just the first colour.
// Empty image entries are removed so the card never gets a blank URL.
function withImageVariant(product) {
  const variants = (product.variants || []).map((v) =>
    Array.isArray(v.images) ? { ...v, images: v.images.filter(Boolean) } : v
  );
  const variant = variants.find((v) => v.images?.length || v.image) || variants[0];
  return { ...product, variants: variant ? [variant] : [] };
}

// All sizes that exist on active products. Cached for 10 minutes.
// Also used to validate ?size= so random values can't create cache entries.
const getSizes = unstable_cache(
  async () => {
    await dbConnect();
    // variants = colours, each with its own sizes[]. Only sizes with stock are listed.
    const rows = await Product.aggregate([
      { $match: { isActive: true } },
      { $unwind: '$variants' },
      { $unwind: '$variants.sizes' },
      { $match: { 'variants.sizes.stock': { $gt: 0 } } },
      { $group: { _id: '$variants.sizes.size' } },
    ]);
    return rows.map((r) => r._id).filter(Boolean).map(String).sort(bySize);
  },
  ['product-sizes'],
  { revalidate: 600, tags: ['products'] }
);

// Cached for 10 minutes per (sort, size, page). The arguments are part of the cache key.
// Call revalidateTag('products') when admin saves a product to refresh it at once.
const getProducts = unstable_cache(
  async (sort, size, page) => {
    await dbConnect();

    const query = { isActive: true };
    // Selected size must have stock in at least one colour (same rule as /api/products)
    if (size) query['variants.sizes'] = { $elemMatch: { size, stock: { $gt: 0 } } };
    const sortStage = { ...SORT_MAP[sort], _id: -1 }; // _id keeps page order stable

    const [products, total] = await Promise.all([
      Product.find(query)
        // All variants are loaded so we can pick one with an image
        .select({ slug: 1, name: 1, basePrice: 1, variants: 1 })
        .sort(sortStage)
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      Product.countDocuments(query),
    ]);

    return {
      // JSON round-trip strips ObjectIds so the data can go to client components
      cards: JSON.parse(JSON.stringify(products)).map((p) => toCardProduct(withImageVariant(p))),
      total,
    };
  },
  ['products-list-v2'],
  { revalidate: 600, tags: ['products'] }
);

export const metadata = {
  title: 'All Products | Swaz Styles',
};

export default async function ProductsPage({ searchParams }) {
  const sp = await searchParams; // Next.js 15: searchParams is a Promise

  let sizes = [];
  try {
    sizes = await getSizes();
  } catch (err) {
    console.error('Failed to load sizes:', err);
  }

  // Only accept known sort/size values and sane page numbers (keeps the cache small)
  const sort = SORT_MAP[sp?.sort] ? sp.sort : DEFAULT_SORT;
  const size = sizes.includes(sp?.size) ? sp.size : '';
  const page = Math.min(Math.max(parseInt(sp?.page, 10) || 1, 1), MAX_PAGE);

  let cards = [];
  let total = 0;
  try {
    ({ cards, total } = await getProducts(sort, size, page));
  } catch (err) {
    console.error('Failed to load products:', err);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (n) => {
    const params = new URLSearchParams({ sort });
    if (size) params.set('size', size);
    params.set('page', String(n));
    return `/products?${params.toString()}`;
  };

  return (
    <section className="max-w-6xl mx-auto px-5 py-16 bg-brand-cream">
      <div className="mb-10 flex items-baseline justify-between flex-wrap gap-3">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-brand-primary">
          All Products
        </h1>
        <span className="text-xs tracking-wide text-brand-muted">
          {total} {total === 1 ? 'item' : 'items'}
          {size ? ` in size ${size}` : ''}
        </span>
      </div>

      <Filters sort={sort} size={size} sizes={sizes} />

      {cards.length === 0 ? (
        <p className="text-brand-muted text-sm">
          {size ? `No products available in size ${size}.` : 'Nothing here yet — check back soon.'}
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-10 mt-6">
          {cards.map((p, i) => (
            // First row loads first (it is above the fold)
            <ProductCard key={p._id} product={p} priority={page === 1 && i < 2} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="mt-12 flex items-center justify-center gap-6 text-sm" aria-label="Pagination">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} prefetch={false} className="text-brand-primary hover:underline">
              ← Previous
            </Link>
          ) : (
            <span className="text-brand-muted/40">← Previous</span>
          )}
          <span className="text-brand-muted text-xs tracking-wide">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={pageHref(page + 1)} prefetch={false} className="text-brand-primary hover:underline">
              Next →
            </Link>
          ) : (
            <span className="text-brand-muted/40">Next →</span>
          )}
        </nav>
      )}
    </section>
  );
}