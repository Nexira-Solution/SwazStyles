import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

// Design tokens: keep in sync with the homepage
const PRIMARY = '#6B0D3B';
const GOLD = '#D4AF37';
const INK_FAINT = '#6C6C6C';
const PAPER = '#FFF9F4';
const FONT_SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const FONT_SERIF = "Georgia, 'Times New Roman', serif";

// Shared section heading: eyebrow, serif title, short gold rule, "view all" link
export default function SectionHeader({ eyebrow, title, href, linkLabel = 'View all', light = false }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-8">
      <div>
        <p
          className="text-[11px] font-bold uppercase tracking-[3px]"
          style={{ color: light ? GOLD : INK_FAINT, fontFamily: FONT_SANS }}
        >
          {eyebrow}
        </p>
        <h2
          className="mt-2 text-2xl sm:text-3xl"
          style={{ color: light ? PAPER : PRIMARY, fontFamily: FONT_SERIF, fontWeight: 400 }}
        >
          {title}
        </h2>
        <span className="block mt-3 h-px w-12" style={{ background: GOLD }} />
      </div>

      {href && (
        <Link
          href={href}
          className="flex items-center gap-1 shrink-0 text-[12px] font-bold tracking-[1.5px] uppercase hover:gap-2 transition-all"
          style={{ color: light ? PAPER : PRIMARY, fontFamily: FONT_SANS }}
        >
          {linkLabel} <ArrowRight size={14} />
        </Link>
      )}
    </div>
  );
}