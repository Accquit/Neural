/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        windowBg: 'var(--windowBg)', 
        surfaceHover: 'var(--surfaceHover)',
        border: 'var(--border)',
        textMain: 'var(--textMain)',
        textMuted: 'var(--textMuted)',
        accent: 'var(--accent)',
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
