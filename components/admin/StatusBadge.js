const STYLES = {
  placed:    'bg-[#FDE7EF] text-[#6C6C6C]',        // light pink / muted
  confirmed: 'bg-[#C9A0DC]/30 text-[#6B0D3B]',     // accent lilac / primary
  packed:    'bg-[#6B0D3B]/10 text-[#6B0D3B]',     // primary tint
  shipped:   'bg-[#D4AF37]/20 text-[#7A5F00]',     // gold tint / dark gold text
  delivered: 'bg-[#6B0D3B] text-[#FFF9F4]',        // solid primary on background cream
  cancelled: 'bg-[#E60062]/10 text-[#B0004A]',     // secondary tint / darker pink text
  returned:  'bg-[#2E1A27]/10 text-[#2E1A27]',     // dark text tint
};

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
        STYLES[status] || 'bg-[#FDE7EF] text-[#6C6C6C]'
      }`}
    >
      {status}
    </span>
  );
}