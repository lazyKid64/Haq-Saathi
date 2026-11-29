import type { Config } from 'tailwindcss';

// Design tokens from the Haq Saathi spec (§3). Keep in sync with the mockups.
const scriptFallbacks = [
  'Mukta',
  'Noto Sans Bengali',
  'Noto Sans Gurmukhi',
  'Noto Sans Gujarati',
  'Noto Sans Telugu',
  'Noto Sans Kannada',
  'Noto Sans Tamil',
  'Noto Sans Malayalam',
  'Noto Sans Oriya',
  'Noto Naskh Arabic',
  'Noto Sans',
  'system-ui',
  'sans-serif',
];

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        green: {
          DEFAULT: '#166534',
          dark: '#14532D',
          tint: '#F0FDF4',
          soft: '#DCFCE7',
        },
        saffron: {
          DEFAULT: '#F59E0B',
          tint: '#FEF3C7',
          text: '#92400E',
          'text-2': '#B45309',
        },
        cream: '#FBF7EF',
        ink: {
          DEFAULT: '#1C1917',
          2: '#44403C',
        },
        muted: '#57534E',
        border: '#E7E5E4',
        stone: '#F5F5F4',
        danger: '#B91C1C',
        shikayat: {
          DEFAULT: '#9A3412',
          tint: '#FFEDD5',
        },
        footer: {
          DEFAULT: '#111714',
          cream: '#F3E9D2',
          secondary: '#D6CBB3',
        },
        logoStroke: '#A8A29E',
      },
      fontFamily: {
        sans: scriptFallbacks,
      },
      borderRadius: {
        card: '20px',
        'card-lg': '24px',
      },
      boxShadow: {
        soft: '0 1px 3px rgba(28,25,23,0.08)',
        halo: '0 12px 40px rgba(22,101,52,0.18)',
      },
      minHeight: {
        touch: '44px',
      },
      minWidth: {
        touch: '44px',
      },
      keyframes: {
        halo: {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(0.9)', opacity: '0.5' },
        },
      },
      animation: {
        halo: 'halo 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
