/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'dk-bg': '#1A1A1B',
        'dk-surface': '#242425',
        'dk-surface-hover': '#2E2E30',
        'dk-silver': '#C0C0C0',
        'dk-silver-dim': '#8A8A8A',
        'dk-red': '#E63946',
        'dk-white': '#F5F0E8',
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"Courier New"', 'monospace'],
        body: ['Outfit', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'polaroid': '2px 4px 12px rgba(0,0,0,0.5)',
        'red-glow': '0 0 12px rgba(230, 57, 70, 0.25)',
      },
    },
  },
  plugins: [],
};
