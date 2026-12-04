import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: { main: 'index.html', video: 'video.html' },
      output: { manualChunks: { three: ['three'] } },
    },
  },
});
