/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#f8fafc',
          900: '#ffffff',
          850: '#ffffff',
          800: '#f8fafc',
          750: '#f1f5f9',
          700: '#e2e8f0',
          600: '#cbd5e1',
          500: '#94a3b8',
          400: '#64748b',
          300: '#475569',
          200: '#334155',
          100: '#1e293b',
        },
        accent: {
          50: '#fff1ed',
          100: '#ffe0d4',
          200: '#ffbea8',
          300: '#ff9474',
          400: '#ea580c',
          500: '#f54a1a',
          600: '#dc350f',
          700: '#b5270b',
          800: '#8f200d',
          900: '#721d10',
        },
        gold: {
          400: '#b8941f',
          500: '#a8810c',
          600: '#85710b',
        },
      },
      fontFamily: {
        sans: ['"Inter"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        serif: ['"Noto Serif SC"', '"Playfair Display"', 'serif'],
      },
      boxShadow: {
        'glow-accent': '0 4px 16px -4px rgba(245, 74, 26, 0.25)',
        'glow-gold': '0 4px 16px -4px rgba(168, 129, 12, 0.2)',
        'glow-red': '0 4px 16px -4px rgba(239, 68, 68, 0.25)',
        'inset-line': 'inset 0 1px 0 0 rgba(255,255,255,0.8)',
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out',
        'slide-up': 'slideUp 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-down': 'slideDown 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
        'pulse-soft': 'pulseSoft 2.5s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.6' },
          '50%': { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};
