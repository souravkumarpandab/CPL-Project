import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    path.join(__dirname, 'index.html'),
    path.join(__dirname, 'src/**/*.{js,jsx,ts,tsx}'),
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Teko"', '"Rajdhani"', 'sans-serif'],
        sports: ['"Rajdhani"', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      colors: {
        stadium: {
          950: '#040711',
          900: '#070d1f',
          800: '#0d1736',
          700: '#14234d',
        },
        gold: {
          300: '#fde047',
          400: '#facc15',
          500: '#eab308',
          600: '#ca8a04',
        },
      },
      animation: {
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'sold-slam': 'soldSlam 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'card-enter': 'cardEnter 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'bid-pop': 'bidPop 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(250, 204, 21, 0.25)' },
          '50%': { boxShadow: '0 0 42px rgba(250, 204, 21, 0.55)' },
        },
        soldSlam: {
          '0%': { transform: 'scale(2.2) rotate(-8deg)', opacity: '0' },
          '70%': { transform: 'scale(0.95) rotate(1deg)', opacity: '1' },
          '100%': { transform: 'scale(1) rotate(0deg)', opacity: '1' },
        },
        cardEnter: {
          '0%': { transform: 'translateY(16px) scale(0.97)', opacity: '0' },
          '100%': { transform: 'translateY(0) scale(1)', opacity: '1' },
        },
        bidPop: {
          '0%': { transform: 'scale(0.9)' },
          '60%': { transform: 'scale(1.08)' },
          '100%': { transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
};
