import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  testMatch: 'approval.spec.ts',
  workers: 1,
  timeout: 50000,
  outputDir: '../../artifacts/wi-ip-approval',
  use: {
    channel: 'chrome',
    baseURL: process.env.WI_TEST_URL || 'http://127.0.0.1:5173',
    screenshot: 'only-on-failure',
  },
  reporter: 'list',
});
