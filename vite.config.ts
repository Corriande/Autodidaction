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
    {
      name: 'architecture-explorer',
      apply: 'build',
      generateBundle() {
        // Keep the static viewer independent of the application runtime and its storage.
        const base = 'interactive_repo_graph/';
        const assets = [
          'index.html',
          'brand.svg',
          'icons.svg',
          'lucide-license.txt',
          'graph.json',
          'paths.json',
          'style.css',
          'pathways.css',
          'ai-labs.css',
          'study-labs.css',
          'start.js',
          'pathways.js',
          'trace.js',
          'app.js',
          'graph.js',
          'ai-labs.js',
          'study-labs.js',
          'labs.js',
          'model.js',
          'views.js',
        ];
        for (const file of assets) {
          const fileName = base + file;
          const source = readFileSync(new URL('./' + fileName, import.meta.url));
          this.emitFile({ type: 'asset', fileName, source });
        }
      },
    },
    react(),
    providerPlugin(),
  ],
  server: { fs: { deny: ['.env', '.env.*', '**/.git/**', '**/.autodidaction-private/**'] } },
  test: { include: ['tests/**/*.test.ts'], setupFiles: ['./tests/setup.ts'] },
});
