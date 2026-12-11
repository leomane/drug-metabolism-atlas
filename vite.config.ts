import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';

export default defineConfig({
  plugins: [solid()],
  build: {
    // three.js's WebGPU build is ~890 kB minified (~245 kB gzip). It loads
    // lazily after the title paints, so warn only above that.
    chunkSizeWarningLimit: 1000,
  },
});
