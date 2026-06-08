/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg:       '#07080f',
        bg2:      '#0d0f1c',
        bg3:      '#13162a',
        surface:  '#1f2340',
        surface2: '#252948',
        surface3: '#2d3155',
        border:   '#2e3460',
        border2:  '#3d4480',
        primary:  '#4f6ef7',
        primary2: '#6b86ff',
        purple:   '#8b5cf6',
        purple2:  '#a78bfa',
        cyan:     '#06b6d4',
        green:    '#10b981',
        green2:   '#34d399',
        amber:    '#f59e0b',
        amber2:   '#fbbf24',
        red:      '#ef4444',
        text:     '#e8eaf6',
        text2:    '#9ca3c8',
        text3:    '#5c6488',
      },
      fontFamily: {
        sans: ['Space Grotesk', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      }
    }
  },
  plugins: []
}
