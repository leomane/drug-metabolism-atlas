/**
 * How smoothly the way down is drawn by this machine's own graphics card
 * (npm run frames).
 *
 * This is a ruler, not a check: nothing in it fails on a slow machine. The
 * browser checks draw in software wherever they run, so that their pictures
 * are the same everywhere, and that makes them blind to one thing: whether
 * going from stop to stop is smooth on a real device. This opens the atlas
 * in the Chrome installed on this machine, with the graphics card Chrome
 * gives any page there, goes to the fork and down, and takes every leg of
 * the way down and back up, twice over, because the first showing of a
 * picture can cost more than the second. For each leg it prints how long it
 * took and how far apart its frames were.
 *
 *   ATLAS_URL=https://… npm run frames     a deployed copy
 *   npm run frames                         the build served on port 4173
 *
 * The first lines it prints name what drew the pictures. If they say
 * SwiftShader or llvmpipe, the browser drew in software and the numbers say
 * nothing about a graphics card: run it again with FRAMES_HEADED=1, which
 * opens a window. FRAMES_BROWSER names another installed browser (msedge).
 * FRAMES_SOFTWARE=1 asks for software drawing on purpose, to try the ruler
 * itself on a machine that has no graphics card.
 *
 * How it measures: the page notes the time of every frame it is asked to
 * draw (requestAnimationFrame), of every click, and of each change in what
 * the way down and the body's camera say they are doing. A leg runs from the
 * click that asks for it to the change that ends it, so a page held up
 * inside the click shows as one long gap at the start ("first").
 *
 * Each line also says when in the leg its longest gap fell, and lists the
 * tasks that held the page for 50 ms or more, as Chrome reports them. A long
 * gap with such a task under it was made by the page's own work. A long gap
 * with none was made further on, by the browser putting the picture together
 * or by the graphics card.
 *
 * What it cannot see: these are the frames the page was asked for, not the
 * ones that reached the screen. With a graphics card the browser holds the
 * next frame back while the card is behind, so a card that cannot keep up
 * shows as wider gaps. Software drawing in a headless browser does not hold
 * back that way (frames queue, and the page is asked for sixty a second
 * while the screen gets two), which is one more reason its numbers mean
 * nothing. A person's eye on the same page is the other half of the answer.
 */

import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Journey } from '../src/journey/journey';
import { twoFrames } from './helpers';

const JOURNEY = JSON.parse(readFileSync(new URL('../data/codeine.json', import.meta.url), 'utf8')) as Journey;
/** The step the way down leaves from. */
const FORK = JOURNEY.route.find((step) => step.fork)!;

/** What the page noted down: when it was given each frame, and what happened when, by its own clock in milliseconds. */
interface Noted {
  frames: number[];
  events: { what: string; at: number }[];
}

/** How long anything here may take to appear: the molecule viewer is 3 MB to fetch. */
const SLOW = { timeout: 120_000 };
/** What a task that held the page is noted as, before its length in milliseconds. */
const TASK = 'task=';
/**
 * How long the ruler waits on the liver before the first leg, in
 * milliseconds. The molecule viewer goes on working for a moment after it
 * says it is ready, and a reader is still reading the liver's words then.
 */
const SETTLE_MS = 2_000;

