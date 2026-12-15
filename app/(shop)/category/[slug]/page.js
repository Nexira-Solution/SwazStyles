import Link from 'next/link';
import { notFound } from 'next/navigation';
import { unstable_cache } from 'next/cache';
import ProductCard from '@/components/ProductCard';
import CategoryFilters from '@/components/CategoryFilters';
import { dbConnect } from '@/lib/mongodb';
import Product from '@/models/Product';
import Category from '@/models/Category';
import { toCardProduct } from '@/lib/cardProduct';

const PAGE_SIZE = 24;
const MAX_PAGE = 100; // stops bots from creating endless cache entries

// Sort values the <Filters> dropdown can produce -> Mongo sort
const SORT_MAP = {
  newest: { createdAt: -1 },
  priceLow: { basePrice: 1 },
  priceHigh: { basePrice: -1 },
  popular: { soldCount: -1 },
  rating: { rating: -1 },
};

const FLAG_QUERY = {
  bestseller: { isBestSeller: true },
  topseller: { isTopSeller: true },
  newarrival: { isActiveSeller: true },
};

// Display order for sizes that are derived from products (not set on the category)
const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL', '5XL', 'FREE', 'FREE SIZE'];
const sizeRank = (s) => {
  const i = SIZE_ORDER.indexOf(String(s).toUpperCase());
  return i === -1 ? 1000 : i;
};
const sortSizes = (list) =>
  [...list].sort(
    (a, b) => sizeRank(a) - sizeRank(b) || String(a).localeCompare(String(b), undefined, { numeric: true })
  );

function flagToSortValue(flag) {
  if (flag === 'bestseller') return 'bestselling';
  if (flag === 'newarrival') return 'newarrival';
  return 'newest';
}

function sortToApiSort(sort) {
  if (sort === 'newarrival') return 'newest';
  if (sort === 'bestselling') return 'popular';
  return SORT_MAP[sort] ? sort : 'newest';
}

// Size options for the filter. Uses the category's own `sizes` list (set in
// admin). If that is empty, falls back to the sizes found on its products
// (including subcategories). Cached separately so the size from the URL can be
// validated against it before it becomes part of a cache key.
const getCategorySizes = unstable_cache(
  async (slug) => {
    await dbConnect();

    const category = await Category.findOne({ slug, isActive: true }).select('sizes').lean();
    if (!category) return [];

    const own = (category.sizes || []).map((s) => String(s).trim()).filter(Boolean);
    if (own.length) return own;

    const subs = await Category.find({ parent: category._id, isActive: true }).select('_id').lean();
    const ids = [category._id, ...subs.map((s) => s._id)];
    const found = await Product.distinct('variants.sizes.size', {
      isActive: true,
      category: { $in: ids },
    });
    return sortSizes(found.filter(Boolean));
  },
  ['category-sizes'],
  { revalidate: 600, tags: ['products', 'categories'] }
);

// One cached read replaces the two browser -> API calls the old page made.
// The arguments are part of the cache key. Cached for 10 minutes; call
// revalidateTag('products') / revalidateTag('categories') after admin edits.
const getCategoryPageData = unstable_cache(
  async (slug, apiSort, flag, page, size) => {
    await dbConnect();

    const category = await Category.findOne({ slug, isActive: true })
      .populate('parent', 'name slug')
      .lean();
    if (!category) return null;

    const subs = await Category.find({ parent: category._id, isActive: true })
      .select('name slug image')
      .lean();

    // A main category also shows products from its subcategories
    const categoryIds = [category._id, ...subs.map((s) => s._id)];
    const query = {
      isActive: true,
      category: { $in: categoryIds },
      ...(FLAG_QUERY[flag] || {}),
      // Size filter: only products that have this size IN STOCK in some colour
      ...(size
        ? { variants: { $elemMatch: { sizes: { $elemMatch: { size, stock: { $gt: 0 } } } } } }
        : {}),
    };

    const [products, total] = await Promise.all([
      Product.find(query)
        // Only what the card needs, and only the first variant
        .select({ slug: 1, name: 1, basePrice: 1, variants: { $slice: 1 } })
        .sort({ ...SORT_MAP[apiSort], _id: -1 }) // _id keeps page order stable
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      Product.countDocuments(query),
    ]);

    // JSON round-trip strips ObjectIds so the data can go to client components
    const plain = JSON.parse(JSON.stringify({ category, subs, products }));
    return {
      category: {
        name: plain.category.name,
        slug: plain.category.slug,
        description: plain.category.description || '',
        parent: plain.category.parent
          ? { name: plain.category.parent.name, slug: plain.category.parent.slug }
          : null,
      },
      subcategories: plain.subs,
      cards: plain.products.map(toCardProduct),
      total,
    };
  },
  ['category-page'],
  { revalidate: 600, tags: ['products', 'categories'] }
);

function parseParams(sp) {
  const flag = FLAG_QUERY[sp?.flag] ? sp.flag : null;
  // ?sort= wins if valid, otherwise the flag decides the sort (as before)
  const sortValue = SORT_MAP[sp?.sort] ? sp.sort : flagToSortValue(flag);
  const page = Math.min(Math.max(parseInt(sp?.page, 10) || 1, 1), MAX_PAGE);
  return { flag, sortValue, apiSort: sortToApiSort(sortValue), page };
}

