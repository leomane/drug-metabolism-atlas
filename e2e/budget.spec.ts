/**
 * Step 1's measurable promises, checked in a real browser against the
 * production build:
 *
 * - a first visit transfers under 5 MB, everything included, until the
 *   hero body is on screen and the network is idle;
 * - a named node loads for every organ and vessel in the parts list;
 * - when the first frame with the body is drawn (reported; CI draws in
 *   software, so it only fails on a hang);
 * - the title still paints before three.js arrives: the script the page
 *   loads up front stays small, and the 3D bundle comes after it;
 * - the way down from the fork, and the enzyme close-up's viewer and files,
 *   are not part of a first visit.
 *
 * Results are printed and attached to the test as budget.json.
 */

import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { MARKS } from '../src/scene/timing';
import { collectErrors, openApp } from './helpers';

/** The first-interaction budget from the plan, in bytes. */
const BUDGET_BYTES = 5_000_000;
/** Generous: software rendering is slow. The 5 s laptop target is checked by hand with ?stats. */
const FIRST_FRAME_LIMIT_MS = 30_000;
/**
 * The script in the page's own <script> tag, in bytes. three.js is loaded
 * lazily so the title paints first; one ordinary-looking import of a scene
 * module from the app shell is enough to drag it back into this bundle, so
 * this is the guard against that.
 */
const EAGER_SCRIPT_BYTES = 150_000;

interface Group {
  id: string;
  kind: 'organ' | 'vessel' | 'shell';
}

const groups = (
  JSON.parse(readFileSync(new URL('../pipeline/anatomy_parts.json', import.meta.url), 'utf8')) as { groups: Group[] }
).groups;

test('a first visit fits the budget and loads every organ and vessel', async ({ page }, testInfo) => {
  const errors = collectErrors(page);

  const transfers: Promise<{ url: string; bytes: number }>[] = [];
  page.on('requestfinished', (request) => {
    transfers.push(
      request.sizes().then((sizes) => ({ url: request.url(), bytes: sizes.responseHeadersSize + sizes.responseBodySize })),
    );
  });

  await openApp(page);
  // The body is ready a frame before it is first drawn: wait for that frame's mark.
  await page.waitForFunction((name) => performance.getEntriesByName(name).length > 0, MARKS.firstBodyFrame, {
    timeout: FIRST_FRAME_LIMIT_MS,
  });
  await page.waitForLoadState('networkidle');

  const files = (await Promise.all(transfers)).sort((a, b) => b.bytes - a.bytes);
  const total = files.reduce((sum, file) => sum + file.bytes, 0);

  const listed = await page.locator('.parts [data-part]').evaluateAll((buttons) => buttons.map((b) => b.getAttribute('data-part')));
  const timing = await page.evaluate(
    (marks) => ({
      bodyLoadedMs: performance.getEntriesByName(marks.bodyLoaded)[0]?.startTime ?? null,
      firstBodyFrameMs: performance.getEntriesByName(marks.firstBodyFrame)[0]?.startTime ?? null,
    }),
    MARKS,
  );

  const report = { total, budget: BUDGET_BYTES, ...timing, files };
  await testInfo.attach('budget.json', { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
  const mb = (bytes: number) => `${(bytes / 1e6).toFixed(2)} MB`;
  console.log(
    [
      `Transferred ${mb(total)} of the ${mb(BUDGET_BYTES)} budget in ${files.length} requests:`,
      ...files.slice(0, 5).map((file) => `  ${mb(file.bytes)}  ${new URL(file.url).pathname}`),
      `Body decoded at ${timing.bodyLoadedMs?.toFixed(0)} ms; first frame with it at ${timing.firstBodyFrameMs?.toFixed(0)} ms`,
    ].join('\n'),
  );

  expect(total, 'bytes transferred').toBeLessThan(BUDGET_BYTES);
  const eager = await page.locator('script[type="module"][src]').first().getAttribute('src');
  const eagerBytes = files.find((file) => eager && file.url.endsWith(eager))?.bytes ?? 0;
  expect(eagerBytes, `${eager} is the script the page loads up front`).toBeGreaterThan(0);
  expect(eagerBytes, 'three.js has got into the first script').toBeLessThan(EAGER_SCRIPT_BYTES);
  // The way down from the fork is fetched when the journey reaches the fork. The enzyme close-up's viewer (Mol*, three
  // times the size of the rest) and its files are fetched when the reader goes down. Neither is part of a first visit.
  const early = files.map((file) => new URL(file.url).pathname).filter((path) => /WayDownView|PocketScene|\/structures\/.*\.(cif|mvsj)$/.test(path));
  expect(early, 'the way down and the close-up are not loaded on a first visit').toEqual([]);
  const expected = groups.filter((group) => group.kind !== 'shell').map((group) => group.id);
  expect(listed.sort()).toEqual(expected.sort());
  expect(timing.firstBodyFrameMs, 'first frame with the body').not.toBeNull();
  expect(timing.firstBodyFrameMs!).toBeLessThan(FIRST_FRAME_LIMIT_MS);
  expect(errors).toEqual([]);
});
