/**
 * Step 3's promises about the way down, checked in a real browser against
 * the production build. The first half opens it by its address (/?descent),
 * where a stop or a moment between two can be held still:
 *
 * - every stop is drawn at the size the scale bar says: the liver in the
 *   body model, the cell 25 µm across, the membrane 3.75 nm thick with the
 *   enzyme 69.5 Å wide on it, and the pocket at the view the close-up opens
 *   on. The bar is measured against the pictures themselves, not against
 *   the numbers the page was given;
 * - crossfading, the view only ever narrows on the way down, two pictures
 *   that share the screen are at one scale and their strengths add up to
 *   one, and a leg takes its time rather than flashing past;
 * - where one picture hands over to the next, the two show the same thing
 *   in the same place: one level line for the cell and the membrane, and
 *   for the membrane and the crystal a disc the whole enzyme fits;
 * - the crystal is never on screen without the sentence that says which
 *   drug is in it;
 * - nothing of the crystal shows until its picture is whole, and if it
 *   arrives while the view is part-way its first picture is already at the
 *   course's width;
 * - on a phone, upright or on its side, the picture and the words do not
 *   overlap and the scale bar lies over the picture;
 * - the keyboard can turn the crystal, bring it nearer and put it back.
 *
 * The second half comes to it as a reader does, from the journey's fork:
 *
 * - the button on the branch that makes morphine takes the reader down in
 *   the journey's own stage, with the same body model, whose camera travels
 *   in to the liver and holds it in the way down's picture at the bar's
 *   scale. Escape, or the button over the picture, brings the journey back
 *   as it was, with the focus on the button that led down;
 * - the same way down is offered a second time over the journey's controls,
 *   in reach in every window however far the figure is scrolled, and
 *   taking no room from Back, Play and Next. On a phone upright it is put
 *   away with the figure, and comes back with it;
 * - the way down is fetched when the journey reaches the fork, and the
 *   molecule viewer when the reader goes down, and neither before;
 * - a window that changes shape while the camera is on its way in still
 *   ends with the liver in the picture as it then is;
 * - under reduced motion the camera cuts both ways;
 * - on a phone the way in is in the fork's figure, the way back is in the
 *   title's row, and what in a drawing is to scale waits behind the same
 *   button as a step's notes;
 * - if the way down cannot be fetched, the journey stays as it was.
 *
 * The first check runs with reduced motion, which also holds that the way
 * down then cuts and nothing moves. CI draws in software, so no time here is
 * asserted except "not too soon", from the page's own clock.
 */

import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import type { Journey } from '../src/journey/journey';
import { MIN_TARGET_PX, PHONES, SIDEWAYS, TABLET, type Tint, box, collectErrors, creditWords, differing, frameHold, holdBack, painted, pageFits, test, twoFrames } from './helpers';

const JOURNEY = JSON.parse(readFileSync(new URL('../data/codeine.json', import.meta.url), 'utf8')) as Journey;
const WAY = JOURNEY.way_down;
const [FIRST, CELL, MEMBRANE] = WAY.stops;
const CLOSEUP = JOURNEY.enzyme_closeup;
/** Software rendering is slow, and the viewer is 3 MB to read: how long to wait for a picture. */
const SLOW = { timeout: 90_000 };
/** The lit liver's middle may be this far from the picture's, as a share of the picture's shorter side: its lit rim is not even all round. */
const OFF_CENTRE = 0.05;
/** The liver by the bar, as a share of what the model says it measures. Its outline is nearer the eye than its middle, so it reads up to a tenth large. */
const LIVER_BY_BAR = { least: 0.95, most: 1.12 };
/** A phone upright, the same phone on its side, and the tablet. */
const SHAPES = [PHONES[0], SIDEWAYS[0], TABLET];
/** Every window the fork's second way in is held to: two wide windows, the tablet, each phone upright and each on its side. */
const WINDOWS = [{ name: 'a desktop window', width: 1280, height: 720 }, { name: 'a short laptop window', width: 1366, height: 650 }, TABLET, ...PHONES, ...SIDEWAYS];
/** The heme's edges after half a turn over the top may be this far from where half a turn sideways says, in pixels: the light falls on it from another side. */
const HALF_TURN_PX = 12;
/** How long a check that reads the body's picture more than once may take, where a runner draws it slowly. */
const LONG = 300_000;
/** The liver as the fork lights it: its rim wears the teal of the place the body clears a drug. */
const TEAL = { hue: [160, 185] as [number, number], saturation: 0.45, value: 0.45 };
/** The enzyme's ribbon in the crystal's picture: see-through gold over a dark page. */
const GOLD = { hue: [30, 55] as [number, number], saturation: 0.4, value: 0.12 };

/** The step the way down leaves from. */
const FORK = JOURNEY.route.find((step) => step.fork)!;
/** What the way down is fetched as, and the molecule viewer it asks for in its turn. */
const WAY_FILE = /\/assets\/WayDownView-[\w-]+\.js$/;
const VIEWER_FILE = /\/assets\/PocketScene-[\w-]+\.js$/;
const STRUCTURE_FILE = /\/structures\/.*\.(cif|mvsj)$/;

const stage = (page: Page) => page.locator('.way');
/** The journey's own canvas, which holds the body model on the way down too. Its box says where the camera is (data-view). */
const model = (page: Page) => page.locator('.stage > .stage-canvas');
const picture = (page: Page) => page.locator('.way-picture');
const next = (page: Page) => page.locator('.journey-controls > button').last();
const back = (page: Page) => page.locator('.journey-controls > button').first();
/** What a screen reader is told. */
const spoken = (page: Page) => page.locator('p.sr-only[aria-live]');

/** Open the way down and wait for the body model. Returns the errors the page logs from then on. */
async function openWay(page: Page, search = ''): Promise<string[]> {
  const errors = collectErrors(page);
  await page.goto(`/?descent${search}`);
  await expect(stage(page)).toHaveAttribute('data-body', 'ready', SLOW);
  return errors;
}

/** What the page says its scale is, and what the bar says: metres to the CSS pixel, both ways. */
async function scale(page: Page): Promise<{ bySpan: number; byBar: number; label: string }> {
  return page.evaluate(() => {
    const frame = document.querySelector('.way-picture')!.getBoundingClientRect();
    const span = Number(document.querySelector<HTMLElement>('.way')!.dataset.span);
    const label = document.querySelector('.way-bar-length')!.textContent!;
    const [, figure, unit] = /^([\d.]+) (m|cm|mm|µm|nm)/.exec(label)!;
    const metres = Number(figure) * { m: 1, cm: 1e-2, mm: 1e-3, µm: 1e-6, nm: 1e-9 }[unit]!;
    const drawn = document.querySelector('.way-bar-line')!.getBoundingClientRect().width;
    return { bySpan: span / Math.min(frame.width, frame.height), byBar: metres / drawn, label };
  });
}

/** How wide the view is by the page's own account, in ångströms. */
const spanInAngstrom = async (page: Page) => Number(await stage(page).getAttribute('data-span')) / 1e-10;

/**
 * Wait until Mol*'s canvas is the size of the picture's box. Mol* sizes its
 * own canvas, a few tenths of a second after the box changes, and until then
 * its picture is the old one.
 */
const crystalFillsItsBox = (page: Page) =>
  expect
    .poll(
      () =>
        page.evaluate(() => {
          const [frame, canvas] = [document.querySelector('.way-picture')!.getBoundingClientRect(), document.querySelector('.way-pocket canvas')!.getBoundingClientRect()];
          return Math.max(Math.abs(frame.width - canvas.width), Math.abs(frame.height - canvas.height));
        }),
      { ...SLOW, message: 'Mol*’s canvas is the size of the picture’s box' },
    )
    .toBeLessThan(1);

/** Drag across the middle of the picture and turn the wheel over it, as a reader who wants to move it would. */
async function dragAndWheel(page: Page): Promise<void> {
  const frame = await box(picture(page));
  const [x, y] = [frame.x + frame.width / 2, frame.y + frame.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 120, y + 40, { steps: 6 });
  await page.mouse.up();
  await page.mouse.wheel(0, -400);
  await twoFrames(page);
}

type Painted = Awaited<ReturnType<typeof painted>>;
/** Whether two readings of a picture found the same thing in the same place: to two pixels, and a hundredth of its area. */
const samePlace = (one: Painted, other: Painted) =>
  Math.abs(one.count - other.count) <= 0.01 * one.count && (['left', 'right', 'top', 'bottom'] as const).every((side) => Math.abs(one[side] - other[side]) <= 2);

/**
 * Read Mol*'s picture once it has stopped changing. Mol* sharpens a still
 * picture over its next four frames: it draws the scene again, each time a
 * part of a pixel aside, and adds the frames up. Until it has, the faintest
 * pixels of the see-through ribbon come and go, as many as one in twelve of
 * them, and a runner that draws slowly shows each of those frames for long
 * enough to be read. Mol* adds one of the four at each frame the page draws,
 * and no two of them count alike. So the picture is still when three
 * readings running are the same, each taken two of the page's frames or
 * more after the last: that is a count of frames and not a time, and holds
 * however slowly they come. A reading with fewer than `atLeast` pixels of
 * the colour is no picture yet.
 */
async function still(page: Page, tint: Tint, atLeast: number): Promise<Painted> {
  let seen: Painted | undefined;
  let alike = 0;
  await expect
    .poll(
      async () => {
        await twoFrames(page);
        const now = await painted(page, picture(page), tint);
        alike = now.count < atLeast ? 0 : seen && JSON.stringify(seen) === JSON.stringify(now) ? alike + 1 : 1;
        seen = now;
        return alike;
      },
      { ...SLOW, message: 'Mol*’s picture shows and has stopped changing' },
    )
    .toBeGreaterThanOrEqual(3);
  return seen!;
}

/**
 * Take the membrane's drawing away and lay the crystal's picture on whole, so
 * that the chain can be read by itself: the drawing's disc is gold as well.
 * Returns where the disc lies on the page.
 */
const crystalAlone = (page: Page) =>
  page.evaluate(() => {
    const shape = document.querySelector<SVGGraphicsElement>('[data-measure="enzyme"]')!.getBoundingClientRect();
    document.querySelector<HTMLElement>('[data-layer="membrane"]')!.style.setProperty('visibility', 'hidden', 'important');
    document.querySelector<HTMLElement>('.way-pocket')!.style.setProperty('opacity', '1', 'important');
    return { left: shape.left, right: shape.right, top: shape.top, bottom: shape.bottom };
  });

