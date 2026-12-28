import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { providerPlugin } from './server/plugin';
export default defineConfig({
  plugins: [
    {
      name: 'desktop-entry',
      // Raw static hosting uses the Pages index. Vite serves and builds the desktop app at /.
      transformIndexHtml: {
        order: 'pre',
        handler(html, ctx) {
          return ctx.path === '/index.html' || ctx.path === '/'
            ? readFileSync(new URL('./desktop.html', import.meta.url), 'utf8')
            : html;
        },
      },
    },
    react(),
    providerPlugin(),
  ],
  server: { fs: { deny: ['.env', '.env.*', '**/.git/**', '**/.autodidaction-private/**'] } },
  test: { include: ['tests/**/*.test.ts'], setupFiles: ['./tests/setup.ts'] },
});