/** Have the page note its frames, its clicks, and what the way down and the camera say they are doing. */
async function note(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const noted: { frames: number[]; events: { what: string; at: number }[] } = { frames: [], events: [] };
    Object.assign(window, { __noted: noted });
    const tick = (now: number) => {
      noted.frames.push(now);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    document.addEventListener('click', () => noted.events.push({ what: 'click', at: performance.now() }), true);
    try {
      // Tasks that hold the page for 50 ms or more, each noted at its start. The word before the figure is TASK's.
      new PerformanceObserver((list) => {
        for (const task of list.getEntries()) noted.events.push({ what: `task=${Math.round(task.duration)}`, at: task.startTime });
      }).observe({ type: 'longtask' });
    } catch {
      // A browser that does not report them: the lines then say "none" where they could not know.
    }
    const last = new Map<string, string>();
    const say = (name: string, value: string) => {
      if (last.get(name) === value) return;
      last.set(name, value);
      noted.events.push({ what: `${name}=${value}`, at: performance.now() });
    };
    new MutationObserver(() => {
      const way = document.querySelector<HTMLElement>('.way');
      say('view', document.querySelector<HTMLElement>('.stage > .stage-canvas')?.dataset.view ?? 'none');
      say('travelling', way?.hasAttribute('data-travelling') ? 'yes' : 'no');
      say('pocket', way?.dataset.pocket ?? 'none');
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-view', 'data-travelling', 'data-pocket'] });
  });
}

/** Everything noted since the last time this was asked. */
const sinceLast = (page: Page): Promise<Noted> =>
  page.evaluate(() => {
    const noted = (window as unknown as { __noted: Noted }).__noted;
    return { frames: noted.frames.splice(0), events: noted.events.splice(0) };
  });

/** One line for a run of frames from a click to the time it ended. */
function line(name: string, { frames, events }: Noted, from: number, to: number): string {
  // The click itself stands for a frame, so that the wait for the first picture after it is counted.
  const stamps = [from, ...frames.filter((stamp) => stamp > from && stamp <= to)];
  const after = frames.find((stamp) => stamp > to);
  if (after !== undefined) stamps.push(after);
  const gaps = stamps.slice(1).map((stamp, index) => stamp - stamps[index]);
  if (gaps.length === 0) return `${name.padEnd(38)} no frame in ${(to - from).toFixed(0)} ms`;
  const took = stamps.at(-1)! - stamps[0];
  const sorted = [...gaps].sort((one, other) => one - other);
  const at = (share: number) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))];
  const number = (value: number, width: number, places = 0) => value.toFixed(places).padStart(width);
  const longest = sorted.at(-1)!;
  /** Seconds into the leg. */
  const into = (stamp: number) => `${(Math.max(0, stamp - from) / 1000).toFixed(2)} s`;
  // A click's own task starts a moment before the click is heard, so a task counts if it was still running at the click.
  const tasks = events
    .filter(({ what }) => what.startsWith(TASK))
    .map(({ what, at }) => ({ ms: Number(what.slice(TASK.length)), at }))
    .filter(({ ms, at }) => at + ms > from && at < stamps.at(-1)!);
  return [
    name.padEnd(38),
    `${number(took / 1000, 6, 2)} s`,
    `${number(gaps.length, 5)} frames`,
    `${number((1000 * gaps.length) / took, 4)} a second`,
    `middle gap ${number(at(0.5), 6, 1)} ms`,
    `19 in 20 under ${number(at(0.95), 6, 1)} ms`,
    `longest ${number(longest, 7, 1)} ms at ${into(stamps[gaps.indexOf(longest)])}`,
    `first ${number(gaps[0], 7, 1)} ms`,
    `page held 50 ms or more: ${tasks.length === 0 ? 'none' : tasks.map(({ ms, at }) => `${ms} ms at ${into(at)}`).join(', ')}`,
  ].join('   ');
}

