import { defineConfig } from '@playwright/test'

const phone = { channel: 'chrome', hasTouch: true, isMobile: true, locale: 'ru-RU', timezoneId: 'Europe/Moscow' }

export default defineConfig({
  testDir: 'e2e',
  workers: 2,
  fullyParallel: true,
  timeout: 30_000,
  use: { baseURL: 'http://localhost:4180' },
  webServer: { command: 'npx vite build && npx vite preview --port 4180 --strictPort', url: 'http://localhost:4180', reuseExistingServer: true },
  projects: [
    { name: 'phone', use: { ...phone, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 } },
    { name: 'small', use: { ...phone, viewport: { width: 360, height: 600 }, deviceScaleFactor: 2 } },
  ],
})
