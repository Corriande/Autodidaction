import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e-production',
  workers: 1,
  timeout: 60000,
  use: { channel: 'chrome', baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
  },
  reporter: 'list',
});
