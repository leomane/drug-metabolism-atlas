import { defineConfig } from 'vitest/config';
import solid from 'vite-plugin-solid';

export default defineConfig({
  plugins: [solid()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'tools/**/*.test.ts'],
  },
  resolve: {
    // Solid's browser build, so components render in jsdom
    conditions: ['development', 'browser'],
    // As in vite.config.ts: add-ons share the app's WebGPU build of three.js.
    alias: [{ find: /^three$/, replacement: 'three/webgpu' }],
  },
});
