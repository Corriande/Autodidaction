import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['intelligent_experience/reports/routes.test.ts'],
    setupFiles: ['tests/setup.ts'],
  },
});
