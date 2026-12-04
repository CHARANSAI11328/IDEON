import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    channel: process.env.IDEON_BROWSER_CHANNEL || 'chrome',
    baseURL: 'http://localhost:56173',
  },
  webServer: [
    { command: 'npm run dev -- --port 56174 --strictPort', url: 'http://localhost:56174', env: { VITE_IDEON_DEV_FIXTURE: 'true' } },
    { command: 'npm run preview -- --port 56173 --strictPort', url: 'http://localhost:56173' },
  ],
})
