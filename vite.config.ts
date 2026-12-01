import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// /api is served by server/index.ts (realtime data; keeps the ODPT key server-side).
const api = { '/api': { target: 'http://localhost:8787', changeOrigin: true } };

export default defineConfig({
  plugins: [preact()],
  server: { proxy: api },
  preview: { proxy: api },
  build: { chunkSizeWarningLimit: 800 },
});
