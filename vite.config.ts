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
    // The scene chunk is three.js's WebGPU build (~890 kB minified) plus
    // GLTFLoader, the meshopt decoder and OrbitControls: ~1,030 kB, ~285 kB
    // gzip. It loads lazily after the title paints, so warn only above that.
    chunkSizeWarningLimit: 1100,
  },
});
