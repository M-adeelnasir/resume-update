import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 900: '#0b0d10', 700: '#1f242b', 500: '#4a525c' },
        accent: { 500: '#2563eb', 600: '#1e40af' },
      },
    },
  },
  plugins: [],
};
export default config;
