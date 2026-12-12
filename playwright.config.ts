import { defineConfig, devices } from '@playwright/test';

/**
 * Browser checks against the production build (npm run e2e).
 *
 * By default it builds the app and serves dist/ with `vite preview`. Set
 * ATLAS_URL to check a deployed copy instead, e.g. a Firebase preview
 * channel, where transfer sizes include Hosting's compression.
 */
const PORT = 4173;
const target = process.env.ATLAS_URL;

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  // One at a time: the scene is drawn in software, and two pages sharing the
  // processor would make the first-frame time and the journey's pace mean less.
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: target ?? `http://127.0.0.1:${PORT}`,
    trace: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          // CI runners and containers have no GPU: draw WebGL 2 in software.
          args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
          // A browser already on the machine, if it isn't the one this Playwright version downloads.
          executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
        },
      },
    },
  ],
  webServer: target
    ? undefined
    : {
        command: `npm run build && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
        url: `http://127.0.0.1:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
});
