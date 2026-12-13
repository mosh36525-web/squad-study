import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ink: { DEFAULT: '#070B0E', 2: '#0D1322' } },
    },
  },
  plugins: [],
};
export default config;