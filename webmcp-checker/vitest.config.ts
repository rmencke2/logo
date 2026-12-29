import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['packages/*/test/**/*.test.ts', 'apps/api/test/**/*.test.ts', 'scripts/test/**/*.test.ts'], exclude: ['**/*.browser.test.ts', '**/node_modules/**'] } },
      { test: { name: 'browser', include: ['packages/*/test/**/*.browser.test.ts'], globalSetup: ['fixtures/global-setup.ts'], testTimeout: 60_000, hookTimeout: 60_000, maxWorkers: 3 } },
    ],
  },
});
