/**
 * Step 3's promises about the enzyme close-up on its own (/?pocket), checked
 * in a real browser against the production build:
 *
 * - Mol* draws the pocket from the scene the pipeline wrote: the protein, the
 *   heme and the drug are all in the picture, in the page's colours;
 * - the sentence that says the drug is thioridazine and not codeine is on
 *   screen with the picture at every size, without scrolling, and is there
 *   before the picture and when the picture fails;
 * - the picture and the words never overlap: beside each other in a wide
 *   window and on a phone on its side, the picture above on a phone upright;
 * - the whole pocket is in the picture whatever its shape, on a tablet held
 *   upright too, and it follows when a phone or a tablet is turned;
 * - a drag with a mouse or a finger turns the molecule and moves nothing else;
 * - nothing of the viewer shows until the pocket is drawn: Mol*'s canvas is
 *   white until the scene gives it the page's colour;
 * - what the close-up costs is reported: the bytes it downloads beyond the
 *   page itself, and how long until its first picture. It loads none of the
 *   body's files. (That a first visit to the body loads none of the
 *   close-up's is held by budget.spec.ts.)
 *
 * CI draws in software, so no time here is asserted except against a hang.
 */

import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { EnzymeCloseup } from '../src/journey/journey';
import { MARKS } from '../src/scene/timing';
import { PHONES, SIDEWAYS, box, collectErrors, creditWords, holdBack, lightShare, pageFits, twoFrames } from './helpers';

const CLOSEUP = (JSON.parse(readFileSync(new URL('../data/codeine.json', import.meta.url), 'utf8')) as { enzyme_closeup: EnzymeCloseup })
  .enzyme_closeup;
/** Software rendering is slow, and the viewer is 3 MB to read: how long to wait for the picture. */
const SLOW = { timeout: 60_000 };
/** The files only the close-up loads: the viewer, the atoms, the scene. */
const VIEWER = /\/assets\/PocketScene-[\w-]+\.js$/;
const ITS_FILES = [VIEWER, /\/structures\/[\w.-]+\.cif$/, /\/structures\/[\w.-]+\.mvsj$/];
/** The body's own files, which the close-up has no use for. */
const THE_BODYS = /GlassScene|\.glb$/;
const [IPHONE] = PHONES;

/** Open the close-up and wait for its picture. Returns the errors the page logs from then on. */
async function openPocket(page: Page): Promise<string[]> {
  const errors = collectErrors(page);
  await page.goto('/?pocket');
  await expect(page.locator('.pocket')).toHaveAttribute('data-pocket', 'ready', SLOW);
  return errors;
}

const words = (page: Page) => ({
  label: page.locator('.pocket-label'),
  caption: page.locator('.journey-caption'),
  sheet: page.locator('.journey'),
  canvas: page.locator('.pocket-canvas'),
  note: page.locator('.stage-note'),
});

interface Seen {
  /** How many pixels wear each of the scene's colours. */
  gold: number;
  teal: number;
  lavender: number;
  /** The middle of the lavender pixels: where the drug is in the picture. */
  drug: { x: number; y: number };
  /** How far the heme and the drug reach across the picture: their leftmost and rightmost pixels. */
  reach: { left: number; right: number };
}

/** Count the scene's colours in the picture: gold for the protein, teal for the heme, lavender for the drug. */
async function picture(page: Page): Promise<Seen> {
  const png = (await page.screenshot({ clip: await box(page.locator('.pocket-canvas')) })).toString('base64');
  return page.evaluate(async (base64) => {
    const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
    const bitmap = await createImageBitmap(blob);
    // A canvas kept in memory: see painted() in the helpers.
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })!;
    context.drawImage(bitmap, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    const seen = { gold: 0, teal: 0, lavender: 0, drug: { x: 0, y: 0 }, reach: { left: width, right: 0 } };
    const reaches = (x: number) => {
      seen.reach.left = Math.min(seen.reach.left, x);
      seen.reach.right = Math.max(seen.reach.right, x);
    };
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const at = 4 * (y * width + x);
        const [r, g, b] = [data[at], data[at + 1], data[at + 2]];
        const max = Math.max(r, g, b);
        const spread = max - Math.min(r, g, b);
        if (spread === 0) continue;
        const value = max / 255;
        const saturation = spread / max;
        const sixth = max === r ? (g - b) / spread : max === g ? 2 + (b - r) / spread : 4 + (r - g) / spread;
        const hue = (sixth * 60 + 360) % 360;
        // The protein is see-through over a dark page, so its gold is dim; the balls and sticks are lit.
        if (hue >= 30 && hue < 55 && saturation > 0.4 && value > 0.12) seen.gold += 1;
        if (hue >= 160 && hue < 185 && saturation > 0.5 && value > 0.4) {
          seen.teal += 1;
          reaches(x);
        }
        if (hue >= 235 && hue < 270 && saturation > 0.2 && value > 0.5) {
          seen.lavender += 1;
          seen.drug.x += x;
          seen.drug.y += y;
          reaches(x);
        }
      }
    }
    seen.drug.x /= seen.lavender || 1;
    seen.drug.y /= seen.lavender || 1;
    return seen;
  }, png);
}

