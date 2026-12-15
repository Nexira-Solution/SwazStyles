'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Search, ShoppingBag, Menu, X, ChevronDown, ClipboardList, Heart } from 'lucide-react';
import { useCart } from './CartContext';
import { useWishlist } from './WhishlistContext';
import CouponMarquee from './CouponMarquee';

const STORE_NAME = 'Swaz Styles';

// Palette: #6B0D3B #E60062 #C9A0DC #FDE7EF #FFF9F4 #D4AF37 #2E1A27 #6C6C6C
// Keep these tokens in sync with CouponMarquee.
const PRIMARY = '#6B0D3B';     // burgundy: dropdown rule
const INK = '#2E1A27';         // primary text
const INK_FAINT = '#6C6C6C';   // secondary text (muted)
const GOLD = '#D4AF37';        // count badges
const HOVER = '#E60062';       // hover / active text (gold is too light as text on cream)
const HAIRLINE = '#F0D3DF';    // pink borders
const BACKGROUND = '#FFF9F4';  // cream background

const NAV_LINK_CLASS = 'text-[13px] font-normal tracking-[1.5px] uppercase transition-colors';

// `categories` = main categories. It is loaded and cached on the server
// (see lib/navCategories.js and the shop layout), so the browser no longer
// calls /api/categories on every page view.
export default function Navbar({ categories = [] }) {
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileShopOpen, setMobileShopOpen] = useState(false);

  const closeTimer = useRef(null);

  const router = useRouter();
  const { count } = useCart();
  const { wishlist } = useWishlist();
  const wishlistCount = wishlist?.length || 0;

  // Lock background scroll while the full-screen mobile menu is open,
  // so the homepage doesn't scroll/run underneath it.
  useEffect(() => {
    if (menuOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.left = '0';
      document.body.style.right = '0';
      document.body.style.overflow = 'hidden';

      return () => {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.left = '';
        document.body.style.right = '';
        document.body.style.overflow = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [menuOpen]);

  function onSearch(e) {
    e.preventDefault();
    if (query.trim()) router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    setSearchOpen(false);
  }

  function openShop() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setShopOpen(true);
  }
  function scheduleCloseShop() {
    closeTimer.current = setTimeout(() => setShopOpen(false), 150);
  }

  function closeMobileMenu() {
    setMenuOpen(false);
    setMobileShopOpen(false);
  }

  return (
    <>
      <CouponMarquee />

      <header className="sticky top-0 z-50" style={{ background: BACKGROUND, borderBottom: `1px solid ${HAIRLINE}` }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between py-2">
            {/* Left: mobile toggle + logo + primary links */}
            <div className="flex items-center gap-1 md:gap-10">
              <div className="flex items-center gap-1">
                <button
                  className="md:hidden p-2 -ml-2"
                  style={{ color: INK }}
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="Menu"
                >
                  {menuOpen ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
                </button>

                <Link href="/" className="flex items-center" aria-label={STORE_NAME}>
                  <div className="relative w-20 h-20 sm:w-24 sm:h-24">
                    {/* `sizes` stops Next from generating huge srcset variants for a small logo */}
                    <Image
                      src="/logo.png"
                      alt={STORE_NAME}
                      fill
                      sizes="96px"
                      className="object-contain"
                      priority
                    />
                  </div>
                </Link>
              </div>

              <nav className="hidden md:flex items-center gap-8">
                <Link href="/" className={NAV_LINK_CLASS} style={{ color: INK }}>
                  Home
                </Link>

                {/* Shop: dropdown lists categories only */}
                <div className="relative" onMouseEnter={openShop} onMouseLeave={scheduleCloseShop}>
                  <button
                    className={NAV_LINK_CLASS}
                    style={{ color: shopOpen ? HOVER : INK }}
                  >
                    Shop
                  </button>

                  {shopOpen && categories.length > 0 && (
                    <div className="absolute left-0 top-full pt-4" style={{ width: '240px' }}>
                      <div
                        className="py-3 max-h-[70vh] overflow-y-auto"
                        style={{
                          background: BACKGROUND,
                          borderTop: `1px solid ${PRIMARY}`,
                          boxShadow: '0 8px 24px rgba(46,26,39,0.08)',
                        }}
                      >
                        {categories.map((c) => (
                          <Link
                            key={c._id}
                            href={`/category/${c.slug}`}
                            prefetch={false}
                            onClick={() => setShopOpen(false)}
                            className="block px-5 py-2 text-[13px] font-medium tracking-wide transition-colors"
                            style={{ color: INK }}
                            onMouseEnter={(e) => (e.currentTarget.style.color = HOVER)}
                            onMouseLeave={(e) => (e.currentTarget.style.color = INK)}
                          >
                            {c.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <Link href="/orders" className={NAV_LINK_CLASS} style={{ color: INK }}>
                  Orders
                </Link>
              </nav>
            </div>

            {/* Right: search + wishlist + cart */}
            <div className="flex items-center gap-2.5">
              <button
                className="flex items-center justify-center w-10 h-10 rounded-full transition-colors"
                style={{ color: INK, border: `1px solid ${HAIRLINE}` }}
                onClick={() => setSearchOpen((v) => !v)}
                aria-label="Search"
              >
                <Search size={16} strokeWidth={1.5} />
              </button>

              <Link
                href="/wishlist"
                className="relative flex items-center justify-center w-10 h-10 rounded-full transition-colors"
                style={{ color: INK, border: `1px solid ${HAIRLINE}` }}
                aria-label="Wishlist"
              >
                <Heart size={16} strokeWidth={1.5} />
                {wishlistCount > 0 && (
                  <span
                    className="absolute -top-1 -right-1 text-[9px] font-semibold rounded-full w-[16px] h-[16px] flex items-center justify-center"
                    style={{ background: GOLD, color: INK }}
                  >
                    {wishlistCount > 9 ? '9+' : wishlistCount}
                  </span>
                )}
              </Link>

              <Link
                href="/cart"
                className="relative flex items-center justify-center w-10 h-10 rounded-full transition-colors"
                style={{ color: INK, border: `1px solid ${HAIRLINE}` }}
                aria-label="Cart"
              >
                <ShoppingBag size={16} strokeWidth={1.5} />
                {count > 0 && (
                  <span
                    className="absolute -top-1 -right-1 text-[9px] font-semibold rounded-full w-[16px] h-[16px] flex items-center justify-center"
                    style={{ background: GOLD, color: INK }}
                  >
                    {count > 9 ? '9+' : count}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {searchOpen && (
            <form
              onSubmit={onSearch}
              className="flex items-center gap-2 py-3 mb-1"
              style={{ borderTop: `1px solid ${HAIRLINE}` }}
            >
              <Search size={15} strokeWidth={1.5} style={{ color: INK_FAINT }} />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search kurtis, nighties, innerwear..."
                className="bg-transparent outline-none w-full text-sm"
                style={{ color: INK }}
              />
            </form>
          )}
        </div>
      </header>

      {/* Mobile menu: full-screen overlay, not inline, so the homepage
          doesn't sit (or scroll) behind it while open. */}
      {menuOpen && (
        <div
          className="md:hidden fixed inset-0 z-[60] flex flex-col"
          style={{ background: BACKGROUND }}
        >
          {/* Overlay header: logo + close button */}
          <div
            className="flex items-center justify-between px-4 py-2"
            style={{ borderBottom: `1px solid ${HAIRLINE}` }}
          >
            <div className="relative w-16 h-16">
              <Image
                src="/logo.png"
                alt={STORE_NAME}
                fill
                sizes="64px"
                className="object-contain"
              />
            </div>
            <button
              className="p-2 -mr-2"
              style={{ color: INK }}
              onClick={closeMobileMenu}
              aria-label="Close menu"
            >
              <X size={22} strokeWidth={1.5} />
            </button>
          </div>

          {/* Scrollable menu body: only this area scrolls, page behind stays fixed */}
          <nav className="flex-1 overflow-y-auto flex flex-col px-6 py-2">
            <Link
              href="/"
              onClick={closeMobileMenu}
              className="py-3.5 text-[14px] tracking-[1.5px] uppercase"
              style={{ color: INK, borderBottom: `1px solid ${HAIRLINE}` }}
            >
              Home
            </Link>

            {/* Shop: expands to the category list */}
            <div style={{ borderBottom: `1px solid ${HAIRLINE}` }}>
              <button
                className="w-full flex items-center justify-between py-3.5 text-[14px] tracking-[1.5px] uppercase"
                style={{ color: mobileShopOpen ? HOVER : INK }}
                onClick={() => setMobileShopOpen((v) => !v)}
                aria-expanded={mobileShopOpen}
              >
                Shop
                <ChevronDown
                  size={14}
                  strokeWidth={1.5}
                  style={{
                    transform: mobileShopOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 150ms ease',
                  }}
                />
              </button>

              {mobileShopOpen && (
                <div className="flex flex-col pb-3">
                  {categories.map((c) => (
                    <Link
                      key={c._id}
                      href={`/category/${c.slug}`}
                      prefetch={false}
                      onClick={closeMobileMenu}
                      className="py-2.5 pl-4 text-[13px] tracking-wide"
                      style={{ color: INK_FAINT }}
                    >
                      {c.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <Link
              href="/orders"
              onClick={closeMobileMenu}
              className="flex items-center justify-between py-3.5 text-[14px] tracking-[1.5px] uppercase"
              style={{ color: INK, borderBottom: `1px solid ${HAIRLINE}` }}
            >
              <span className="flex items-center gap-2.5">
                <ClipboardList size={16} strokeWidth={1.5} />
                Orders
              </span>
            </Link>

            <Link
              href="/wishlist"
              onClick={closeMobileMenu}
              className="flex items-center justify-between py-3.5 text-[14px] tracking-[1.5px] uppercase"
              style={{ color: INK, borderBottom: `1px solid ${HAIRLINE}` }}
            >
              <span className="flex items-center gap-2.5">
                <Heart size={16} strokeWidth={1.5} />
                Wishlist
              </span>
              {wishlistCount > 0 && (
                <span
                  className="text-[10px] font-semibold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1"
                  style={{ background: GOLD, color: INK }}
                >
                  {wishlistCount > 9 ? '9+' : wishlistCount}
                </span>
              )}
            </Link>

            <Link
              href="/cart"
              onClick={closeMobileMenu}
              className="flex items-center justify-between py-3.5 text-[14px] tracking-[1.5px] uppercase"
              style={{ color: INK, borderBottom: `1px solid ${HAIRLINE}` }}
            >
              <span className="flex items-center gap-2.5">
                <ShoppingBag size={16} strokeWidth={1.5} />
                Cart
              </span>
              {count > 0 && (
                <span
                  className="text-[10px] font-semibold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1"
                  style={{ background: GOLD, color: INK }}
                >
                  {count > 9 ? '9+' : count}
                </span>
              )}
            </Link>
          </nav>
        </div>
      )}
    </>
  );
}