import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:4173',
    launchOptions: { executablePath: '/opt/pw-browsers/chromium' },
    trace: 'off',
  },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions: { executablePath: '/opt/pw-browsers/chromium' } } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 860 }, launchOptions: { executablePath: '/opt/pw-browsers/chromium' } } },
  ],
});
