/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--paper) / <alpha-value>)',
        sheet: 'rgb(var(--sheet) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        rule: 'rgb(var(--rule) / <alpha-value>)',
        cyan: 'rgb(var(--cyan) / <alpha-value>)',
        'cyan-wash': 'rgb(var(--cyan-wash) / <alpha-value>)',
        ok: 'rgb(var(--ok) / <alpha-value>)',
        bad: 'rgb(var(--bad) / <alpha-value>)',
      },
      fontFamily: {
        serif: ['Newsreader', 'Georgia', 'serif'],
        sans: ['"Atkinson Hyperlegible"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Modular scale (~1.25) anchored on a 17px reading size.
        sm: ['0.875rem', { lineHeight: '1.35rem' }],
        base: ['1.0625rem', { lineHeight: '1.6rem' }],
        lg: ['1.25rem', { lineHeight: '1.75rem' }],
        xl: ['1.5625rem', { lineHeight: '2rem' }],
        '2xl': ['2rem', { lineHeight: '2.35rem' }],
        '3xl': ['2.75rem', { lineHeight: '3rem' }],
        '4xl': ['3.75rem', { lineHeight: '3.9rem' }],
        '5xl': ['5.25rem', { lineHeight: '1' }],
      },
    },
  },
  plugins: [],
};
