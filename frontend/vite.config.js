import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // The browser only talks to the Vite server; it forwards API + Socket.IO to the backend.
    // This lets phones on the same Wi-Fi use the app (npm run dev:lan) — needed for QR check-in.
    proxy: {
      '/api': { target: 'http://localhost:5000' },
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
  build: {
    // Element Plus is imported in full, so the main chunk is ~1.3 MB (≈400 KB gzipped).
    chunkSizeWarningLimit: 1500,
  },
});
