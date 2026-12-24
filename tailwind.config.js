/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        night: {
          bg: '#0D1117',
          surface: '#161B22',
          gold: '#E2B857',
          text: '#F3EFE6',
          muted: '#9BA1A6',
        },
        day: {
          bg: '#FAF8F5',
          surface: '#FFFFFF',
          ink: '#1A1918',
          gold: '#C59B27',
          sage: '#3B5E4D',
        },
      },
      fontFamily: {
        display: ['Playfair Display', 'serif'],
        sans: ['Plus Jakarta Sans', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
