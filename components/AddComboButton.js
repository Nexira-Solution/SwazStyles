'use client';

import { useCart } from './CartContext';
import { useRouter } from 'next/navigation';
import { ShoppingBag, Zap } from 'lucide-react';
import { piecesPerUnit } from '@/lib/comboPieces';

// Palette: #6B0D3B #E60062 #C9A0DC #FDE7EF #FFF9F4 #D4AF37 #2E1A27 #6C6C6C
const PRIMARY = '#6B0D3B';
const PRIMARY_DARK = '#4F092C';
const SECONDARY = '#E60062';
const LIGHT_PINK = '#FDE7EF';
const BACKGROUND = '#FFF9F4';

export default function AddComboButton({ combo }) {
  const { addItem } = useCart();
  const router = useRouter();

  const item = {
    productId: combo._id,
    variantId: 'combo',
    comboId: combo._id,
    isCombo: true,
    name: combo.name,
    image: combo.images?.[0],
    color: '-',
    size: 'Combo',
    price: combo.comboPrice,
    qty: 1,
    // Pieces in ONE combo (admin-set piecesPerCombo, else products count)
    pieces: piecesPerUnit(combo),
  };

  function handleAddToCart() {
    addItem(item);
  }

  function handleBuyNow() {
    addItem(item);
    router.push('/checkout');
  }

  return (
    <div className="flex gap-2.5">
      <button
        onClick={handleAddToCart}
        className="flex-1 flex items-center justify-center gap-2 text-sm font-medium py-3 rounded-full active:scale-[0.98] transition-colors"
        style={{ border: `1px solid ${PRIMARY}`, color: PRIMARY, background: BACKGROUND }}
        onMouseEnter={(e) => (e.currentTarget.style.background = LIGHT_PINK)}
        onMouseLeave={(e) => (e.currentTarget.style.background = BACKGROUND)}
      >
        <ShoppingBag size={16} strokeWidth={1.75} />
        Add to cart
      </button>
      <button
        onClick={handleBuyNow}
        className="flex-1 flex items-center justify-center gap-2 text-sm font-medium py-3 rounded-full transition-colors active:scale-[0.98]"
        style={{ background: PRIMARY, color: BACKGROUND }}
        onMouseEnter={(e) => (e.currentTarget.style.background = PRIMARY_DARK)}
        onMouseLeave={(e) => (e.currentTarget.style.background = PRIMARY)}
      >
        <Zap size={16} fill="#D4AF37" strokeWidth={0} />
        Buy now
      </button>
    </div>
  );
}