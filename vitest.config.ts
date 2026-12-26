import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    isolate: true,
    testTimeout: 20000,
    setupFiles: ['./tests/setup-isolated-home.ts'],
    include: ['apps/server/src/**/*.test.ts', 'apps/web/src/**/*.test.tsx', 'templates/**/*.test.ts', 'tests/**/*.test.ts', 'packages/book-studio/src/**/*.test.ts', 'packages/media-download-engine/src/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'packages/**/tests/**']
  }
});
