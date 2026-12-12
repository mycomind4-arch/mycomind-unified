import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 4325,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:4326' }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/dockview')) return 'dockview';
          if (id.includes('/node_modules/react')) return 'react-vendor';
          if (id.includes('/node_modules/lucide-react')) return 'icons';
        }
      }
    }
  }
});
