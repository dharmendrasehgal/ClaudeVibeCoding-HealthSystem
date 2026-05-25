import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        theme: {
          bg: 'var(--bg-primary)',
          secondary: 'var(--bg-secondary)',
          text: 'var(--text-primary)',
          textSecondary: 'var(--text-secondary)',
          accent: 'var(--accent)',
          accentHover: 'var(--accent-hover)',
          border: 'var(--border)',
          sidebar: 'var(--sidebar-bg)',
          card: 'var(--card-bg)',
        },
      },
    },
  },
  plugins: [],
  darkMode: ['selector', '[data-theme="dark"]'],
}

export default config
