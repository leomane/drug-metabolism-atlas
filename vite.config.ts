import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';

export default defineConfig({
  plugins: [solid()],
  resolve: {
    // three.js add-ons (GLTFLoader) import 'three'; point them at the WebGPU
    // build the app uses, so the bundle holds one copy of three.js.
    alias: [{ find: /^three$/, replacement: 'three/webgpu' }],
  },
  build: {
    // three.js's WebGPU build is ~890 kB minified (~245 kB gzip). It loads
    // lazily after the title paints, so warn only above that.
    chunkSizeWarningLimit: 1000,
  },
});
