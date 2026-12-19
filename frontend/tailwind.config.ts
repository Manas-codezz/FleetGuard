import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './hooks/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // RoadGuard 360 Design System
        background: {
          DEFAULT: 'rgb(var(--surface-main, 10 15 26) / <alpha-value>)',
          card: 'rgb(var(--surface-card, 17 24 39) / <alpha-value>)',
          elevated: 'rgb(var(--surface-elevated, 26 35 53) / <alpha-value>)',
        },
        primary: {
          DEFAULT: 'rgb(var(--action-main, 0 180 216) / <alpha-value>)',
          light: 'rgb(var(--action-text, 72 202 228) / <alpha-value>)',
          dark: 'rgb(var(--action-hover, 0 150 199) / <alpha-value>)',
        },
        success: {
          DEFAULT: '#2ecc71', // Green for safe
          light: '#58d68d',
          dark: '#27ae60',
        },
        warning: {
          DEFAULT: '#f39c12', // Amber for caution
          light: '#f7b731',
          dark: '#e67e22',
        },
        danger: {
          DEFAULT: '#e74c3c', // Red for danger
          light: '#ec7063',
          dark: '#c0392b',
        },
        text: {
          primary: 'rgb(var(--ink-main, 255 255 255) / <alpha-value>)',
          secondary: 'rgb(var(--ink-secondary, 160 174 192) / <alpha-value>)',
          muted: 'rgb(var(--ink-muted, 113 128 150) / <alpha-value>)',
        },
        border: {
          DEFAULT: 'rgb(var(--line-main, 45 55 72) / <alpha-value>)',
          light: 'rgb(var(--line-strong, 74 85 104) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter Variable', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono Variable', 'monospace'],
      },
      fontSize: {
        'display-xl': ['3.5rem', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
        'display-lg': ['2.5rem', { lineHeight: '1.2', letterSpacing: '-0.01em' }],
        'display-md': ['1.875rem', { lineHeight: '1.3' }],
        'display-sm': ['1.5rem', { lineHeight: '1.4' }],
        'heading-lg': ['1.25rem', { lineHeight: '1.4' }],
        'heading-md': ['1.125rem', { lineHeight: '1.4' }],
        'heading-sm': ['1rem', { lineHeight: '1.5' }],
        'body-lg': ['1rem', { lineHeight: '1.6' }],
        'body-md': ['0.875rem', { lineHeight: '1.6' }],
        'body-sm': ['0.75rem', { lineHeight: '1.5' }],
        'caption': ['0.6875rem', { lineHeight: '1.5' }],
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      boxShadow: {
        'card': '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
        'card-hover': '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
        'glow-primary': '0 0 20px rgba(0, 180, 216, 0.3)',
        'glow-success': '0 0 20px rgba(46, 204, 113, 0.3)',
        'glow-warning': '0 0 20px rgba(243, 156, 18, 0.3)',
        'glow-danger': '0 0 20px rgba(231, 76, 60, 0.3)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'spin-slow': 'spin 3s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideDown: {
          '0%': { transform: 'translateY(-10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
