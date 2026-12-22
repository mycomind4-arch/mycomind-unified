import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['apps/server/src/**/*.test.ts', 'templates/**/*.test.ts', 'tests/**/*.test.ts', 'packages/book-studio/src/**/*.test.ts', 'packages/media-download-engine/src/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'packages/**/tests/**']
  }
});
