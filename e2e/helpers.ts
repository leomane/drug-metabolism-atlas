/** What the specs share: their `test`, listening for errors, opening the app, the phones it is checked on, and a few measurements. */

import { test as base, expect, type Locator, type Page } from '@playwright/test';

/**
 * Keeps a page's frames in step with the drawing. It runs in the page, before the page's own scripts.
 *
 * On a graphics card a browser gives a page its next frame when the card is ready for one. Where the drawing is done
 * in software, as it is in these checks, the browser goes on giving the page frames while the software is still at
 * work on earlier ones. A body in motion is then drawn as much as twelve seconds behind the page, and each picture
 * taken, each press and each look at the layout waits for the drawing to catch up.
 *
 * So here the page is given a frame only once all it drew in the frame before has been drawn. What the page does in
 * a frame is not changed and no frame it asked for is dropped: they come at the pace the drawing keeps, as they
 * would from a card. That pace is slow, two or three frames a second with the body in motion, so a check that
 * means "shown on the way" counts frames and does not trust the clock alone: two such frames are most of a second
 * apart. The journey tells its time by the clock, so a dose takes about as long to travel as it did.
 *
 * `npm run frames` (frames.measure.ts) is not given this: it times a real card, as it is.
 */
function framesInStep(): void {
  const ask = window.requestAnimationFrame.bind(window);
  // Every WebGL 2 picture the page starts: the body's, and the molecule viewer's.
  const pictures = new Set<WebGL2RenderingContext>();
  const getContext = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, ...asked: unknown[]) => unknown;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...asked: unknown[]) {
    const context = getContext.apply(this, asked);
    if (context instanceof WebGL2RenderingContext) pictures.add(context);
    return context;
  } as typeof HTMLCanvasElement.prototype.getContext;

  // A marker in each picture's work, put after the last frame given. It is passed once that work is done.
  const drawing: { gl: WebGL2RenderingContext; mark: WebGLSync }[] = [];
  let waiting = new Map<number, FrameRequestCallback>();
  let asked = 0;
  let due = false;
  const again = () => {
    if (due) return;
    due = true;
    ask(turn);
  };
  const turn = (time: number) => {
    due = false;
    for (let at = drawing.length - 1; at >= 0; at -= 1) {
      const { gl, mark } = drawing[at];
      if (gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED) continue; // still drawing
      gl.deleteSync(mark);
      drawing.splice(at, 1);
    }
    if (drawing.length > 0) return again();
    const callbacks = [...waiting.values()];
    waiting = new Map();
    for (const callback of callbacks) {
      try {
        callback(time);
      } catch (error) {
        // As the browser does: the others still get their frame, and the error is the page's.
        setTimeout(() => {
          throw error;
        });
      }
    }
    for (const gl of pictures) {
      const mark = gl.isContextLost() ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!mark) continue;
      gl.flush();
      drawing.push({ gl, mark });
    }
  };
  window.requestAnimationFrame = (callback) => {
    waiting.set((asked += 1), callback);
    again();
    return asked;
  };
  window.cancelAnimationFrame = (id) => void waiting.delete(id);
}

/** Playwright's `test`, with the frames of every page it opens kept in step with the drawing: see framesInStep(). */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(framesInStep);
    await use(context);
  },
});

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
/** A tablet upright: the words are beside the picture, as in any wide window, and the picture is much taller than it is wide. */
export const TABLET = { name: 'a tablet upright', width: 768, height: 1024 };
/** The smallest pointer target WCAG 2.2 accepts, in CSS pixels (2.5.8): the least a finger is asked to press. */
export const MIN_TARGET_PX = 24;

/** A place on the page, in CSS pixels. */
export type Point = [x: number, y: number];

/** Fingers on the page's glass. Returns how to put them down, move them, or (with no points) lift them. */
export async function touchScreen(page: Page): Promise<(type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) => Promise<unknown>> {
  const cdp = await page.context().newCDPSession(page);
  return (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
}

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
 *
 * The picture is read back in the page on a canvas kept in memory
 * (`willReadFrequently`), here and in the two readers below. A canvas of the
 * usual kind is kept by the graphics process, and reading it waits for all
 * that process has still to draw: twelve seconds a reading at the liver's
 * close view, in the Chrome that GitHub's runners use, where the software
 * that stands in for a graphics card is that far behind.
 */
export async function painted(page: Page, part: Locator, tint: Tint): Promise<{ count: number; left: number; right: number; top: number; bottom: number }> {
  const png = (await page.screenshot({ clip: await box(part) })).toString('base64');
  return page.evaluate(
    async ([base64, { hue: wanted, saturation: leastSaturation, value: leastValue }]) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })!;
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
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let light = 0;
    for (let at = 0; at < data.length; at += 4) if (Math.max(data[at], data[at + 1], data[at + 2]) > 127) light += 1;
    return light / (data.length / 4);
  }, png);
}

/**
 * How many pixels differ between two pictures of one size, by more than a
 * step or two of rounding. Each is a screenshot, as Playwright returns it.
 */
export function differing(page: Page, one: Buffer, other: Buffer): Promise<number> {
  return page.evaluate(
    async (shots) => {
      const pixels = async (base64: string) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
        const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })!;
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      };
      const first = await pixels(shots[0]);
      const second = await pixels(shots[1]);
      if (first.length !== second.length) return Number.NaN;
      let changed = 0;
      for (let at = 0; at < first.length; at += 4) {
        if (Math.abs(first[at] - second[at]) + Math.abs(first[at + 1] - second[at + 1]) + Math.abs(first[at + 2] - second[at + 2]) > 6) changed += 1;
      }
      return changed;
    },
    [one.toString('base64'), other.toString('base64')],
  );
}

/**
 * Lets a check hold the page's own frames back. Call it before the page is
 * opened. The function it returns holds them (true) or lets them go (false).
 *
 * While they are held, whatever the page asks to do at its next frame waits:
 * nothing in it moves and its scenes draw nothing new. The browser goes on
 * laying the page out and showing it, so the window can change shape, a
 * style can change and a picture can be taken meanwhile, and what was done
 * is sure to be in place before the page's next step on any machine, slow or
 * fast. It also lets the graphics process catch up, so pictures taken one
 * after another while the frames are held do not each wait for it.
 *
 * Do not wait on `twoFrames` while they are held: it would wait for ever. A
 * held frame has no number to cancel it by, so hold them only where the page
 * cancels none: at rest, or on a camera's travel that nothing interrupts.
 */
export async function frameHold(page: Page): Promise<(held: boolean) => Promise<void>> {
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    const waiting: FrameRequestCallback[] = [];
    const frames = {
      held: false,
      release() {
        frames.held = false;
        for (const callback of waiting.splice(0)) ask(callback);
      },
    };
    Object.assign(window, { __frameHold: frames });
    window.requestAnimationFrame = (callback) => (frames.held ? (waiting.push(callback), 0) : ask(callback));
  });
  return (held) =>
    page.evaluate((hold) => {
      const own = (window as unknown as { __frameHold: { held: boolean; release: () => void } }).__frameHold;
      if (hold) own.held = true;
      else own.release();
    }, held);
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
