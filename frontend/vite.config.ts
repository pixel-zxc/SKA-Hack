import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    port: 3000,
    strictPort: true,
    proxy: { '/api': { target: process.env.API_URL || 'http://localhost:8090', changeOrigin: false } },
  },
});
