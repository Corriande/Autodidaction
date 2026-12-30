import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '../../e2e',
  workers: 1,
  timeout: 50000,
  outputDir: '../../artifacts/wi-ui-results',
  use: { channel: 'chrome', baseURL: 'http://127.0.0.1:5194', screenshot: 'only-on-failure' },
  webServer: {
    command:
      'node --input-type=module -e \'import {createServer} from "vite"; const s=await createServer({server:{host:"127.0.0.1",port:5194,strictPort:true,hmr:false}});await s.listen()\'',
    url: 'http://127.0.0.1:5194',
    cwd: '../..',
  },
  reporter: 'list',
});
