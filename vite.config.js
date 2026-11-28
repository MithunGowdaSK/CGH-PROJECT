import { defineConfig } from 'vite';
import { projectDownload } from './scripts/project-download.js';

export default defineConfig({
  base: './',
  plugins: [projectDownload()],
  server: { host: '0.0.0.0' },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('three.core')) return 'three-core';
          if (id.includes('/node_modules/three/')) return 'three-renderer';
        },
      },
    },
  },
});
