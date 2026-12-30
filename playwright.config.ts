import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  use: {
    channel: 'chrome',
    baseURL: 'http://127.0.0.1:5198',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // Never share the learner's Vite process or reload an active test after a guide edit.
    command: `node --input-type=module -e 'import {createServer} from "vite"; const s=await createServer({server:{host:"127.0.0.1",port:5198,strictPort:true,hmr:false}});await s.listen()'`,
    url: 'http://127.0.0.1:5198',
    reuseExistingServer: false,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
});
