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
      screens: {
        // Laptop/desktop: /app is drawn inside a phone frame (components/PhoneFrame.tsx).
        // Same query as index.css. Tighter spacing so each step fits the phone screen.
        framed: { raw: '(min-width: 768px) and (min-height: 620px)' },
      },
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
        // Living logo bars (stay within their box: scale down, never up).
        eq: {
          '0%, 100%': { transform: 'scaleY(0.45)' },
          '50%': { transform: 'scaleY(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0) rotate(-3deg)' },
          '50%': { transform: 'translateY(-10px) rotate(-3deg)' },
        },
        rise: {
          from: { opacity: '0', transform: 'translateY(0.35em)' },
          to: { opacity: '1', transform: 'none' },
        },
        lit: {
          '0%, 16%, 100%': { backgroundColor: 'rgba(255,255,255,0.1)', color: '#fff' },
          '6%, 10%': { backgroundColor: '#F59E0B', color: '#1C1917' },
        },
        floaty: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        bob: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        },
        ripple: {
          from: { transform: 'scale(0)', opacity: '0.9' },
          to: { transform: 'scale(2.6)', opacity: '0' },
        },
        ping: {
          '0%': { boxShadow: '0 0 0 0 rgba(22,163,74,0.6)' },
          '100%': { boxShadow: '0 0 0 10px rgba(22,163,74,0)' },
        },
      },
      animation: {
        halo: 'halo 1.4s ease-in-out infinite',
        eq: 'eq 1.2s ease-in-out infinite',
        float: 'float 6s ease-in-out infinite',
        rise: 'rise 0.6s cubic-bezier(0.2,0.8,0.2,1)',
        lit: 'lit 7s ease-in-out infinite',
        bob: 'bob 3.2s ease-in-out infinite',
        floaty: 'floaty 6s ease-in-out infinite',
        ripple: 'ripple 0.7s ease-out forwards',
        ping: 'ping 1.6s infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
