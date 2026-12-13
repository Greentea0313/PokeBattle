import type { Config } from 'tailwindcss';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        app: token('bg'),
        surface: { DEFAULT: token('surface'), 2: token('surface-2') },
        line: token('border'),
        content: { DEFAULT: token('text'), muted: token('text-muted') },
        primary: { DEFAULT: token('primary'), foreground: token('primary-foreground') },
        danger: token('danger'),
        warning: token('warning'),
        success: token('success'),
      },
      fontFamily: {
        sans: ['"Pretendard"', '"Noto Sans KR"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
