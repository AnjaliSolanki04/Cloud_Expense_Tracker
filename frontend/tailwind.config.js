/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class', // toggled by ThemeContext on <html>
  theme: {
    extend: {
      colors: {
        // Accent is driven by CSS custom properties so the user can switch
        // palettes at runtime (see theme/accents.js). The `<alpha-value>`
        // placeholder keeps opacity modifiers like bg-accent-500/10 working.
        accent: {
          50: 'rgb(var(--accent-50) / <alpha-value>)',
          100: 'rgb(var(--accent-100) / <alpha-value>)',
          200: 'rgb(var(--accent-200) / <alpha-value>)',
          300: 'rgb(var(--accent-300) / <alpha-value>)',
          400: 'rgb(var(--accent-400) / <alpha-value>)',
          500: 'rgb(var(--accent-500) / <alpha-value>)',
          600: 'rgb(var(--accent-600) / <alpha-value>)',
          700: 'rgb(var(--accent-700) / <alpha-value>)',
          800: 'rgb(var(--accent-800) / <alpha-value>)',
          900: 'rgb(var(--accent-900) / <alpha-value>)',
          950: 'rgb(var(--accent-950) / <alpha-value>)',
        },
        // Neutrals: a hint warmer than slate, which keeps large surfaces
        // from looking cold/blue on big screens.
        ink: {
          50: '#fafafa',
          100: '#f4f4f5',
          200: '#e7e7ea',
          300: '#d3d3d8',
          400: '#a0a0ab',
          500: '#71717a',
          600: '#52525b',
          700: '#3f3f46',
          800: '#27272b',
          900: '#18181b',
          950: '#0b0b0e',
        },
        positive: { 400: '#34d399', 500: '#10b981', 600: '#059669' },
        negative: { 400: '#fb7185', 500: '#f43f5e', 600: '#e11d48' },
      },
      fontFamily: {
        sans: ['Inter var', 'Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
      },
      fontSize: {
        // Tighter tracking on display sizes reads as designed rather than default.
        '3xl': ['1.875rem', { lineHeight: '2.25rem', letterSpacing: '-0.02em' }],
        '4xl': ['2.25rem', { lineHeight: '2.5rem', letterSpacing: '-0.025em' }],
        '5xl': ['3rem', { lineHeight: '1.08', letterSpacing: '-0.03em' }],
        '6xl': ['3.75rem', { lineHeight: '1.05', letterSpacing: '-0.035em' }],
      },
      borderRadius: {
        // 10/14 instead of Tailwind's bubbly defaults.
        lg: '0.625rem',
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
      boxShadow: {
        // Hairline + soft ambient, not the heavy default drop shadows.
        card: '0 1px 2px 0 rgb(9 9 11 / 0.04), 0 1px 3px 0 rgb(9 9 11 / 0.06)',
        lift: '0 2px 4px -1px rgb(9 9 11 / 0.06), 0 8px 20px -4px rgb(9 9 11 / 0.10)',
        pop: '0 10px 40px -12px rgb(9 9 11 / 0.25)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(.97)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'fade-up': 'fade-up .4s cubic-bezier(.16,1,.3,1) both',
        'fade-in': 'fade-in .25s ease-out both',
        'scale-in': 'scale-in .18s cubic-bezier(.16,1,.3,1) both',
      },
    },
  },
  plugins: [],
};
