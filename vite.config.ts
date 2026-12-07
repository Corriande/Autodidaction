import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { providerPlugin } from './server/plugin';
export default defineConfig({
  plugins: [react(), providerPlugin()],
  server: { fs: { deny: ['.env', '.env.*', '**/.git/**', '**/.autodidaction-private/**'] } },
  test: { include: ['tests/**/*.test.ts'], setupFiles: ['./tests/setup.ts'] },
});
