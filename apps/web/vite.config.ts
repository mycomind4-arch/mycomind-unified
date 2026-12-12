import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
export default defineConfig({
  plugins: [react()],
  root: resolve(process.cwd(), 'apps/web'),
  server: { host: '127.0.0.1', port: 5174, strictPort: true, proxy: { '/api': 'http://127.0.0.1:4326', '/health': 'http://127.0.0.1:4326' } },
  build: { outDir: resolve(process.cwd(), 'dist/web'), emptyOutDir: true }
});