// parseParams + the size filter. The size from the URL is only accepted if it
// is one of this category's real sizes, so bots can't create endless cache entries.
async function resolveParams(slug, sp) {
  const base = parseParams(sp);
  const sizes = await getCategorySizes(slug);
  const size = typeof sp?.size === 'string' && sizes.includes(sp.size) ? sp.size : '';
  return { ...base, sizes, size };
}

function buildHeading(flag, name) {
  const suffix = name ? ` in ${name}` : '';
  if (flag === 'bestseller') return `Best Sellers${suffix}`;
  if (flag === 'topseller') return `Top Sellers${suffix}`;
  if (flag === 'newarrival') return `New Arrivals${suffix}`;
  return name || 'Products';
}

// Builds a category URL, keeping the flag / sort / size that are active
function buildHref(slug, { flag, sort, size, page }) {
  const qs = new URLSearchParams();
  if (flag) qs.set('flag', flag);
  if (sort && SORT_MAP[sort] && sort !== 'newest') qs.set('sort', sort);
  if (size) qs.set('size', size);
  if (page && page > 1) qs.set('page', String(page));
  const s = qs.toString();
  return `/category/${slug}${s ? `?${s}` : ''}`;
}

export async function generateMetadata({ params, searchParams }) {
  const { slug } = await params; // on Next 14 use: const { slug } = params;
  const sp = await searchParams;
  const { flag, apiSort, page, size } = await resolveParams(slug, sp);
  const data = await getCategoryPageData(slug, apiSort, flag, page, size); // cache hit, no extra query
  if (!data) return {};
  return {
    title: buildHeading(flag, data.category.name),
    description: data.category.description || undefined,
    // Size-filtered views are duplicates of the main listing: keep them out of search results
    ...(size ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function CategoryPage({ params, searchParams }) {
  const { slug } = await params; // on Next 14 use: const { slug } = params;
  const sp = await searchParams;
  const { flag, sortValue, apiSort, page, sizes, size } = await resolveParams(slug, sp);

  const data = await getCategoryPageData(slug, apiSort, flag, page, size);
  if (!data) notFound();

  const { category, subcategories, cards, total } = data;
  const heading = buildHeading(flag, category.name);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (n) => buildHref(slug, { flag, sort: sp?.sort, size, page: n });
  const sizeHref = (s) => buildHref(slug, { flag, sort: sp?.sort, size: s }); // resets to page 1

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">

      {/* Back-to-parent breadcrumb, for when we're viewing a subcategory */}
      {category.parent && (
        <Link
          href={`/category/${category.parent.slug}`}
          className="text-sm text-brand-muted hover:text-brand-primary inline-flex items-center gap-1 mb-3"
        >
          ← {category.parent.name}
        </Link>
      )}

      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-brand-primary">
          {heading}
        </h1>

        {category.description && (
          <p className="text-sm mt-1.5 text-brand-muted">{category.description}</p>
        )}
      </div>

      {/* Subcategory nav: only shown on a main category that has children */}
      {subcategories.length > 0 && (
        <div className="flex gap-3 overflow-x-auto pb-2 mb-6 -mx-1 px-1">
          {subcategories.map((sub) => (
            <Link
              key={sub._id}
              href={`/category/${sub.slug}`}
              prefetch={false}
              className="flex-shrink-0 w-28 flex flex-col items-center gap-2 group"
            >
              <div className="w-24 h-24 rounded-full overflow-hidden bg-brand-blush border border-[#F6CFDD]">
                {sub.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sub.image}
                    alt={sub.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                )}
              </div>
              <span className="text-xs font-medium text-brand-ink group-hover:text-brand-primary text-center leading-tight transition-colors">
                {sub.name}
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* Size filter: "All" + one pill per size. Plain links, so it works without JS.
          Picking a size keeps the flag / sort and goes back to page 1. */}
      {sizes.length > 0 && (
        <div className="flex items-center gap-3 mb-4">
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[1.5px] text-brand-muted">
            Size
          </span>
          <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
            {['', ...sizes].map((s) => {
              const active = s === size;
              return (
                <Link
                  key={s || 'all'}
                  href={sizeHref(s)}
                  prefetch={false}
                  rel="nofollow"
                  aria-current={active ? 'true' : undefined}
                  className={`shrink-0 min-w-[40px] h-9 px-3.5 inline-flex items-center justify-center rounded-full border text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#6B0D3B] border-[#6B0D3B] text-[#FFF9F4]'
                      : 'border-[#F6CFDD] text-[#2E1A27] hover:bg-[#FDE7EF]'
                  }`}
                >
                  {s || 'All'}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <CategoryFilters sort={sortValue} />

      {cards.length === 0 ? (
        <div className="text-center py-20">
          <span className="text-4xl">🛍️</span>
          {size ? (
            <>
              <p className="mt-3 text-base font-medium text-brand-ink">
                No products available in size {size}.
              </p>
              <Link
                href={sizeHref('')}
                prefetch={false}
                className="inline-block mt-2 text-sm text-brand-primary hover:underline"
              >
                Clear size filter
              </Link>
            </>
          ) : (
            <>
              <p className="mt-3 text-base font-medium text-brand-ink">No products found in this category yet.</p>
              <p className="text-sm mt-1 text-brand-muted">Check back soon — new arrivals every week!</p>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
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
    </div>
  );
}