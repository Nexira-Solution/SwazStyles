/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}'
  ],
  theme: {
    extend: {
      animation: {
        marquee: 'marquee 22s linear infinite',
      },
      keyframes: {
        marquee: {
          '0%':   { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      colors: {
        // Palette: #6B0D3B #E60062 #C9A0DC #FDE7EF #FFF9F4 #D4AF37 #2E1A27 #6C6C6C
        brand: {
          // New names (use these going forward)
          primary: '#6B0D3B',      // primary brand color (CTAs, headings, prices)
          primarydark: '#4F0A2C',  // darker primary, for hovers (derived)
          secondary: '#E60062',    // bright pink, highlights and key actions
          accent: '#C9A0DC',       // soft lavender accent
          blush: '#FDE7EF',        // light pink, soft fills and borders
          cream: '#FFF9F4',        // page background
          gold: '#D4AF37',         // gold accent
          ink: '#2E1A27',          // dark text
          muted: '#6C6C6C',        // secondary text

          // Legacy names: kept so existing classes keep working.
          // They now resolve to the new palette.
          magenta: '#6B0D3B',      // primary
          rose: '#8A1450',         // lighter primary for hovers (derived)
          pink: '#E60062',         // secondary pink
          green: '#C9A0DC',        // light highlight -> accent lavender
          deepgreen: '#6B0D3B',    // primary
          sand: '#FDE7EF',         // borders, soft fills -> light pink
        }
      },
      fontFamily: {
        display: ['var(--font-display)'],
        body: ['var(--font-body)']
      },
      boxShadow: {
        soft: '0 8px 30px -8px rgba(107,13,59,0.18)'
      },
      borderRadius: {
        xl2: '1.25rem'
      }
    }
  },
  plugins: []
};