/** What the specs share: listening for errors, opening the app, the phones it is checked on, and a few measurements. */

import { expect, type Locator, type Page } from '@playwright/test';

/** The errors the page throws or logs from now on. Each spec ends by expecting none. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

/** Open the app and wait until the hero body is in the scene. Software rendering is slow, so the wait is long. */
export async function openApp(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('.stage')).toHaveAttribute('data-body', 'ready', { timeout: 60_000 });
}

/**
 * A phone held upright, as its browser shows the page: the address bar and the toolbar take the rest.
 * `model` is the least share of the screen's height the model keeps. The narrowest phone gives up a
 * little of it, because its captions wrap onto more lines and the sheet is a line taller for them.
 */
export const PHONES = [
  { name: 'an iPhone', width: 390, height: 664, model: 0.5 },
  { name: 'a small Android phone', width: 360, height: 640, model: 0.5 },
  { name: 'the narrowest phone', width: 320, height: 568, model: 0.45 },
];
/** A phone on its side: too short to stack the model and the step, so they stand side by side. */
export const SIDEWAYS = [
  { name: 'a phone', width: 844, height: 390 },
  { name: 'a small phone', width: 568, height: 320 },
];

export const box = async (locator: Locator) => (await locator.boundingBox())!;
/** Whether the page fits the screen both ways, so that nothing scrolls but the step's own words. */
export const pageFits = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth <= root.clientWidth && root.scrollHeight <= root.clientHeight;
  });

/** Where the credit's words are drawn: the text itself, which may be narrower than its box or run out of it. */
export const creditWords = (page: Page) =>
  page.evaluate(() => {
    const words = document.createRange();
    words.selectNodeContents(document.querySelector('.stage-credit')!);
    const { left, top, right, bottom } = words.getBoundingClientRect();
    return { left, top, right, bottom, height: bottom - top };
  });

/** A colour as a range of hue in degrees, with the least saturation and brightness that count, each from 0 to 1. */
export interface Tint {
  hue: [number, number];
  saturation: number;
  value: number;
}

/**
 * Where one colour is drawn in a part of the page: how many pixels wear it,
 * and the box they lie in, in CSS pixels from that part's top left corner.
 * The box is empty (right less than left) when there are none.
 */
export async function painted(page: Page, part: Locator, tint: Tint): Promise<{ count: number; left: number; right: number; top: number; bottom: number }> {
  const png = (await page.screenshot({ clip: await box(part) })).toString('base64');
  return page.evaluate(
    async ([base64, { hue: wanted, saturation: leastSaturation, value: leastValue }]) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
      context.drawImage(bitmap, 0, 0);
      const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      const seen = { count: 0, left: width, right: -1, top: height, bottom: -1 };
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const at = 4 * (y * width + x);
          const [r, g, b] = [data[at], data[at + 1], data[at + 2]];
          const max = Math.max(r, g, b);
          const spread = max - Math.min(r, g, b);
          if (spread === 0 || max / 255 < leastValue || spread / max < leastSaturation) continue;
          const sixth = max === r ? (g - b) / spread : max === g ? 2 + (b - r) / spread : 4 + (r - g) / spread;
          const hue = (sixth * 60 + 360) % 360;
          if (hue < wanted[0] || hue >= wanted[1]) continue;
          seen.count += 1;
          seen.left = Math.min(seen.left, x);
          seen.right = Math.max(seen.right, x);
          seen.top = Math.min(seen.top, y);
          seen.bottom = Math.max(seen.bottom, y);
        }
      }
      return seen;
    },
    [png, tint] as const,
  );
}

/** Let the page draw twice more, so that what has just changed is on screen. */
export const twoFrames = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

/** How much of a part of the page is drawn light, from 0 to 1. A dark page with a line of words on it has next to none. */
export async function lightShare(page: Page, part: Locator): Promise<number> {
  const png = (await page.screenshot({ clip: await box(part) })).toString('base64');
  return page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let light = 0;
    for (let at = 0; at < data.length; at += 4) if (Math.max(data[at], data[at + 1], data[at + 2]) > 127) light += 1;
    return light / (data.length / 4);
  }, png);
}

/**
 * Hold a file back until the returned function is called. With its atoms
 * held back Mol* is up and has its canvas, and has no scene to draw yet: the
 * page stays as it is while the viewer loads, for as long as a check needs.
 */
export async function holdBack(page: Page, file: RegExp): Promise<() => void> {
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  await page.route(file, async (route) => {
    await held;
    await route.continue();
  });
  return release;
}
