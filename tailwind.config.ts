import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#16a34a',
          600: '#15803d',
          700: '#166534',
          800: '#14532d',
          900: '#052e16',
        },
        kosasih: {
          green: '#15803d',
          darkgreen: '#0e4a23',
          lightgreen: '#00D13B',
          orange: '#FF7A00',
          yellow: '#FFDE00',
          navy: '#0f172a',
        }
      },
    },
  },
  plugins: [],
};
export default config;

