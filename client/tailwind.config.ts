/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'dk-bg': 'var(--dk-bg)',
        'dk-surface': 'var(--dk-surface)',
        'dk-surface-hover': 'var(--dk-surface-hover)',
        'dk-silver': 'var(--dk-silver)',
        'dk-silver-dim': 'var(--dk-silver-dim)',
        'dk-accent': 'var(--dk-accent)',
        'dk-white': 'var(--dk-white)',
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"Courier New"', 'monospace'],
        display: ['"Playfair Display"', 'serif'],
        body: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'diffused': '0 20px 40px -15px rgba(0,0,0,0.05)',
      },
    },
  },
  plugins: [],
};
