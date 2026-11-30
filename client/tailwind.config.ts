/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'dk-bg': 'var(--dk-bg)',
        'dk-surface': 'var(--dk-surface)',
        'dk-surface-hover': 'var(--dk-surface-hover)',
        'dk-silver': 'var(--dk-silver)',
        'dk-silver-dim': 'var(--dk-silver-dim)',
        'dk-accent': 'var(--dk-accent)',
        'dk-rose': 'var(--dk-rose)',
        'dk-ok': 'var(--dk-ok)',
        'dk-bad': 'var(--dk-bad)',
      },
      fontFamily: {
        // Archivo carries the whole UI; its width axis is the hierarchy.
        sans: ['Archivo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // Besley italic is the human voice: quotes, post titles, captions.
        voice: ['Besley', 'Georgia', 'serif'],
      },
      boxShadow: {
        diffused: '0 20px 40px -15px rgba(0,0,0,0.06)',
        lift: '0 30px 60px -20px rgba(44,42,41,0.18)',
      },
      borderRadius: {
        card: '2rem',
      },
    },
  },
  plugins: [],
};