/** How far the canvas Mol* draws on is from filling the picture's box, in pixels: 0 when it fills it. */
const canvasMisfit = (page: Page) =>
  page.evaluate(() => {
    const [frame, drawn] = ['.pocket-canvas', '.pocket-canvas canvas'].map((selector) => document.querySelector(selector)!.getBoundingClientRect());
    return Math.max(...(['left', 'top', 'right', 'bottom'] as const).map((side) => Math.abs(frame[side] - drawn[side])));
  });

/** The heme and the drug are whole: neither runs off a side of a picture this wide. */
function expectTheSidesIn(seen: Seen, width: number): void {
  expect(seen.reach.left, 'nothing is cut off at the left of the picture').toBeGreaterThan(8);
  expect(seen.reach.right, 'nothing is cut off at the right of the picture').toBeLessThan(width - 8);
}

/** How far the drug has moved in the picture since `before`, in pixels. */
const moved = (before: Seen, after: Seen) => Math.hypot(after.drug.x - before.drug.x, after.drug.y - before.drug.y);

test('draws the pocket beside the sentence that says whose drug it is, and reports what it cost', async ({ page }, testInfo) => {
  const transfers: Promise<{ url: string; bytes: number }>[] = [];
  page.on('requestfinished', (request) => {
    transfers.push(request.sizes().then((sizes) => ({ url: request.url(), bytes: sizes.responseHeadersSize + sizes.responseBodySize })));
  });
  // "Ready" and the first picture's time are only honest if the picture is on the canvas at that
  // moment. So look at the canvas at the moment the page marks it, from inside the page: a
  // canvas keeps what was drawn on it only until the browser has shown it.
  await page.addInitScript((name) => {
    const mark = performance.mark.bind(performance);
    performance.mark = (...given: Parameters<Performance['mark']>) => {
      if (given[0] === name) {
        const probe = new OffscreenCanvas(64, 64).getContext('2d')!;
        probe.drawImage(document.querySelector<HTMLCanvasElement>('.pocket-canvas canvas')!, 0, 0, 64, 64);
        const { data } = probe.getImageData(0, 0, 64, 64);
        let lit = 0;
        // Brighter than the page's background in any channel: part of the molecule.
        for (let at = 0; at < data.length; at += 4) if (Math.max(data[at], data[at + 1], data[at + 2]) > 48) lit += 1;
        Object.assign(window, { __litWhenMarked: lit });
      }
      return mark(...given);
    };
  }, MARKS.firstPocketFrame);
  const errors = await openPocket(page);
  const { label, caption, sheet, canvas, note } = words(page);
  // Of 4,096 points sampled across the canvas, the molecule covers some 1,500.
  expect(await page.evaluate(() => (window as unknown as { __litWhenMarked?: number }).__litWhenMarked), 'the picture is drawn when it is marked as drawn').toBeGreaterThan(400);

  // The sentence first, then what the picture shows, both read without scrolling.
  await expect(label).toHaveText(CLOSEUP.honesty_label);
  await expect(label).toBeInViewport({ ratio: 1 });
  await expect(caption).toHaveText(CLOSEUP.caption);
  await expect(caption).toBeInViewport({ ratio: 1 });
  expect((await box(label)).y, 'the label is above the caption').toBeLessThan((await box(caption)).y);
  await expect(note).toHaveCount(0);
  expect(await pageFits(page)).toBe(true);
  // The picture stops where the words begin.
  const [frame, panel] = [await box(canvas), await box(sheet)];
  expect(frame.x + frame.width, 'the picture ends before the words').toBeLessThanOrEqual(panel.x);
  expect(frame.width * frame.height, 'the picture has most of the window').toBeGreaterThan(0.4 * 1280 * 720);
  expect(await canvasMisfit(page), 'Mol* draws on the whole of the picture’s box').toBeLessThanOrEqual(1);

  // All three are in it. (At this size the heme is some 4,000 pixels and each drug molecule 2,000.)
  const first = await picture(page);
  expect(first.gold, 'the protein, in gold').toBeGreaterThan(20_000);
  expect(first.teal, 'the heme, in teal').toBeGreaterThan(1_000);
  expect(first.lavender, 'the drug, in lavender').toBeGreaterThan(1_000);
  expectTheSidesIn(first, frame.width);

  // A drag turns it, and the page stays where it is.
  const from = { x: frame.x + frame.width * 0.3, y: frame.y + frame.height * 0.3 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 90, from.y + 20, { steps: 6 });
  await page.mouse.move(from.x + 180, from.y + 40, { steps: 6 });
  await page.mouse.up();
  let turned = first;
  await expect
    .poll(async () => moved(first, (turned = await picture(page))), { ...SLOW, message: 'the drug moves in the picture when it is dragged' })
    .toBeGreaterThan(12);
  expect(turned.lavender, 'the drug is still in the picture').toBeGreaterThan(500);
  expect(await page.evaluate(() => window.scrollX + window.scrollY)).toBe(0);

  // What it cost. The page's own script, style and fonts come either way; the rest is the close-up's.
  await page.waitForLoadState('networkidle');
  const files = (await Promise.all(transfers)).sort((a, b) => b.bytes - a.bytes);
  const path = (file: { url: string }) => new URL(file.url).pathname;
  const its = files.filter((file) => ITS_FILES.some((name) => name.test(path(file))));
  expect(its.map(path).sort(), 'the viewer, the atoms and the scene, each once').toEqual([
    expect.stringMatching(VIEWER),
    CLOSEUP.structure.url,
    CLOSEUP.scene.url,
  ]);
  expect(files.map(path).filter((name) => THE_BODYS.test(name)), 'none of the body is loaded for the close-up').toEqual([]);
  const firstPictureMs = await page.evaluate((name) => performance.getEntriesByName(name)[0]?.startTime ?? null, MARKS.firstPocketFrame);
  expect(firstPictureMs, 'the first picture is marked').not.toBeNull();
  const report = { closeup: its.reduce((sum, file) => sum + file.bytes, 0), page: files.reduce((sum, file) => sum + file.bytes, 0), firstPictureMs, files };
  await testInfo.attach('closeup.json', { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
  const mb = (bytes: number) => `${(bytes / 1e6).toFixed(2)} MB`;
  console.log(
    [
      `The close-up transferred ${mb(report.closeup)} of its own, ${mb(report.page)} with the page, in ${files.length} requests:`,
      ...its.map((file) => `  ${mb(file.bytes)}  ${path(file)}`),
      `First picture at ${firstPictureMs?.toFixed(0)} ms`,
    ].join('\n'),
  );

  expect(errors).toEqual([]);
});

for (const phone of PHONES) {
  test(`on ${phone.name}, shows the pocket above its words with the label in view`, async ({ page }) => {
    await page.setViewportSize(phone);
    const errors = await openPocket(page);
    const { label, sheet, canvas } = words(page);

    // The label is read without scrolling or opening anything.
    await expect(label).toHaveText(CLOSEUP.honesty_label);
    await expect(label).toBeInViewport({ ratio: 1 });
    expect(await pageFits(page)).toBe(true);
    // The picture has the model's place: above the sheet, clear of it, and as much of the screen.
    const [frame, foot] = [await box(canvas), await box(sheet)];
    expect(frame.y + frame.height, 'the picture ends above the sheet').toBeLessThanOrEqual(foot.y + 1);
    expect(frame.height, 'the picture keeps its share of the screen').toBeGreaterThanOrEqual(phone.height * phone.model);
    expect([frame.x, frame.width], 'the picture is as wide as the screen').toEqual([0, phone.width]);
    expect(await canvasMisfit(page), 'Mol* draws on the whole of the picture’s box').toBeLessThanOrEqual(1);
    expect(foot.x).toBeGreaterThanOrEqual(0);
    expect(foot.x + foot.width).toBeLessThanOrEqual(phone.width);
    // Under the sheet, the credit: one line, all of it on screen.
    const credit = await creditWords(page);
    expect(credit.top, 'the credit starts below the sheet').toBeGreaterThanOrEqual(foot.y + foot.height);
    expect(credit.height, 'the credit is one line').toBeLessThan(24);
    expect(credit.left).toBeGreaterThanOrEqual(0);
    expect(credit.right, 'the credit ends on the screen').toBeLessThanOrEqual(phone.width);
    expect(credit.bottom).toBeLessThanOrEqual(phone.height);

    // The whole pocket is in the picture: the heme and the drug, not cut off by the frame's sides.
    const seen = await picture(page);
    const share = (frame.width * frame.height) / (912 * 532); // of the wide window's picture
    expect(seen.teal, 'the heme').toBeGreaterThan(1_000 * share * 0.5);
    expect(seen.lavender, 'the drug').toBeGreaterThan(1_000 * share * 0.5);
    expect(seen.drug.x, 'the drug is in the middle half of the picture').toBeGreaterThan(frame.width * 0.25);
    expect(seen.drug.x).toBeLessThan(frame.width * 0.75);
    expectTheSidesIn(seen, frame.width);

    // The caption is longer than the sheet: the rest of it, and its sources, are a scroll away inside the sheet.
    const reach = await page.evaluate(() => {
      const body = document.querySelector('.journey-body')!;
      body.scrollTop = body.scrollHeight;
      const [inner, last] = [body.getBoundingClientRect(), document.querySelector('.journey-sources')!.getBoundingClientRect()];
      return { scrolled: body.scrollTop, cut: last.bottom - inner.bottom };
    });
    expect(reach.cut, 'the sources can be scrolled into view').toBeLessThanOrEqual(1);
    expect(await pageFits(page)).toBe(true);

    expect(errors).toEqual([]);
  });
}

for (const phone of SIDEWAYS) {
  // The first is opened upright and then turned, as a phone is: the picture has to follow.
  const turned = phone === SIDEWAYS[0];
  test(`on ${phone.name} ${turned ? 'turned onto its side' : 'held sideways'}, stands the pocket beside its words`, async ({ page }) => {
    await page.setViewportSize(turned ? { width: phone.height, height: phone.width } : phone);
    const errors = await openPocket(page);
    if (turned) await page.setViewportSize(phone);
    const { label, sheet, canvas } = words(page);

    await expect(label).toHaveText(CLOSEUP.honesty_label);
    await expect(label).toBeInViewport({ ratio: 1 });
    expect(await pageFits(page)).toBe(true);
    const [frame, side] = [await box(canvas), await box(sheet)];
    expect(frame.x + frame.width, 'the picture ends before the words').toBeLessThanOrEqual(side.x + 1);
    expect(frame.width, 'the picture has at least half the width').toBeGreaterThanOrEqual(phone.width * 0.5);
    await expect.poll(() => canvasMisfit(page), { ...SLOW, message: 'Mol* draws on the whole of the picture’s box' }).toBeLessThanOrEqual(1);
    expect(side.x + side.width).toBeLessThanOrEqual(phone.width);
    // The credit lies over the foot of the picture and never runs under the words.
    const credit = await creditWords(page);
    expect(credit.right, 'the credit ends before the words').toBeLessThanOrEqual(side.x);
    expect(credit.left).toBeGreaterThanOrEqual(0);
    expect(credit.bottom).toBeLessThanOrEqual(phone.height);

    // The whole pocket is in it, in the middle, whichever way up the phone was when the page opened.
    let seen!: Seen;
    await expect.poll(async () => (seen = await picture(page)).teal, { ...SLOW, message: 'the heme' }).toBeGreaterThan(150);
    expect(seen.lavender, 'the drug').toBeGreaterThan(150);
    expect(seen.drug.x, 'the drug is in the middle half of the picture').toBeGreaterThan(frame.width * 0.25);
    expect(seen.drug.x).toBeLessThan(frame.width * 0.75);
    expect(seen.drug.y, 'and in the middle half of its height').toBeGreaterThan(frame.height * 0.25);
    expect(seen.drug.y).toBeLessThan(frame.height * 0.75);
    expectTheSidesIn(seen, frame.width);

    expect(errors).toEqual([]);
  });
}

test('on a tablet held upright, stands back so the sides of the pocket are in the picture', async ({ page }) => {
  // The words stand beside the picture as in any wide window, which leaves it much taller than wide.
  const upright = { width: 768, height: 1024 };
  await page.setViewportSize(upright);
  const errors = await openPocket(page);
  const { label, caption, canvas } = words(page);
  await expect(label).toBeInViewport({ ratio: 1 });
  await expect(caption).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.journey-sources')).toBeInViewport({ ratio: 1 });
  expect(await pageFits(page)).toBe(true);
  const frame = await box(canvas);
  expect(frame.height / frame.width, 'the picture is much taller than wide').toBeGreaterThan(1.5);

  // The camera's own place fits the pocket to the picture's height; here it has to fit the width.
  const tall = await picture(page);
  expect(tall.teal, 'the heme').toBeGreaterThan(300);
  expect(tall.lavender, 'the drug').toBeGreaterThan(300);
  expectTheSidesIn(tall, frame.width);

  // Turned onto its side there is width to spare, and the camera comes forward again by as much.
  await page.setViewportSize({ width: upright.height, height: upright.width });
  let wide!: Seen;
  await expect
    .poll(async () => (wide = await picture(page)).lavender / tall.lavender, { ...SLOW, message: 'the drug is drawn larger once the picture is wide' })
    .toBeGreaterThan(1.2);
  expectTheSidesIn(wide, (await box(canvas)).width);
  expect(await canvasMisfit(page)).toBeLessThanOrEqual(1);

  expect(errors).toEqual([]);
});

test.describe('with a finger', () => {
  test.use({ viewport: { width: IPHONE.width, height: IPHONE.height }, hasTouch: true, isMobile: true });

  test('a swipe on the pocket turns the molecule and does not move the page', async ({ page }) => {
    const errors = await openPocket(page);
    const cdp = await page.context().newCDPSession(page);
    type Point = [x: number, y: number];
    const fingers = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });

    // Every gesture on the picture belongs to the viewer: the browser neither scrolls nor zooms for it.
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.pocket-canvas canvas')!).touchAction)).toBe('none');
    const frame = await box(page.locator('.pocket-canvas'));
    const before = await picture(page);
    const y = Math.round(frame.y + frame.height * 0.3);
    await fingers('touchStart', [[80, y]]);
    for (let x = 100; x <= 240; x += 20) await fingers('touchMove', [[x, y + (x - 80) / 4]]);
    await fingers('touchEnd', []);
    await expect
      .poll(async () => moved(before, await picture(page)), { ...SLOW, message: 'the drug moves in the picture when it is swiped' })
      .toBeGreaterThan(6);
    expect(await page.evaluate(() => window.scrollX + window.scrollY)).toBe(0);
    await expect(page.locator('.pocket-label')).toBeInViewport({ ratio: 1 });

    expect(errors).toEqual([]);
  });
});

