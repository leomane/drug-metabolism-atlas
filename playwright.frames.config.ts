import { defineConfig, devices } from '@playwright/test';

/**
 * The ruler for the way down's frames (npm run frames): see
 * e2e/frames.measure.ts for what it measures and how to read it.
 *
 * Unlike the browser checks, this draws with whatever the machine has: the
 * Chrome installed on it, and no flag that asks for software drawing. It
 * serves nothing itself. Set ATLAS_URL to a deployed copy, or have a build
 * on port 4173 (npm run build, then npx vite preview --port 4173).
 */
const software = !!process.env.FRAMES_SOFTWARE;
const byFile = process.env.PLAYWRIGHT_CHROMIUM_PATH;

export default defineConfig({
  testDir: 'e2e',
  testMatch: 'frames.measure.ts',
  timeout: 600_000,
  expect: { timeout: 30_000 },
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.ATLAS_URL ?? 'http://127.0.0.1:4173',
    trace: 'off',
    headless: !process.env.FRAMES_HEADED,
  },
  projects: [
    {
      name: 'this machine',
      use: {
        ...devices['Desktop Chrome'],
        // A full-size window: how much there is to draw is most of what a frame costs.
        viewport: { width: 1920, height: 1080 },
        // The browser a reader would use here, unless PLAYWRIGHT_CHROMIUM_PATH names one by its file.
        channel: byFile ? undefined : (process.env.FRAMES_BROWSER ?? 'chrome'),
        launchOptions: {
          executablePath: byFile || undefined,
          args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
        },
      },
    },
  ],
});
