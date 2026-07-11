/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        windowBg: 'rgba(28, 28, 30, 0.85)', 
        surfaceHover: 'rgba(255, 255, 255, 0.12)',
        border: 'rgba(255, 255, 255, 0.12)',
        textMain: '#FFFFFF',
        textMuted: '#A3A3A3',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '8px',
      }
    },
  },
  plugins: [],
}
