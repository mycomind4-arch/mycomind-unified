import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const apiPort = process.env.MYCOMIND_API_PORT || '4326';
const apiTarget = 'http://127.0.0.1:' + apiPort;

export default defineConfig({
  plugins: [react()],
  optimizeDeps: { include: ['pdfjs-dist', 'jszip', 'react-markdown', 'remark-gfm'] },
  root: resolve(process.cwd(), 'apps/web'),
  server: {
    host: '127.0.0.1',
    port: Number(process.env.MYCOMIND_WEB_PORT || 5174),
    strictPort: true,
    proxy: { '/api': apiTarget, '/health': apiTarget },
  },
  preview: {
    host: '127.0.0.1',
    port: Number(process.env.MYCOMIND_PREVIEW_PORT || 5275),
    strictPort: true,
    proxy: { '/api': apiTarget, '/health': apiTarget },
  },
  build: { outDir: resolve(process.cwd(), 'dist/web'), emptyOutDir: true },
});