test('how the way down is drawn on this machine', async ({ page, browser }) => {
  await note(page);
  await page.goto('/');
  const stage = page.locator('.stage');
  await expect(stage).toHaveAttribute('data-body', 'ready', SLOW);

  const drawnBy = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const named = gl?.getExtension('WEBGL_debug_renderer_info');
    return {
      card: gl ? String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'no WebGL 2',
      atlas: document.querySelector('.stage-tag')?.textContent?.trim() ?? 'not said',
      window: `${window.innerWidth} by ${window.innerHeight} at ${window.devicePixelRatio}x`,
    };
  });
  const lines = [
    `Drawn by: ${drawnBy.card}`,
    `The atlas draws with: ${drawnBy.atlas}. Window: ${drawnBy.window}.`,
    `Browser: ${browser.browserType().name()} ${browser.version()}`,
    /swiftshader|llvmpipe|software/i.test(drawnBy.card) ? 'THIS IS SOFTWARE DRAWING: the numbers below say nothing about a graphics card.' : '',
    '',
  ];

  // To the fork, with the dose in the liver, as a reader comes to it.
  await page.locator(`.journey-rail [data-step="${FORK.step}"]`).click();
  await expect(page.locator('.journey h2')).toHaveText(FORK.title);
  await expect(stage).toHaveAttribute('data-dose', 'arrived', SLOW);
  const model = page.locator('.stage > .stage-canvas');
  const way = page.locator('.way');
  await expect(page.locator('.journey-way')).toBeVisible();

  /** Press something, wait for what ends the leg, and say how the frames between fell. */
  const leg = async (name: string, press: () => Promise<void>, ended: () => Promise<void>, endsWith: string) => {
    await sinceLast(page);
    await press();
    await ended();
    // Two more frames, so that the one after the end is in.
    await twoFrames(page);
    const noted = await sinceLast(page);
    const from = noted.events.find((event) => event.what === 'click')?.at;
    const to = noted.events.findLast((event) => event.what === endsWith)?.at;
    lines.push(from === undefined || to === undefined ? `${name.padEnd(38)} not seen: ${JSON.stringify(noted.events)}` : line(name, noted, from, to));
    return { noted, from };
  };

  // Down from the fork: the camera travels to the liver, and the molecule viewer starts up once it is there.
  const went = await leg(
    'Fork to the liver (camera)',
    () => page.locator('.journey-way').click(),
    () => expect(model).toHaveAttribute('data-view', 'held', SLOW),
    'view=held',
  );
  await expect(way).toHaveAttribute('data-pocket', 'ready', SLOW);
  const ready = (await sinceLast(page)).events.find((event) => event.what === 'pocket=ready')?.at ?? went.noted.events.find((event) => event.what === 'pocket=ready')?.at;
  if (ready !== undefined && went.from !== undefined) lines.push(`${'  the molecule viewer was ready'.padEnd(38)} ${((ready - went.from) / 1000).toFixed(2).padStart(6)} s after the press`);
  await page.waitForTimeout(SETTLE_MS);
  lines.push(`${'  then'.padEnd(38)} ${(SETTLE_MS / 1000).toFixed(2).padStart(6)} s on the liver, as a reader reading its words would be, before the first leg`);

  const title = page.locator('.way .journey h2');
  const step = (name: string) => page.locator('.way .journey-controls > button', { hasText: name });
  for (const time of ['the first time', 'a second time']) {
    lines.push('', `Crossfading between stops, ${time}:`);
    for (const direction of ['Next', 'Back']) {
      for (let count = 0; count < 3; count += 1) {
        const from = (await title.textContent())?.trim();
        const stop = await way.getAttribute('data-stop');
        await leg(
          `  from ${from}`,
          () => step(direction).click(),
          async () => {
            await expect(way).not.toHaveAttribute('data-stop', stop!);
            await expect(way).not.toHaveAttribute('data-travelling', SLOW);
          },
          'travelling=no',
        );
        const last = lines.length - 1;
        lines[last] = lines[last].replace(`  from ${from}`.padEnd(38), `  ${from} to ${(await title.textContent())?.trim()}`.padEnd(38));
      }
    }
  }

  // Back to the journey from the liver: the molecule viewer shuts down inside the click, then the camera travels home.
  lines.push('');
  await leg(
    'The liver back to the fork (camera)',
    () => page.locator('.way-leave').click(),
    () => expect(model).toHaveAttribute('data-view', 'home', SLOW),
    'view=home',
  );

  console.log(`\n${lines.join('\n')}\n`);
});