/**
 * The chain in Mol*'s picture against the drawing's disc, in disc widths:
 * how far it passes each edge, how wide and tall it is, and how much of the
 * disc the see-through ribbon colours (about a sixth when the whole chain is
 * drawn, and less of it when only a slice is).
 */
function againstDisc(frame: { x: number; y: number }, disc: Awaited<ReturnType<typeof crystalAlone>>, chain: Painted) {
  const wide = disc.right - disc.left;
  return {
    left: (disc.left - frame.x - chain.left) / wide,
    right: (chain.right - (disc.right - frame.x)) / wide,
    top: (disc.top - frame.y - chain.top) / wide,
    bottom: (chain.bottom - (disc.bottom - frame.y)) / wide,
    width: (chain.right - chain.left) / wide,
    height: (chain.bottom - chain.top) / wide,
    fills: chain.count / (Math.PI * (wide / 2) ** 2),
  };
}

/**
 * The liver's lit rim in the picture, measured by the bar: its larger side in
 * metres, and as a share of the picture's shorter side. Up close the liver
 * fills the picture with glass, which software draws slowly, so each reading
 * takes seconds: the checks take as few as they can.
 */
async function liverByTheBar(page: Page): Promise<{ metres: number; share: number; offCentre: number; lit: Painted }> {
  const frame = await box(picture(page));
  const shorter = Math.min(frame.width, frame.height);
  const lit = await painted(page, picture(page), TEAL);
  const across = Math.max(lit.right - lit.left, lit.bottom - lit.top);
  // How far the middle of the liver is from the middle of the picture, as a share of the picture's shorter side.
  const offCentre = Math.hypot((lit.left + lit.right) / 2 - frame.width / 2, (lit.top + lit.bottom) / 2 - frame.height / 2) / shorter;
  return { metres: across * (await scale(page)).byBar, share: across / shorter, offCentre, lit };
}

/** How big a marked part of a drawing is on screen, in CSS pixels, by the drawing's own geometry. */
const measured = (page: Page, mark: string) =>
  page.evaluate((name) => {
    const shape = document.querySelector<SVGGraphicsElement>(`[data-measure="${name}"]`)!;
    const [size, onScreen] = [shape.getBBox(), shape.getScreenCTM()!];
    return { width: size.width * onScreen.a, height: size.height * onScreen.d, middle: { x: (size.x + size.width / 2) * onScreen.a + onScreen.e, y: (size.y + size.height / 2) * onScreen.d + onScreen.f } };
  }, mark);

test('draws every stop at the size its scale bar says', async ({ page }) => {
  test.setTimeout(LONG);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await openWay(page);
  const frame = await box(picture(page));
  const shorter = Math.min(frame.width, frame.height);
  await expect(page.locator('.way .journey-pace'), 'the page has heard the wish for reduced motion, and cuts').toContainText('reduced motion');

  // The liver. The model says how big its liver is, and the bar has to agree with the picture of it.
  await expect(stage(page)).toHaveAttribute('data-stop', 'liver');
  const liver = Number(await stage(page).getAttribute('data-liver'));
  expect(liver, 'the model’s liver is the size of a liver').toBeGreaterThan(0.15);
  expect(liver).toBeLessThan(0.3);
  let seen!: Awaited<ReturnType<typeof liverByTheBar>>;
  await expect.poll(async () => (seen = await liverByTheBar(page)).lit.count, { ...SLOW, message: 'the lit liver is in the picture' }).toBeGreaterThan(2_000);
  const atLiver = await scale(page);
  expect(atLiver.byBar / atLiver.bySpan, 'the bar is drawn to the page’s scale').toBeCloseTo(1, 2);
  expect(seen.metres / liver, 'the liver measures what the model says, by the bar').toBeGreaterThan(LIVER_BY_BAR.least);
  expect(seen.metres / liver).toBeLessThan(LIVER_BY_BAR.most);
  expect(seen.share, 'the liver fills most of the picture’s shorter side').toBeGreaterThan(0.55);
  expect(seen.offCentre, 'the liver is in the middle of the picture').toBeLessThan(OFF_CENTRE);
  // On the way down the body's camera is not the reader's: a drag and a wheel over the picture change nothing.
  await dragAndWheel(page);
  const after = await painted(page, picture(page), TEAL);
  expect(samePlace(seen.lit, after), `the body’s picture after a drag and a wheel: ${JSON.stringify({ before: seen.lit, after })}`).toBe(true);
  await expect(page.locator('.stage-credit')).toContainText('BodyParts3D');
  await expect(page.locator('.journey-count')).toContainText('Body model');
  // The model is drawn in the journey's canvas, which in a wide window runs on under the words. That none of it shows
  // there is checked where some of it would: in a tall window, in the check of a window that changes shape.
  const canvas = await box(model(page));
  expect(canvas.width, 'the journey’s canvas is wider than the way down’s picture').toBeGreaterThan(frame.width + 200);
  // No pointer reaches that canvas on the way down. The way down's own layer lies over all of it: the picture, the
  // words, and the gaps round the words, where the canvas would otherwise show its own cursor and take a drag.
  const reached = await model(page).evaluate((host: HTMLElement) => {
    const at = host.getBoundingClientRect();
    const points: string[] = [];
    for (let x = at.left + 4; x < at.right; x += 8) {
      for (let y = at.top + 4; y < at.bottom; y += 8) if (host.contains(document.elementFromPoint(x, y))) points.push(`${x},${y}`);
    }
    return points;
  });
  expect(reached.slice(0, 5), `points of the stage where a pointer reaches the body’s canvas (${reached.length} of them)`).toEqual([]);

  // The cell: 25 µm across by its own outline, and by the bar. Under reduced motion the picture is there inside the
  // click itself: nothing travels, however short a time. (Without that wish this leg takes three seconds.)
  const travels = await next(page).evaluate((button: HTMLElement) => {
    button.click();
    return document.querySelector('.way')!.hasAttribute('data-travelling');
  });
  expect(travels, 'under reduced motion the picture cuts to the next stop').toBe(false);
  await expect(stage(page)).toHaveAttribute('data-stop', 'cell');
  const atCell = await scale(page);
  expect(atCell.byBar / atCell.bySpan).toBeCloseTo(1, 2);
  const cell = await measured(page, 'cell');
  expect((cell.width * atCell.byBar) / 1e-6, 'the cell is as wide as the data file draws it, by the bar').toBeCloseTo(CELL.drawn_width_um, 1);
  expect(cell.width / shorter, 'the cell fills most of the picture’s shorter side').toBeCloseTo(0.6, 2);
  await expect(page.locator('.way-to-scale')).toHaveText(CELL.to_scale);
  await expect(page.locator('.way-to-scale'), 'what is to scale is read without scrolling').toBeInViewport({ ratio: 1 });
  await expect(page.locator('.way-names').first()).toContainText(CELL.labels.nucleus);
  await expect(page.locator('.stage-credit')).toHaveCount(0);

  // The membrane: 3.75 nm between its head groups, and the enzyme 69.5 Å wide.
  await next(page).click();
  await expect(stage(page)).toHaveAttribute('data-stop', 'membrane');
  const atMembrane = await scale(page);
  expect(atMembrane.byBar / atMembrane.bySpan).toBeCloseTo(1, 2);
  const [bilayer, enzyme] = [await measured(page, 'bilayer'), await measured(page, 'enzyme')];
  expect((bilayer.height * atMembrane.byBar) / 1e-9, 'the membrane is as thick as its source says, by the bar').toBeCloseTo(MEMBRANE.bilayer_nm, 2);
  expect((enzyme.width * atMembrane.byBar) / 1e-10, 'the enzyme is as wide as the crystal measures, by the bar').toBeCloseTo(MEMBRANE.enzyme_widest_angstrom, 1);
  expect(enzyme.middle.y + enzyme.height / 2, 'the enzyme stands on the membrane, a little sunk').toBeGreaterThan(bilayer.middle.y - bilayer.height / 2);
  expect(enzyme.middle.y - enzyme.height / 2, 'and rises above it').toBeLessThan(bilayer.middle.y - bilayer.height);
  await expect(page.locator('.way-to-scale')).toHaveText(MEMBRANE.to_scale);
  await expect(page.locator('.way-to-scale')).toBeInViewport({ ratio: 1 });

  // The pocket: the view the close-up opens on, with its label before its caption.
  await next(page).click();
  await expect(stage(page)).toHaveAttribute('data-stop', 'pocket');
  await expect(page.locator('.pocket-label')).toHaveText(CLOSEUP.honesty_label);
  await expect(page.locator('.pocket-label')).toBeInViewport({ ratio: 1 });
  expect((await box(page.locator('.pocket-label'))).y, 'the label is above the caption').toBeLessThan((await box(page.locator('.journey-caption'))).y);
  await expect(stage(page)).toHaveAttribute('data-pocket', 'ready', SLOW);
  await expect.poll(async () => (await painted(page, picture(page), GOLD)).count, { ...SLOW, message: 'the enzyme, in gold' }).toBeGreaterThan(20_000);
  const atPocket = await scale(page);
  expect(atPocket.byBar / atPocket.bySpan).toBeCloseTo(1, 2);
  expect((atPocket.bySpan * shorter) / 1e-10, 'the view is as wide as the scene’s own').toBeCloseTo(CLOSEUP.scene.span_angstrom, 1);
  await expect(page.locator('.stage-credit')).toContainText(`PDB ${CLOSEUP.pdb_id}`);
  await expect(next(page)).toBeDisabled();

  // Each step down is narrower, and together they cover eight powers of ten.
  expect(atCell.bySpan).toBeLessThan(atLiver.bySpan);
  expect(atMembrane.bySpan).toBeLessThan(atCell.bySpan);
  expect(atPocket.bySpan).toBeLessThan(atMembrane.bySpan);
  expect(Math.log10(atLiver.bySpan / atPocket.bySpan)).toBeGreaterThan(7.5);
  expect([atLiver.label, atCell.label, atMembrane.label, atPocket.label].map((label) => label.split(' ')[1].replace(/\W+$/, ''))).toEqual(['cm', 'µm', 'nm', 'nm']);
  expect(await pageFits(page)).toBe(true);

  // At rest on the crystal the view is the reader's. A turn of the wheel widens or narrows it, and the bar follows Mol*.
  const frameNow = await box(picture(page));
  await page.mouse.move(frameNow.x + frameNow.width / 2, frameNow.y + frameNow.height / 2);
  await page.mouse.wheel(0, 300);
  await expect.poll(async () => Math.abs((await spanInAngstrom(page)) / CLOSEUP.scene.span_angstrom - 1), { ...SLOW, message: 'the wheel changes how much of the crystal is in view' }).toBeGreaterThan(0.05);
  const zoomed = await scale(page);
  expect(zoomed.byBar / zoomed.bySpan, 'the bar is drawn to what Mol* shows').toBeCloseTo(1, 2);
  // Leaving gives the zoom up: the crystal is at the scene's own view when the reader comes back.
  await back(page).click();
  await expect(stage(page)).toHaveAttribute('data-stop', 'membrane');
  await next(page).click();
  await expect(stage(page)).toHaveAttribute('data-stop', 'pocket');
  await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: 'back at the scene’s own view' }).toBeCloseTo(CLOSEUP.scene.span_angstrom, 1);
  await twoFrames(page);
  expect(await spanInAngstrom(page), 'and Mol* agrees once it has drawn').toBeCloseTo(CLOSEUP.scene.span_angstrom, 1);
  expect(errors).toEqual([]);
});

