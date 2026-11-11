/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/viewer-core/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        viewer: {
          bg: {
            light: '#f1f3f5',
            dark: '#1e1e1e',
          },
          panel: {
            light: '#ffffff',
            dark: '#252526',
          },
          border: {
            light: '#e5e7eb',
            dark: '#333333',
          },
        },
      },
    },
  },
  plugins: [],
};