test('shows nothing of the viewer until the pocket is drawn', async ({ page }) => {
  const errors = collectErrors(page);
  const release = await holdBack(page, /\.cif$/);
  await page.goto('/?pocket');
  const canvas = page.locator('.pocket-canvas canvas');
  // Mol* is up: it has made its canvas the size of the picture's box, and drawn on it.
  await expect(canvas).toHaveCount(1, SLOW);
  await expect.poll(() => canvasMisfit(page), SLOW).toBeLessThan(1);
  await twoFrames(page);
  await expect(page.locator('.pocket')).toHaveAttribute('data-pocket', 'loading');
  await expect(canvas).toBeHidden();
  const light = await lightShare(page, page.locator('.pocket-canvas'));
  expect(light, `how much of the picture's box is light while the viewer loads: ${light}`).toBeLessThan(0.02);
  await expect(words(page).note).toHaveText('Loading the molecule viewer…');

  release();
  await expect(page.locator('.pocket')).toHaveAttribute('data-pocket', 'ready', SLOW);
  await expect(canvas).toBeVisible();
  expect(errors).toEqual([]);
});

for (const lost of [
  { what: 'the scene', file: /\.mvsj$/ },
  { what: 'the atoms', file: /\.cif$/ },
  { what: 'the viewer', file: VIEWER },
]) {
  test(`keeps its words and says so when ${lost.what} cannot be loaded`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.route(lost.file, (route) => route.abort());
    await page.goto('/?pocket');
    const { label, caption, note } = words(page);
    // The words do not wait for the picture.
    await expect(label).toHaveText(CLOSEUP.honesty_label);
    await expect(page.locator('.pocket')).toHaveAttribute('data-pocket', 'unavailable', SLOW);
    await expect(note).toHaveText('The 3D picture could not be drawn in this browser. The words beside it still hold.');
    await expect(label).toBeInViewport({ ratio: 1 });
    await expect(caption).toHaveText(CLOSEUP.caption);
    // Nothing half-drawn is left behind, and the failure is in the console for whoever looks.
    await expect(page.locator('.pocket-canvas canvas')).toHaveCount(0);
    expect(errors.some((error) => error.includes('The enzyme close-up is unavailable'))).toBe(true);
  });
}