test('crossfades down and back with two pictures at one scale, and never the crystal without its label', async ({ page }) => {
  // Note down every frame the page shows: when, how wide, how strongly each picture is laid on, and whether the label is up.
  await page.addInitScript(() => {
    const frames: object[] = [];
    Object.assign(window, { __frames: frames });
    const note = () => {
      const way = document.querySelector<HTMLElement>('.way');
      if (!way) return;
      // The four pictures in the order of the stops: the body model is in the journey's own canvas, under the way down's three.
      const layers = [document.querySelector<HTMLElement>('.stage > .stage-canvas')!, ...Array.from(way.querySelectorAll<HTMLElement>('.way-layer'))];
      frames.push({
        at: performance.now(),
        span: Number(way.dataset.span),
        stop: way.dataset.stop,
        travelling: way.hasAttribute('data-travelling'),
        shows: layers.map((layer) => (layer.style.visibility === 'visible' ? Number(layer.style.opacity) : 0)),
        label: way.querySelector('.pocket-label') !== null,
      });
    };
    new MutationObserver(note).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-span', 'data-stop', 'data-travelling'] });
  });
  const errors = await openWay(page);
  await expect(stage(page)).toHaveAttribute('data-pocket', 'ready', SLOW);

  interface Frame {
    at: number;
    span: number;
    stop: string;
    travelling: boolean;
    shows: number[];
    label: boolean;
  }
  const taken = () => page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames.splice(0));
  const rests: number[] = [Number(await stage(page).getAttribute('data-span'))];
  await taken();

  for (const [leg, stop] of ['cell', 'membrane', 'pocket'].entries()) {
    await next(page).click();
    await expect(stage(page)).toHaveAttribute('data-stop', stop, SLOW);
    await expect(stage(page)).not.toHaveAttribute('data-travelling', '', SLOW);
    const frames = (await taken()).filter((frame) => frame.travelling || frame.span < rests[leg]);
    rests.push(frames.at(-1)!.span);
    // Travelled, not jumped: by the page's own clock the leg takes at least most of the shortest time any leg is
    // given. How many frames lie between is the machine's doing (a runner has drawn one in a leg), so it is not
    // asked: the unit tests hold where each frame of a leg is, with the clock in their hands.
    expect(frames.at(-1)!.at - frames[0].at, `leg ${leg + 1} is not a flash`).toBeGreaterThan(1_400);
    frames.forEach((frame, index) => {
      if (index > 0) expect(frame.span, `leg ${leg + 1}: the view only narrows`).toBeLessThanOrEqual(frames[index - 1].span);
      const shown = frame.shows.flatMap((strength, layer) => (strength > 0 ? [layer] : []));
      expect(shown.length, 'one picture, or two during a hand-over').toBeGreaterThanOrEqual(1);
      expect(shown.length).toBeLessThanOrEqual(2);
      if (shown.length === 2) {
        expect(shown[1] - shown[0], 'the two are neighbours on the way').toBe(1);
        // The crystal has a background of its own: what is under it stays whole while it comes in.
        if (shown[1] === 3) expect(frame.shows[2]).toBe(1);
        // A browser writes how strongly a layer shows to six decimal places, so two shares of one can read 0.9999995.
        else expect(frame.shows[shown[0]] + frame.shows[shown[1]]).toBeCloseTo(1, 4);
      }
      if (frame.shows[3] > 0) expect(frame.label && frame.stop === 'pocket', 'the crystal shows only with its label').toBe(true);
    });
  }
  expect(rests[1]).toBeLessThan(rests[0]);
  expect(rests[3] / 1e-10, 'it arrives at the scene’s own view').toBeCloseTo(CLOSEUP.scene.span_angstrom, 1);

  // Back up one leg: the label stays for as long as any of the crystal does.
  await back(page).click();
  await expect(stage(page)).toHaveAttribute('data-stop', 'membrane', SLOW);
  await expect(stage(page)).not.toHaveAttribute('data-travelling', '', SLOW);
  const up = await taken();
  expect(up.at(-1)!.at - up.find((frame) => frame.travelling)!.at, 'the way back is not a flash either').toBeGreaterThan(1_400);
  up.forEach((frame, index) => {
    if (index > 0) expect(frame.span, 'the view only widens on the way back').toBeGreaterThanOrEqual(up[index - 1].span);
    expect(frame.label, 'the label is up exactly while the crystal shows').toBe(frame.shows[3] > 0);
    expect(frame.stop).toBe(frame.shows[3] > 0 ? 'pocket' : 'membrane');
  });
  expect(up.some((frame) => frame.label) && up.some((frame) => !frame.label), 'both were seen on the way back').toBe(true);
  expect(errors).toEqual([]);
});

test('hands over where both pictures show the same thing in the same place', async ({ page }) => {
  // Half-way through the hand-over from the cell to the membrane, held still.
  const errors = await openWay(page, '&at=1.44');
  const frame = await box(picture(page));
  const lines = await page.evaluate(() => {
    const onScreen = (shape: SVGGraphicsElement, x: number, y: number) => {
      const matrix = shape.getScreenCTM()!;
      return { x: x * matrix.a + matrix.e, y: y * matrix.d + matrix.f };
    };
    const strand = document.querySelector<SVGPathElement>('[data-measure="strand"]')!;
    // Three points along the strand's level stretch, which is all of it that is in view by now.
    const along = [0.55, 0.65, 0.75].map((share) => {
      const point = strand.getPointAtLength(strand.getTotalLength() * share);
      return onScreen(strand, point.x, point.y);
    });
    const membrane = document.querySelector<SVGLineElement>('.way-membrane line')!;
    const layers = [document.querySelector<HTMLElement>('.stage > .stage-canvas')!, ...Array.from(document.querySelectorAll<HTMLElement>('.way-layer'))].map((layer) =>
      layer.style.visibility === 'visible' ? Number(layer.style.opacity) : 0,
    );
    return { along, membrane: onScreen(membrane, 0, 0).y, layers };
  });
  expect(lines.layers[0] + lines.layers[3], 'only the two drawings show').toBe(0);
  expect(lines.layers[1]).toBeGreaterThan(0.2);
  expect(lines.layers[2]).toBeGreaterThan(0.2);
  expect(lines.layers[1] + lines.layers[2]).toBeCloseTo(1, 4);
  const middle = frame.y + frame.height / 2;
  for (const point of lines.along) expect(Math.abs(point.y - middle), 'the cell’s strand runs level through the middle of the picture').toBeLessThan(1);
  expect(Math.abs(lines.membrane - middle), 'and so does the membrane').toBeLessThan(1);

  // Half-way through the hand-over from the membrane to the crystal.
  await page.goto('/?descent&at=2.57');
  await expect(stage(page)).toHaveAttribute('data-pocket', 'ready', SLOW);
  await expect(page.locator('.pocket-label')).toHaveText(CLOSEUP.honesty_label);
  const held = Number(await page.locator('[data-layer="membrane"] svg').getAttribute('data-held'));
  expect(held, 'the drawing has let go of the membrane before the crystal comes in').toBe(0);
  /** The disc in the drawing and the chain in Mol*'s finished picture, as they lie in the picture's box. */
  const discAndChain = async () => {
    const frame = await box(picture(page));
    const disc = await crystalAlone(page);
    return { frame, disc, chain: await still(page, GOLD, 5_000) };
  };
  /** The chain lies in the disc of its own widest measure, and is all there. */
  const chainFitsDisc = ({ frame, disc, chain }: Awaited<ReturnType<typeof discAndChain>>, where: string) => {
    expect(Math.abs((disc.left + disc.right) / 2 - (frame.x + frame.width / 2)), `${where}: the disc is in the middle of the picture`).toBeLessThan(2);
    expect(Math.abs((disc.top + disc.bottom) / 2 - (frame.y + frame.height / 2)), `${where}: the disc is in the middle of the picture`).toBeLessThan(2);
    const lies = againstDisc(frame, disc, chain);
    const told = `${where}: the chain against its disc, in disc widths: ${JSON.stringify(lies)}`;
    // Mol* draws what is nearer the eye larger, so the near side of the chain may pass the disc's edge by a few parts in a hundred.
    for (const side of [lies.left, lies.right, lies.top, lies.bottom]) expect(side, told).toBeLessThan(0.06);
    expect(lies.width, told).toBeGreaterThan(0.9);
    expect(lies.height, told).toBeGreaterThan(0.8);
    expect(lies.fills, told).toBeGreaterThan(0.135);
  };
  const first = await discAndChain();
  chainFitsDisc(first, 'in a wide window');
  // Until the picture has come to rest on it, the crystal is not the reader's to turn.
  await dragAndWheel(page);
  const after = await still(page, GOLD, 5_000);
  expect(samePlace(first.chain, after), `the crystal after a drag and a wheel on the way: ${JSON.stringify({ before: first.chain, after })}`).toBe(true);
  // A window that changes shape part-way keeps the two matched: here to one where the picture is taller than it is wide.
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect.poll(async () => (await box(picture(page))).width, { message: 'the page has been laid out again' }).not.toBe(first.frame.width);
  await crystalFillsItsBox(page);
  await twoFrames(page);
  chainFitsDisc(await discAndChain(), 'in a tall picture');
  expect(errors).toEqual([]);
});

test('shows nothing of the crystal until it is whole, and at the course’s width if it arrives part-way', async ({ page }) => {
  // Against a hang only: every frame of the page is asked to come twelve times later here.
  test.setTimeout(LONG);
  // The page draws on every twelfth frame only, while the browser goes on drawing every frame: a first picture
  // at the wrong width would stay a fifth of a second, which is long enough to be read.
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window);
    const dropped = new Set<number>();
    let asked = 0;
    window.requestAnimationFrame = (callback) => {
      const id = (asked += 1);
      let left = 12;
      const step = (time: number) => {
        if (dropped.delete(id)) return;
        if ((left -= 1) > 0) frame(step);
        else callback(time);
      };
      frame(step);
      return id;
    };
    window.cancelAnimationFrame = (id) => void dropped.add(id);
  });
  const release = await holdBack(page, /\.cif$/);
  // Half-way through the hand-over from the membrane to the crystal, where the crystal's layer already shows.
  const errors = await openWay(page, '&at=2.57');
  const canvas = page.locator('.way-pocket canvas');
  await expect(canvas).toHaveCount(1, SLOW);
  await crystalFillsItsBox(page);
  await twoFrames(page);
  await expect(stage(page)).toHaveAttribute('data-pocket', 'loading');
  // Mol*'s canvas is white until its scene is in. None of that is shown: the drawing under it is as it was.
  await expect(canvas).toBeHidden();
  const frame = await box(picture(page));
  const disc = await crystalAlone(page);
  const shown = page.evaluate(
    () =>
      new Promise<void>((done) => {
        const canvas = document.querySelector<HTMLElement>('.way-pocket canvas')!;
        const watch = new MutationObserver(() => {
          if (getComputedStyle(canvas).visibility !== 'visible') return;
          watch.disconnect();
          done();
        });
        watch.observe(canvas, { attributes: true, attributeFilter: ['style'] });
      }),
  );
  release();
  await shown;
  // The first picture of the crystal that is shown, read at once: the whole chain in its disc, not the pocket the scene opens on.
  const lies = againstDisc(frame, disc, await painted(page, picture(page), GOLD));
  const told = `the first picture of the crystal against its disc, in disc widths: ${JSON.stringify(lies)}`;
  for (const side of [lies.left, lies.right, lies.top, lies.bottom]) expect(side, told).toBeLessThan(0.06);
  expect(lies.width, told).toBeGreaterThan(0.9);
  expect(lies.height, told).toBeGreaterThan(0.8);
  await expect(stage(page)).toHaveAttribute('data-pocket', 'ready', SLOW);
  expect(errors).toEqual([]);
});

for (const phone of [...PHONES, ...SIDEWAYS]) {
  const upright = phone.height > phone.width;
  test(`on ${phone.name} ${upright ? 'upright' : 'on its side'}, keeps the pictures clear of the words and the bar over the picture`, async ({ page }) => {
    await page.setViewportSize(phone);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await openWay(page);
    const sheet = page.locator('.journey');
    for (const stop of ['liver', 'cell', 'membrane', 'pocket']) {
      await expect(stage(page)).toHaveAttribute('data-stop', stop);
      const [frame, words] = [await box(picture(page)), await box(sheet)];
      if (upright) {
        expect(frame.y + frame.height, `${stop}: the picture ends above the sheet`).toBeLessThanOrEqual(words.y + 1);
        expect([frame.x, frame.width], `${stop}: the picture is as wide as the screen`).toEqual([0, phone.width]);
      } else {
        expect(frame.x + frame.width, `${stop}: the picture ends before the words`).toBeLessThanOrEqual(words.x + 1);
        expect(frame.width, `${stop}: the picture has at least half the width`).toBeGreaterThanOrEqual(phone.width * 0.5);
      }
      expect(await pageFits(page), `${stop}: nothing scrolls but the sheet’s own words`).toBe(true);
      // Back and Next are in reach at every stop: in one row, inside the panel, with nothing cut off.
      await expect(next(page)).toBeInViewport({ ratio: 1 });
      const row = await page.evaluate(() => {
        const panel = document.querySelector('.journey')!.getBoundingClientRect();
        return Array.from(document.querySelectorAll('.journey-controls button'), (button) => {
          const at = button.getBoundingClientRect();
          return { name: button.textContent, left: at.left - panel.left, right: panel.right - at.right, top: Math.round(at.top), below: panel.bottom - at.bottom };
        });
      });
      expect(row.map((button) => button.name), `${stop}: the row's buttons`).toEqual(['Back', 'Next']);
      for (const button of row) {
        expect(Math.min(button.left, button.right, button.below), `${stop}: "${button.name}" lies inside the panel: ${JSON.stringify(row)}`).toBeGreaterThanOrEqual(0);
        expect(button.top, `${stop}: "${button.name}" is in the one row: ${JSON.stringify(row)}`).toBe(row[0].top);
      }
      // What kind of picture this is stays in view.
      await expect(page.locator('.journey-count')).toBeInViewport({ ratio: 1 });
      if (stop === 'liver') {
        expect(await wayBack(page), 'the way back is in the title’s row, whole, beside the title, with more than its pill for a finger').toEqual({
          whole: true,
          tall: true,
          reach: true,
          clear: true,
          above: true,
        });
        // A step with a longer name gets no more room than the title leaves. Upright there is not room for all of this one.
        const longer = await wayBackNamed(page, LONGER_NAME);
        expect(longer, `the way back with a longer name: ${JSON.stringify(longer)}`).toEqual({ onScreen: true, clear: true, cut: upright });
      }
      if (stop === 'pocket') {
        // The label is read without scrolling or opening anything, picture or no picture yet.
        await expect(page.locator('.pocket-label')).toHaveText(CLOSEUP.honesty_label);
        await expect(page.locator('.pocket-label')).toBeInViewport({ ratio: 1 });
        // Then the crystal, at the scene's own view however tall the picture is.
        await expect(stage(page)).toHaveAttribute('data-pocket', 'ready', SLOW);
        await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: 'the crystal is at the scene’s own view' }).toBeCloseTo(CLOSEUP.scene.span_angstrom, 1);
      }
      // The bar lies over the picture, clear of the words and of the credit, and is as long as the page's scale makes it.
      const bar = await box(page.locator('.way-bar'));
      expect(bar.x, `${stop}: the bar is on the picture`).toBeGreaterThanOrEqual(frame.x);
      expect(bar.x + bar.width).toBeLessThanOrEqual(frame.x + frame.width);
      expect(bar.y).toBeGreaterThanOrEqual(frame.y);
      expect(bar.y + bar.height, `${stop}: the bar ends above the foot of the picture`).toBeLessThanOrEqual(frame.y + frame.height);
      const at = await scale(page);
      expect(at.byBar / at.bySpan).toBeCloseTo(1, 2);
      if ((await page.locator('.stage-credit').count()) > 0) {
        const credit = await creditWords(page);
        const apart = bar.x >= credit.right || bar.x + bar.width <= credit.left || bar.y >= credit.bottom || bar.y + bar.height <= credit.top;
        expect(apart, `${stop}: the bar is clear of the credit: ${JSON.stringify({ bar, credit })}`).toBe(true);
      }
      if (stop === 'cell') {
        const cell = await measured(page, 'cell');
        expect((cell.width * at.byBar) / 1e-6).toBeCloseTo(CELL.drawn_width_um, 1);
        // Its names are written on any phone, and the longer one stays inside the cell.
        const names = await page.evaluate(() => {
          const cellBox = document.querySelector('[data-measure="cell"]')!.getBoundingClientRect();
          const group = document.querySelector<SVGGElement>('.way-names')!;
          return { shows: Number(group.getAttribute('opacity')), boxes: Array.from(group.querySelectorAll('text'), (text) => text.getBoundingClientRect()).map((b) => ({ left: b.left - cellBox.left, right: cellBox.right - b.right })) };
        });
        expect(names.shows, 'the cell’s names are written').toBe(1);
        for (const name of names.boxes) {
          expect(name.left, 'a name starts inside the cell').toBeGreaterThan(0);
          expect(name.right, 'and ends inside it').toBeGreaterThan(0);
        }
      }
      if (stop !== 'pocket') await next(page).click();
    }
    expect(errors).toEqual([]);
  });
}

/**
 * Where the button that goes back to the journey lies on a phone: all of it
 * on the screen with its name not cut short, tall enough for a finger, with
 * more to aim at than the pill that is drawn (a touch 6px under the pill is
 * still a touch on the button), clear of the title's own words, and above
 * the picture.
 */
const wayBack = (page: Page) =>
  page.evaluate((least) => {
    const button = document.querySelector<HTMLElement>('.way-leave')!;
    const [at, name] = [button.getBoundingClientRect(), button.querySelector('span')!];
    const title = document.createRange();
    title.selectNodeContents(document.querySelector('h1')!);
    return {
      whole: at.left >= 0 && at.right <= document.documentElement.clientWidth && at.top >= 0 && name.scrollWidth <= name.clientWidth,
      tall: at.height >= least,
      reach: button.contains(document.elementFromPoint((at.left + at.right) / 2, at.bottom + 6)),
      clear: at.left > title.getBoundingClientRect().right,
      above: at.bottom <= document.querySelector('.way-picture')!.getBoundingClientRect().top + 1,
    };
  }, MIN_TARGET_PX);

/** A longer name than any step of the journey has today, for the button that goes back to it. */
const LONGER_NAME = 'First pass through the liver';

/**
 * The same button given another name, as a step with a longer title would
 * give it: whether it is still all on the screen and clear of the title's
 * words, and whether the name was cut short to keep it so. (Its label for a
 * screen reader is not the drawn name, and has all of it.) The button's own
 * name is put back.
 */
const wayBackNamed = (page: Page, longer: string) =>
  page.evaluate((text) => {
    const button = document.querySelector<HTMLElement>('.way-leave')!;
    const name = button.querySelector('span')!;
    const own = name.textContent;
    name.textContent = text;
    const at = button.getBoundingClientRect();
    const title = document.createRange();
    title.selectNodeContents(document.querySelector('h1')!);
    const seen = { onScreen: at.left >= 0 && at.right <= document.documentElement.clientWidth, clear: at.left > title.getBoundingClientRect().right, cut: name.scrollWidth > name.clientWidth };
    name.textContent = own;
    return seen;
  }, longer);

test('keeps every picture to its bar when a phone is turned or a window changes shape', async ({ page }) => {
  test.setTimeout(LONG);
  let shape = 0;
  await page.setViewportSize(SHAPES[shape]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const frames = await frameHold(page);
  const errors = await openWay(page);
  const liver = Number(await stage(page).getAttribute('data-liver'));
  let offCentre = 0;
  /** The size of what is on show, by the bar, over the size it should be: 1 when the picture is true to its bar. */
  const trueToBar: Record<string, () => Promise<number>> = {
    liver: async () => {
      const seen = await liverByTheBar(page);
      offCentre = seen.offCentre;
      return seen.metres / liver;
    },
    cell: async () => ((await measured(page, 'cell')).width * (await scale(page)).byBar) / (CELL.drawn_width_um * 1e-6),
    membrane: async () => ((await measured(page, 'bilayer')).height * (await scale(page)).byBar) / (MEMBRANE.bilayer_nm * 1e-9),
    pocket: async () => (await spanInAngstrom(page)) / CLOSEUP.scene.span_angstrom,
  };
  for (const stop of ['liver', 'cell', 'membrane', 'pocket']) {
    await expect(stage(page)).toHaveAttribute('data-stop', stop);
    if (stop === 'pocket') await expect(stage(page)).toHaveAttribute('data-pocket', 'ready', SLOW);
    const [least, most] = stop === 'liver' ? [LIVER_BY_BAR.least, LIVER_BY_BAR.most] : [0.995, 1.005];
    // Each stop is seen in three shapes, so each is seen in the tall one, where the picture's shorter side is its width.
    for (const change of [false, true, true]) {
      if (change) {
        const before = await box(picture(page));
        shape = (shape + 1) % SHAPES.length;
        await page.setViewportSize(SHAPES[shape]);
        await expect
          .poll(async () => ((now) => now.width !== before.width || now.height !== before.height)(await box(picture(page))), { message: 'the page has been laid out again' })
          .toBe(true);
        if (stop === 'pocket') await crystalFillsItsBox(page);
        await twoFrames(page);
      }
      const told = `${stop}, on ${SHAPES[shape].name}: what is on show, by the bar, over its real size`;
      let ratio = 0;
      await expect.poll(async () => (ratio = await trueToBar[stop]()), { ...SLOW, message: told }).toBeGreaterThan(least);
      expect(ratio, told).toBeLessThan(most);
      if (stop === 'liver') expect(offCentre, `on ${SHAPES[shape].name}, the liver is in the middle of the picture`).toBeLessThan(OFF_CENTRE);
      const at = await scale(page);
      expect(at.byBar / at.bySpan, `${stop}: the bar is drawn to the page’s scale`).toBeCloseTo(1, 2);
      if (stop === 'liver' && SHAPES[shape] === TABLET) {
        // In a picture this tall the model's arm and flank lie where the words are, and the canvas runs on under them.
        // It is cut where the words begin, so none of the model shows there. Three pictures of that strip say so: with
        // the cut taken off, with the page's own cut, and with all of the canvas cut away. Off, a great deal of the
        // model shows, so this is a check of something. With the page's cut, the strip is as it is with no model at all.
        // The page's frames are held meanwhile: the model stands still and nothing new is drawn between the pictures.
        // The strip holds the words themselves, so the pictures wait until the molecule viewer is in, which is the last
        // thing on the page that can change by itself.
        await expect(stage(page)).toHaveAttribute('data-pocket', 'ready', SLOW);
        const [canvas, frame] = [await box(model(page)), await box(picture(page))];
        const underTheWords = { x: frame.x + frame.width, y: canvas.y, width: canvas.x + canvas.width - (frame.x + frame.width), height: canvas.height };
        const strip = async (name?: string, value?: string) => {
          await model(page).evaluate(
            (host: HTMLElement, [set, to]) => {
              for (const own of ['mask-image', '--edge']) host.style.removeProperty(own);
              if (set && to) host.style.setProperty(set, to, 'important');
            },
            [name, value] as const,
          );
          return page.screenshot({ clip: underTheWords });
        };
        await frames(true);
        const uncut = await strip('mask-image', 'none');
        const cut = await strip();
        const bare = await strip('--edge', '100%');
        await strip();
        await frames(false);
        expect(await differing(page, uncut, bare), 'pixels of the body model under the words, were the canvas not cut there').toBeGreaterThan(5_000);
        expect(await differing(page, cut, bare), 'pixels of the body model under the words').toBe(0);
      }
    }
    if (stop !== 'pocket') await next(page).click();
  }
  // The crystal is still in the picture after its turns.
  expect((await painted(page, picture(page), GOLD)).count, 'the enzyme, in gold').toBeGreaterThan(10_000);
  expect(errors).toEqual([]);
});

test('keeps the way down and its words when the crystal’s scene cannot be fetched', async ({ page }) => {
  await page.route('**/*.mvsj', (route) => route.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const logged = await openWay(page);
  await expect(stage(page)).toHaveAttribute('data-pocket', 'unavailable', SLOW);
  // The first three stops are untouched.
  await expect(page.locator('.way-bar')).toBeVisible();
  await next(page).click();
  await next(page).click();
  await expect(page.locator('.way-to-scale')).toHaveText(MEMBRANE.to_scale);
  await expect(page.locator('.stage-note')).toHaveCount(0);
  // At the last, the words stand without the picture, and no bar measures a picture that is not there.
  await next(page).click();
  await expect(page.locator('.stage-note')).toContainText('could not be drawn');
  await expect(page.locator('.pocket-label')).toHaveText(CLOSEUP.honesty_label);
  await expect(page.locator('.way-bar')).toHaveCount(0);
  await expect(page.locator('.stage-credit')).toHaveCount(0);
  expect(logged.some((line) => line.includes('The enzyme close-up is unavailable')), 'the failure is logged').toBe(true);
});

/** What the body's camera said it was doing, when by the page's own clock, and how many frames the page had been given by then. */
interface ViewSeen {
  view: string;
  at: number;
  frame: number;
}
/**
 * The fewest frames the camera's travel shows, on any machine. Its 0.9 s are counted in frames drawn, and a frame
 * adds a tenth of a second at most (GlassScene's stepTween), so there are nine of them at least however slowly they
 * come. Time alone cannot tell a travel from a jump where frames are slow: two frames of software drawing are
 * nearly a second apart.
 */
const TRAVEL_FRAMES = 9;
/** What the body's camera has said since this was last asked: at home, moving, held by the way down, or turned by the reader. */
const viewsSince = async (page: Page) => (await page.evaluate(() => (window as unknown as { __views: ViewSeen[] }).__views.splice(0))).map((seen) => ({ ...seen, at: Math.round(seen.at) }));

/**
 * Keep the page busy for a while at its next click, before the click reaches
 * what was clicked. Leaving the way down shuts the molecule viewer down in
 * the click itself, which keeps a page busy like this where graphics are
 * drawn in software: for four seconds in the Chrome that GitHub's runners
 * use. The frame that follows a busy spell carries a time from before it, so
 * a camera whose travel was counted from that time is at its end by the
 * frame after. This makes the same happen on any machine, so that "the
 * camera takes its time on the way back" is a check of something: counted
 * that way, the travel took a quarter of a second here, and 6 ms there.
 *
 * That was with the page given frames as fast as it asked. Given them in
 * step with the drawing (the helpers' framesInStep), two frames of software
 * drawing are most of a second apart, and a travel shown in two frames
 * "takes its time" by the clock. So the check counts the frames as well.
 */
const busyAtNextClick = (page: Page) =>
  page.evaluate(() => {
    document.addEventListener(
      'click',
      () => {
        const until = performance.now() + 1_200;
        while (performance.now() < until) {
          // Busy.
        }
      },
      { capture: true, once: true },
    );
  });

/**
 * Open the atlas as a reader does and go to the fork, where the way down
 * leaves from. Returns the errors the page logs and the path of every file
 * it asks for, from the start.
 */
async function openAtTheFork(page: Page): Promise<{ errors: string[]; fetched: (file: RegExp) => string[] }> {
  const errors = collectErrors(page);
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  const fetched = (file: RegExp) => asked.filter((path) => file.test(path));
  // Note down what the body's camera says it is doing, each time that changes. It says so on its canvas's box, on the
  // frame it happens, so nothing here has to catch a moving picture.
  await page.addInitScript(() => {
    const views: { view: string; at: number; frame: number }[] = [];
    let last: string | undefined;
    let frames = 0;
    Object.assign(window, { __views: views });
    const count = () => {
      frames += 1;
      requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
    new MutationObserver(() => {
      const view = document.querySelector<HTMLElement>('.stage > .stage-canvas')?.dataset.view;
      if (!view || view === last) return;
      last = view;
      views.push({ view, at: performance.now(), frame: frames });
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-view'] });
  });
  await page.goto('/');
  await expect(page.locator('.stage')).toHaveAttribute('data-body', 'ready', SLOW);
  await page.waitForLoadState('networkidle');
  expect(fetched(WAY_FILE), 'the way down is not fetched before the journey reaches the fork').toEqual([]);
  await page.locator(`.journey-rail [data-step="${FORK.step}"]`).click();
  await expect(page.locator('.stage')).toHaveAttribute('data-dose', 'arrived', SLOW);
  await expect(page.locator('.journey h2')).toHaveText(FORK.title);
  return { errors, fetched };
}

/**
 * Read a colour in the body's picture once the picture has stopped changing:
 * when two readings running find the same thing in the same place.
 */
async function steady(page: Page, tint: Tint, atLeast: number): Promise<Painted> {
  let seen: Painted | undefined;
  await expect
    .poll(
      async () => {
        await twoFrames(page);
        const now = await painted(page, model(page), tint);
        const alike = now.count >= atLeast && seen !== undefined && samePlace(seen, now);
        seen = now;
        return alike;
      },
      { ...SLOW, message: 'the body’s picture shows and has stopped changing' },
    )
    .toBe(true);
  return seen!;
}

test('goes down from the fork in the journey’s own stage, and comes back to the journey as it was', async ({ page }) => {
  test.setTimeout(LONG);
  const { errors, fetched } = await openAtTheFork(page);
  const way = page.locator('.fork-way');

  // The way down is a small file, fetched once the journey is where it can be asked for. What its last stop shows is the large one.
  await expect.poll(() => fetched(WAY_FILE).length, { message: 'the way down is fetched at the fork' }).toBe(1);
  await page.waitForLoadState('networkidle');
  expect([...fetched(VIEWER_FILE), ...fetched(STRUCTURE_FILE)], 'the molecule viewer and its files are not fetched at the fork').toEqual([]);
  // The button is on the branch that makes morphine, and says where it goes in the data file's own words.
  await expect(page.locator('.fork-keys li').first().locator('.fork-way')).toHaveCount(1);
  await expect(way).toHaveCount(1);
  await expect(way).toContainText(WAY.title);
  for (const stop of WAY.stops) await expect(way).toContainText('title' in stop ? stop.title : CLOSEUP.title);
  // The same way down is offered a second time over the controls, by its name, with the stops as its description.
  const again = page.locator('.journey-way');
  await expect(again).toHaveCount(1);
  await expect(again).toHaveText(WAY.title);
  await expect(again).toHaveAttribute('title', WAY.stops.map((stop) => ('title' in stop ? stop.title : CLOSEUP.title)).join(' › '));

  // The journey's picture at the fork, to come back to.
  const canvas = await box(model(page));
  const home = await steady(page, TEAL, 150);
  expect((await viewsSince(page)).at(-1)?.view, 'the body is at the journey’s own view').toBe('home');

  // Down, from the keyboard.
  await way.focus();
  await page.keyboard.press('Enter');
  await expect(stage(page)).toHaveAttribute('data-stop', 'liver');
  await expect(model(page)).toHaveAttribute('data-view', 'held', SLOW);
  const down = await viewsSince(page);
  expect(down.map((seen) => seen.view), 'the camera travels in to the liver, and is then held there').toEqual(['moving', 'held']);
  expect(down[1].at - down[0].at, 'and takes its time over it, by the page’s clock').toBeGreaterThan(800);
  expect(down[1].frame - down[0].frame, `and is shown on the way, frame after frame: ${JSON.stringify(down)}`).toBeGreaterThanOrEqual(TRAVEL_FRAMES);
  // The same canvas, where it was: the picture is the part of it beside the words, and the liver is held in that part at the bar's scale.
  expect(await box(model(page)), 'the journey’s canvas keeps its place and its size').toEqual(canvas);
  const frame = await box(picture(page));
  expect(frame.width, 'the way down’s picture is narrower than the canvas').toBeLessThan(canvas.width - 200);
  const liver = Number(await stage(page).getAttribute('data-liver'));
  let seen!: Awaited<ReturnType<typeof liverByTheBar>>;
  await expect.poll(async () => (seen = await liverByTheBar(page)).lit.count, { ...SLOW, message: 'the lit liver is in the picture' }).toBeGreaterThan(2_000);
  const told = `the liver after the camera has travelled in: ${JSON.stringify({ ...seen, liver })}`;
  expect(seen.metres / liver, told).toBeGreaterThan(LIVER_BY_BAR.least);
  expect(seen.metres / liver, told).toBeLessThan(LIVER_BY_BAR.most);
  expect(seen.share, told).toBeGreaterThan(0.55);
  expect(seen.offCentre, told).toBeLessThan(OFF_CENTRE);
  // The words are the way down's, and have the focus, since the button that had it has left the page.
  await expect(page.locator('.way .journey')).toBeFocused();
  await expect(page.locator('.way .journey h2')).toHaveText(FIRST.title);
  await expect(spoken(page)).toContainText(`${WAY.title}. Stop 1 of ${WAY.stops.length}. ${FIRST.title}.`);
  await expect(spoken(page)).toContainText('The scale bar stands for');
  await expect(spoken(page)).toContainText('Escape goes back to the journey.');
  // The journey's own things are off the stage, and its picture is no longer described as the journey's.
  for (const gone of ['.parts', '.parts-toggle', '.stage-hint', '.journey-play', '.fork']) await expect(page.locator(gone), `${gone} is off the stage`).toHaveCount(0);
  await expect(page.locator('.journey')).toHaveCount(1);
  await expect(model(page)).toHaveAttribute('aria-hidden', 'true');
  // Now the viewer is asked for.
  await expect(stage(page)).toHaveAttribute('data-pocket', 'ready', SLOW);
  expect(fetched(VIEWER_FILE).length, 'the molecule viewer is fetched once the reader has gone down').toBe(1);
  // And it waited for the camera. Starting up, the viewer holds the page for up to a second at a time, which on a real
  // graphics card made three seconds of stutter out of the glide in. By the page's own clock its file was asked for
  // when the camera's travel was over, and not as it set off.
  const asked = await page.evaluate(
    (file) =>
      performance
        .getEntriesByType('resource')
        .filter((entry) => new RegExp(file).test(new URL(entry.name).pathname))
        .map((entry) => Math.round(entry.startTime)),
    VIEWER_FILE.source,
  );
  expect(asked, 'the page asked for the viewer once').toHaveLength(1);
  expect(asked[0] - down[0].at, `the viewer is asked for after the camera’s travel and not during it: ${JSON.stringify({ asked, down })}`).toBeGreaterThan(800);

  // On to the next stop and back to the journey, both from the keyboard. No body shows at the cell, so its camera has nothing to travel through.
  await page.keyboard.press('ArrowRight');
  await expect(stage(page)).toHaveAttribute('data-stop', 'cell');
  await expect(stage(page), 'the picture has crossfaded to the cell').not.toHaveAttribute('data-travelling', '', SLOW);
  await expect(model(page)).toBeHidden();
  await expect(spoken(page)).toContainText(`Stop 2 of ${WAY.stops.length}. ${CELL.title}.`);
  await page.keyboard.press('Escape');
  await expect(stage(page)).toHaveCount(0);
  await expect(page.locator('.stage')).not.toHaveAttribute('data-inside');
  await expect(model(page)).toHaveAttribute('data-view', 'home', SLOW);
  expect((await viewsSince(page)).map((seen) => seen.view), 'from a stop without the body, the camera is simply back').toEqual(['home']);
  await expect(model(page)).toBeVisible();
  await expect(model(page)).not.toHaveAttribute('aria-hidden');
  await expect(way).toBeFocused();
  await expect(page.locator('.journey h2')).toHaveText(FORK.title);
  await expect(spoken(page)).toContainText(`Back on the journey. Step ${FORK.step} of ${JOURNEY.route.length}. ${FORK.title}.`);
  await expect(page.locator('.parts')).toHaveCount(1);
  expect(new URL(page.url()).search, 'the address no longer asks for anything of the way down').toBe('');

  // Down again with the mouse, by the button over the controls, and back from the liver by the button over the picture: the camera travels out as it travelled in.
  await again.click();
  await expect(stage(page)).toHaveAttribute('data-stop', 'liver');
  await expect(model(page)).toHaveAttribute('data-view', 'held', SLOW);
  await viewsSince(page);
  const leave = page.locator('.way-leave');
  await expect(leave).toHaveAccessibleName(`Back to the journey: step ${FORK.step}, ${FORK.title}`);
  // The page is kept busy as the camera is sent back, as shutting the molecule viewer down keeps it busy on a slow machine.
  await busyAtNextClick(page);
  await leave.click();
  await expect(stage(page)).toHaveCount(0);
  await expect(model(page)).toHaveAttribute('data-view', 'home', SLOW);
  const up = await viewsSince(page);
  expect(up.map((seen) => seen.view), 'from the liver the camera travels back out').toEqual(['moving', 'home']);
  expect(up[1].at - up[0].at, 'and takes its time').toBeGreaterThan(800);
  expect(up[1].frame - up[0].frame, `and is shown on the way, though the page was busy as it set off: ${JSON.stringify(up)}`).toBeGreaterThanOrEqual(TRAVEL_FRAMES);
  // The journey's picture is the one it was: the same canvas, with the liver where the fork had it.
  expect(await box(model(page))).toEqual(canvas);
  const back = await steady(page, TEAL, 150);
  expect(samePlace(home, back), `the journey’s picture before and after: ${JSON.stringify({ home, back })}`).toBe(true);
  // The focus is on the button that led down this time.
  await expect(again).toBeFocused();
  await expect(page.locator('.stage')).toHaveAttribute('data-dose', 'arrived');
  expect(errors).toEqual([]);
});

test('offers the way down again over the journey’s controls: in reach in every window however far the figure is scrolled, and taking no room from Back, Play and Next', async ({ page }) => {
  test.setTimeout(LONG);
  const { errors } = await openAtTheFork(page);
  const before = JOURNEY.route[JOURNEY.route.indexOf(FORK) - 1];
  const again = page.locator('.journey-way');
  const [title, toggle] = [page.locator('.journey h2'), page.locator('.journey-toggle')];
  const rail = (step: number) => page.locator(`.journey-rail [data-step="${step}"]`);
  /**
   * One look at the panel: its controls, the second way in, whether a press in the middle of that would land on it,
   * and where the controls would be if it were not there.
   */
  const look = () =>
    page.evaluate(() => {
      const rect = (element: Element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      const controls = () => Array.from(document.querySelectorAll('.journey-controls > button'), (button) => ({ says: button.textContent!.trim(), ...rect(button) }));
      const way = document.querySelector<HTMLElement>('.journey-way');
      const place = way && rect(way);
      const seen = {
        controls: controls(),
        panel: rect(document.querySelector('.journey')!),
        way: place,
        reached: place !== null && document.elementFromPoint(place.x + place.width / 2, place.y + place.height / 2) === way,
        fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth && document.documentElement.scrollHeight <= document.documentElement.clientHeight,
      };
      if (way) way.style.display = 'none';
      const bare = controls();
      if (way) way.style.display = '';
      return { ...seen, bare };
    });
  /** A row of buttons by what each says, where it starts and how wide it is: its height on the page left aside. */
  const across = (row: { says: string; x: number; width: number }[]) => row.map(({ says, x, width }) => ({ says, x, width }));

  /** The windows in which the fork's words do scroll, so that there was something to scroll the button away with. */
  const scrolled: string[] = [];
  /** The windows in which the figure can be put away. */
  const folded: string[] = [];
  for (const [index, shape] of WINDOWS.entries()) {
    // The first window has motion allowed, so that Play is among the controls. The rest cut from step to step.
    if (index === 1) await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(shape);
    await rail(before.step).click();
    await expect(title).toHaveText(before.title);
    await expect(again, `${shape.name}: the step before the fork does not offer it`).toHaveCount(0);
    const without = await look();
    expect(without.controls.map((button) => button.says), shape.name).toEqual(index === 0 ? ['Back', 'Play', 'Next'] : ['Back', 'Next']);
    await rail(FORK.step).click();
    await expect(title).toHaveText(FORK.title);
    await expect(page.locator('.stage')).toHaveAttribute('data-dose', 'arrived', SLOW);

    /** What has to be so of the button, wherever the words have been scrolled to and whether or not the sheet is open. */
    const held = async (when: string) => {
      const seen = await look();
      const told = `${shape.name}, ${when}: ${JSON.stringify(seen)}`;
      const way = seen.way!;
      expect(way, told).not.toBeNull();
      expect(way.height, `tall enough for a finger. ${told}`).toBeGreaterThanOrEqual(MIN_TARGET_PX);
      expect(way.x >= seen.panel.x && way.x + way.width <= seen.panel.x + seen.panel.width, `inside the panel. ${told}`).toBe(true);
      expect(way.y >= Math.max(0, seen.panel.y) && way.y + way.height <= seen.controls[0].y, `whole, on the screen, and over the controls. ${told}`).toBe(true);
      expect(seen.reached, `nothing lies over it. ${told}`).toBe(true);
      // It stands as far over the controls as they stand from one another, so that the four read as one group.
      const [over, apart] = [seen.controls[0].y - (way.y + way.height), seen.controls[1].x - (seen.controls[0].x + seen.controls[0].width)];
      expect(Math.abs(over - apart), `as far over the controls as they are apart: ${over} and ${apart}. ${told}`).toBeLessThan(1);
      // The button takes its room from the words. The controls are where they would be without it, and as wide as on the
      // step before. (How far down the page the step before had them is another matter where the panel is as tall as its
      // words, as on the tablet.)
      expect(seen.controls, `Back, Play and Next are where they would be without it. ${told}`).toEqual(seen.bare);
      expect(across(seen.controls), `and as wide as the step before had them. ${told}`).toEqual(across(without.controls));
      expect(seen.fits, `nothing scrolls but the step’s own words. ${told}`).toBe(true);
      return way;
    };
    const first = await held('at the fork');
    // Scroll the figure to its foot: the button in the figure goes where the figure goes, and this one stays.
    const moved = await page.evaluate(() => {
      const words = document.querySelector('.journey-body')!;
      words.scrollTop = words.scrollHeight;
      return words.scrollTop;
    });
    if (moved > 0) scrolled.push(shape.name);
    expect(await held('with the words scrolled to their foot'), `${shape.name}: it has not moved`).toEqual(first);
    // On a phone upright the figure can be put away. The button goes with the figure it repeats, so that the closed
    // sheet keeps its room for the fork's words, with Back and Next where the step before had them. Those words are the
    // longest of any step, six lines on most phones, and the fork's closed sheet is a line taller than the others so
    // that all six are read above the fade at the foot of the words, with the model's area ending where the sheet begins.
    // Bringing the figure back brings the button back.
    if (await toggle.isVisible()) {
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(again, `${shape.name}: put away with the figure`).toBeHidden();
      const closed = await look();
      expect(closed.controls, `${shape.name}: Back and Next are where the step before had them`).toEqual(without.controls);
      const foot = (panel: { y: number; height: number }) => panel.y + panel.height;
      expect([closed.panel.x, closed.panel.width, foot(closed.panel)], `${shape.name}: the closed sheet is as wide as the step before's, and ends where it did`).toEqual([without.panel.x, without.panel.width, foot(without.panel)]);
      const taller = without.panel.y - closed.panel.y;
      expect(taller >= 0 && taller <= 16, `${shape.name}: and is at most a line taller: ${taller} px`).toBe(true);
      const words = await page.evaluate(() => {
        const bottom = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().bottom;
        // The words fade out over their last few pixels, to show that there is more to scroll to: what the mask says, in pixels.
        const fade = Number(/calc\(100% - (\d+)px\)/.exec(getComputedStyle(document.querySelector('.journey-body')!).maskImage)?.[1] ?? Number.NaN);
        return { caption: bottom('.journey-caption'), words: bottom('.journey-body'), fade, canvas: bottom('.stage > .stage-canvas'), sheet: document.querySelector('.journey')!.getBoundingClientRect().top };
      });
      expect(words.fade, `${shape.name}: the words fade out at their foot: ${JSON.stringify(words)}`).toBeGreaterThan(0);
      expect(words.caption, `${shape.name}: the fork’s caption is read whole on the closed sheet, above the fade: ${JSON.stringify(words)}`).toBeLessThanOrEqual(words.words - words.fade);
      expect(words.canvas, `${shape.name}: the model’s area ends above the closed sheet: ${JSON.stringify(words)}`).toBeLessThanOrEqual(words.sheet + 1);
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await held('with the figure brought back');
      folded.push(shape.name);
    }
  }
  expect(scrolled, 'the fork’s words scroll in every one of these windows, which is what the second button is for').toEqual(WINDOWS.map((shape) => shape.name));
  expect(folded, 'the figure can be put away on each phone upright, and nowhere else').toEqual(PHONES.map((phone) => phone.name));
  expect(errors).toEqual([]);
});

test('ends on the liver, in the picture as it then is, when the window changes shape while the camera is on its way in', async ({ page }) => {
  test.setTimeout(LONG);
  // The page's own frames are held back, so that the window is sure to have changed before the camera takes its first
  // step, on any machine. Nothing cancels a frame meanwhile: the reader stays on the liver.
  const frames = await frameHold(page);
  const { errors } = await openAtTheFork(page);
  await viewsSince(page);

  await frames(true);
  await page.locator('.fork-way').evaluate((button: HTMLElement) => button.click());
  await expect(stage(page)).toHaveAttribute('data-stop', 'liver');
  await expect(model(page), 'the camera has been sent on its way').toHaveAttribute('data-view', 'moving');
  const [wide, first] = [await box(model(page)), await box(picture(page))];
  await page.setViewportSize(TABLET);
  await expect.poll(async () => ((now) => now.width !== first.width || now.height !== first.height)(await box(picture(page))), { message: 'the page has been laid out again' }).toBe(true);
  const [canvas, frame] = [await box(model(page)), await box(picture(page))];
  // Where the liver's middle has to be drawn on the canvas has moved, and the scale has changed: the camera has both to follow.
  expect(Math.abs(frame.width / 2 - canvas.width / 2 - (first.width / 2 - wide.width / 2)), 'the picture’s middle has moved on the canvas').toBeGreaterThan(20);
  expect(Math.min(frame.width, frame.height) / Math.min(first.width, first.height), 'and its shorter side is not what it was').toBeLessThan(0.95);
  await frames(false);

  await expect(model(page)).toHaveAttribute('data-view', 'held', SLOW);
  const down = await viewsSince(page);
  expect(down.map((seen) => seen.view), 'the camera travels in, and is then held').toEqual(['moving', 'held']);
  const liver = Number(await stage(page).getAttribute('data-liver'));
  let seen!: Awaited<ReturnType<typeof liverByTheBar>>;
  await expect.poll(async () => (seen = await liverByTheBar(page)).metres / liver, { ...SLOW, message: 'the lit liver is in the picture' }).toBeGreaterThan(LIVER_BY_BAR.least);
  const told = `the liver where the camera came to rest: ${JSON.stringify({ ...seen, liver, frame, first })}`;
  expect(seen.metres / liver, told).toBeLessThan(LIVER_BY_BAR.most);
  expect(seen.offCentre, told).toBeLessThan(OFF_CENTRE);
  const at = await scale(page);
  expect(at.byBar / at.bySpan, 'the bar is drawn to the page’s scale').toBeCloseTo(1, 2);
  expect(errors).toEqual([]);
});

for (const phone of [PHONES[0], SIDEWAYS[0]]) {
  const upright = phone.height > phone.width;
  test(`on ${phone.name} ${upright ? 'upright' : 'on its side'}, goes down from the fork’s figure and back, with what is to scale ${upright ? 'one tap away' : 'in the sheet'}`, async ({ page }) => {
    test.setTimeout(LONG);
    await page.setViewportSize(phone);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { errors } = await openAtTheFork(page);
    const sheet = page.locator('.journey');
    const way = page.locator('.fork-way');
    // Upright, the fork's figure opens by itself once the dose is in the liver. On its side it is always in the sheet.
    if (upright) await expect(sheet).toHaveAttribute('data-open', '');
    await way.scrollIntoViewIfNeeded();
    await expect(way, 'the way in is in the figure, whole').toBeInViewport({ ratio: 1 });
    const [button, around] = [await box(way), await box(sheet)];
    expect(button.height, 'tall enough for a finger').toBeGreaterThanOrEqual(MIN_TARGET_PX);
    expect(button.x >= around.x && button.x + button.width <= around.x + around.width, `the button lies inside the sheet: ${JSON.stringify({ button, around })}`).toBe(true);
    await viewsSince(page);

    await way.click();
    await expect(stage(page)).toHaveAttribute('data-stop', 'liver');
    await expect(model(page)).toHaveAttribute('data-view', 'held', SLOW);
    expect((await viewsSince(page)).map((seen) => seen.view), 'under reduced motion the camera cuts to the liver').toEqual(['held']);
    // A camera that cuts has arrived, and says so: the molecule viewer starts with the reader still at the liver.
    await expect(stage(page), 'the viewer starts once the camera is there, without waiting for the reader to go on').toHaveAttribute('data-pocket', 'ready', SLOW);
    // The sheet is the way down's now, closed, whatever the journey's was: the picture has the model's own area, clear of it.
    await expect(sheet).not.toHaveAttribute('data-open');
    const [frame, words] = [await box(picture(page)), await box(sheet)];
    if (upright) {
      expect(frame.y + frame.height, 'the picture ends above the sheet').toBeLessThanOrEqual(words.y + 1);
      expect([frame.x, frame.width], 'the picture is as wide as the screen').toEqual([0, phone.width]);
    } else {
      expect(frame.x + frame.width, 'the picture ends before the words').toBeLessThanOrEqual(words.x + 1);
    }
    expect(await pageFits(page), 'nothing scrolls but the sheet’s own words').toBe(true);
    expect(await wayBack(page), 'the way back is in the title’s row, whole, beside the title').toEqual({ whole: true, tall: true, reach: true, clear: true, above: true });
    const liver = Number(await stage(page).getAttribute('data-liver'));
    let seen!: Awaited<ReturnType<typeof liverByTheBar>>;
    await expect.poll(async () => (seen = await liverByTheBar(page)).lit.count, { ...SLOW, message: 'the lit liver is in the picture' }).toBeGreaterThan(1_000);
    const told = `the liver, come to from the fork: ${JSON.stringify({ ...seen, liver })}`;
    expect(seen.metres / liver, told).toBeGreaterThan(LIVER_BY_BAR.least);
    expect(seen.metres / liver, told).toBeLessThan(LIVER_BY_BAR.most);
    expect(seen.offCentre, told).toBeLessThan(OFF_CENTRE);

    // What in a drawing is to scale is the stop's extra matter, as a step's notes are the journey's.
    await next(page).click();
    await expect(stage(page)).toHaveAttribute('data-stop', 'cell');
    const [toggle, line] = [page.locator('.way .journey-toggle'), page.locator('.way-to-scale')];
    if (upright) {
      await expect(toggle).toHaveText('Notes');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(line).toBeHidden();
      const closed = await box(sheet);
      await toggle.click();
      await expect(toggle).toHaveText('Hide notes');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(line).toHaveText(CELL.to_scale);
      await expect(line, 'what is to scale is read without scrolling').toBeInViewport({ ratio: 1 });
      const open = await box(sheet);
      expect(open.height, 'the sheet grows up over the picture for it').toBeGreaterThan(closed.height);
      expect(Math.abs(open.y + open.height - (closed.y + closed.height)), 'and its foot stays where it was').toBeLessThanOrEqual(1);
      // No further than the words need: most of the drawing is still in view above it.
      const spare = await page.evaluate(() => {
        const words = document.querySelector('.way .journey-body')!;
        return words.getBoundingClientRect().bottom - words.lastElementChild!.getBoundingClientRect().bottom;
      });
      expect(spare, 'the open sheet has no empty room under its words').toBeLessThan(20);
      expect(open.y - frame.y, 'the picture keeps most of its height above the open sheet').toBeGreaterThan(0.6 * frame.height);
      await expect(next(page)).toBeInViewport({ ratio: 1 });
      expect(await pageFits(page)).toBe(true);
      // The next stop starts with its own put away, whatever was done at this one.
      await next(page).click();
      await expect(stage(page)).toHaveAttribute('data-stop', 'membrane');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(line).toBeHidden();
      expect((await box(sheet)).height, 'the sheet is back at its closed height').toBe(closed.height);
    } else {
      await expect(toggle).toBeHidden();
      await expect(line).toHaveText(CELL.to_scale);
      await expect(line).toBeVisible();
    }

    // Back by the button in the title's row, from a stop without the body: the journey is at the fork with its figure as it was left.
    await viewsSince(page);
    await page.locator('.way-leave').click();
    await expect(stage(page)).toHaveCount(0);
    await expect(model(page)).toHaveAttribute('data-view', 'home', SLOW);
    expect((await viewsSince(page)).map((seen) => seen.view)).toEqual(['home']);
    await expect(page.locator('.journey h2')).toHaveText(FORK.title);
    if (upright) await expect(sheet).toHaveAttribute('data-open', '');
    await expect(way).toBeFocused();
    await expect(way).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.parts-toggle')).toBeVisible();
    expect(await pageFits(page)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('turns the crystal from the keyboard, takes it further and nearer, and puts it back', async ({ page }) => {
  test.setTimeout(LONG);
  const errors = await openWay(page, '&at=3');
  await expect(stage(page)).toHaveAttribute('data-pocket', 'ready', SLOW);
  const own = CLOSEUP.scene.span_angstrom;
  await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: 'the crystal is at the scene’s own view' }).toBeCloseTo(own, 1);
  // The keyboard's way to the crystal comes straight after the way back to the journey, and says what the keys do.
  const turner = page.locator('.way-turn');
  await page.locator('.way-leave').focus();
  await page.keyboard.press('Tab');
  await expect(turner).toBeFocused();
  await expect(turner).toHaveAccessibleDescription(/arrow keys turn the molecule/);
  await expect(page.locator('#way-keys')).toBeInViewport({ ratio: 1 });
  const ring = await turner.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(ring.style !== 'none' && ring.width >= 1, `the picture shows that it has the focus: ${JSON.stringify(ring)}`).toBe(true);

  // The heme, in teal, in the middle of the picture: where it lies says which way the crystal is turned.
  const opening = await still(page, TEAL, 500);
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key);
  const turned = await still(page, TEAL, 500);
  expect(samePlace(opening, turned), `three presses of the right arrow turn the crystal: ${JSON.stringify({ opening, turned })}`).toBe(false);
  for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft']) await page.keyboard.press(key);
  const undone = await still(page, TEAL, 500);
  expect(samePlace(opening, undone), `and three of the left arrow turn it back: ${JSON.stringify({ opening, undone })}`).toBe(true);
  await page.keyboard.press('ArrowUp');
  const tipped = await still(page, TEAL, 500);
  expect(samePlace(opening, tipped), `the up arrow tips it: ${JSON.stringify({ opening, tipped })}`).toBe(false);
  expect(await spanInAngstrom(page), 'a turn leaves the view as wide as it was').toBeCloseTo(own, 1);

  // Further and nearer, a fifth at a press, with the bar following what Mol* shows.
  await page.keyboard.press('-');
  await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: 'the minus key takes the crystal further' }).toBeCloseTo(own * 1.2, 1);
  const further = await scale(page);
  expect(further.byBar / further.bySpan, 'the bar is drawn to what Mol* shows').toBeCloseTo(1, 2);
  await page.keyboard.press('+');
  await page.keyboard.press('+');
  await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: 'the plus key brings it nearer' }).toBeCloseTo(own / 1.2, 1);
  // 0 puts it back: the scene's own width, and the picture it opened on.
  await page.keyboard.press('0');
  await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: '0 puts the view back' }).toBeCloseTo(own, 1);
  const reset = await still(page, TEAL, 500);
  expect(samePlace(opening, reset), `and the crystal as it opened: ${JSON.stringify({ opening, reset })}`).toBe(true);
  // Eighteen presses of an arrow are half a turn. Sideways, that is the far side of the heme, the right way up. Over
  // the top, it is the far side upside down: the same picture turned about its middle. (A turn that moved the camera
  // and left its upright where it was would draw the two alike.) The light falls from the other side, so the heme's
  // edges are compared and not its count.
  for (let press = 0; press < 18; press += 1) await page.keyboard.press('ArrowRight');
  const behind = await still(page, TEAL, 500);
  await page.keyboard.press('0');
  for (let press = 0; press < 18; press += 1) await page.keyboard.press('ArrowUp');
  const over = await still(page, TEAL, 500);
  const shown = await box(picture(page));
  const about = { left: shown.width - 1 - behind.right, right: shown.width - 1 - behind.left, top: shown.height - 1 - behind.bottom, bottom: shown.height - 1 - behind.top };
  const told = `the heme half a turn over the top, and where half a turn sideways puts it when that picture is turned about its middle: ${JSON.stringify({ over, about, behind })}`;
  for (const side of ['left', 'right', 'top', 'bottom'] as const) expect(Math.abs(over[side] - about[side]), told).toBeLessThanOrEqual(HALF_TURN_PX);
  expect(Math.abs(over.top - behind.top), `and the two are far from alike: ${JSON.stringify({ over, behind })}`).toBeGreaterThan(5 * HALF_TURN_PX);
  await page.keyboard.press('0');
  const righted = await still(page, TEAL, 500);
  expect(samePlace(opening, righted), `0 puts the crystal back from there too: ${JSON.stringify({ opening, righted })}`).toBe(true);
  // Neither key goes on for ever. The view stops closing in at 6 Å across, and stops drawing back with the whole chain small in the picture.
  for (let press = 0; press < 12; press += 1) await page.keyboard.press('+');
  await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: 'the view stops closing in' }).toBeCloseTo(6, 1);
  for (let press = 0; press < 24; press += 1) await page.keyboard.press('-');
  await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: 'the view draws back past the whole chain' }).toBeGreaterThan(1.5 * MEMBRANE.enzyme_widest_angstrom);
  await twoFrames(page);
  expect(await spanInAngstrom(page), 'and stops there').toBeLessThan(3 * MEMBRANE.enzyme_widest_angstrom);
  const furthest = await scale(page);
  expect(furthest.byBar / furthest.bySpan, 'the bar still measures what Mol* shows').toBeCloseTo(1, 2);
  // All of that was the crystal's: the arrows did not go from stop to stop.
  await expect(stage(page)).toHaveAttribute('data-stop', 'pocket');
  await expect(turner).toBeFocused();

  // In a picture taller than it is wide the view is measured across its width, and a press is still a fifth.
  await page.keyboard.press('0');
  await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: '0 puts the view back from its limit' }).toBeCloseTo(own, 1);
  await page.setViewportSize(TABLET);
  await crystalFillsItsBox(page);
  await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: 'in the tall picture the crystal is at the scene’s own view' }).toBeCloseTo(own, 1);
  const tall = await box(picture(page));
  expect(tall.height, 'the picture is taller than it is wide').toBeGreaterThan(tall.width * 1.5);
  await turner.focus();
  await page.keyboard.press('-');
  await expect.poll(() => spanInAngstrom(page), { ...SLOW, message: 'the minus key takes the crystal a fifth further in a tall picture too' }).toBeCloseTo(own * 1.2, 1);
  const tallFurther = await scale(page);
  expect(tallFurther.byBar / tallFurther.bySpan, 'the bar is drawn to what Mol* shows').toBeCloseTo(1, 2);

  // With the focus on the words, the arrows are the way down's again.
  await page.locator('.way .journey').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(stage(page)).toHaveAttribute('data-stop', 'membrane');
  await expect(turner).toHaveCount(0);
  await expect(page.locator('#way-keys')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('leaves the journey as it was when the way down cannot be fetched', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // When the file was asked for and refused, by this check's clock: the page asks at the fork and again when the button is pressed.
  const began = Date.now();
  const refused: number[] = [];
  await page.route(WAY_FILE, (route) => {
    refused.push(Date.now() - began);
    return route.abort();
  });
  const { errors } = await openAtTheFork(page);
  const way = page.locator('.fork-way');
  await way.click();
  const pressed = Date.now() - began;
  // The page hears of the refusal from the browser and then says so. How soon is the browser's affair, so the wait is
  // the long one. If the sentence never comes, the failure says when the button was pressed, when the file was refused
  // and what the page logged, since a runner keeps nothing else.
  const sentence = 'The way down could not be loaded. The journey is as it was.';
  await expect(spoken(page))
    .toHaveText(sentence, SLOW)
    .catch((error: unknown) => {
      throw new Error(`The page did not say that the way down could not be loaded. ${JSON.stringify({ pressed, refused, logged: errors })}\n${String(error)}`);
    });
  await expect(page.locator('.stage')).not.toHaveAttribute('data-inside');
  await expect(stage(page)).toHaveCount(0);
  await expect(page.locator('.journey h2')).toHaveText(FORK.title);
  await expect(way).toBeVisible();
  await expect(page.locator('.parts')).toHaveCount(1);
  await expect(model(page)).toHaveAttribute('data-view', 'home');
  expect(errors.some((line) => line.includes('The way down could not be fetched')), `the failure is logged: ${JSON.stringify(errors)}`).toBe(true);

  // Asked for by its address and not to be had, the atlas opens on the journey.
  await page.goto('/?descent');
  await expect(page.locator('.stage')).toHaveAttribute('data-body', 'ready', SLOW);
  await expect(page.locator('.stage')).not.toHaveAttribute('data-inside');
  await expect(stage(page)).toHaveCount(0);
  await expect(page.locator('.journey')).toBeVisible();
  await expect(page.locator('.parts')).toHaveCount(1);
});
