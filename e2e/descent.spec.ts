/**
 * Step 3's promises about the way down (/?descent), checked in a real
 * browser against the production build:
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
 *   overlap and the scale bar lies over the picture.
 *
 * The first check runs with reduced motion, which also holds that the way
 * down then cuts and nothing moves. CI draws in software, so no time here is
 * asserted except "not too soon", from the page's own clock.
 */

import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Journey } from '../src/journey/journey';
import { PHONES, SIDEWAYS, type Tint, box, collectErrors, creditWords, holdBack, painted, pageFits, twoFrames } from './helpers';

const JOURNEY = JSON.parse(readFileSync(new URL('../data/codeine.json', import.meta.url), 'utf8')) as Journey;
const [, CELL, MEMBRANE] = JOURNEY.way_down.stops;
const CLOSEUP = JOURNEY.enzyme_closeup;
/** Software rendering is slow, and the viewer is 3 MB to read: how long to wait for a picture. */
const SLOW = { timeout: 90_000 };
/** The lit liver's middle may be this far from the picture's, as a share of the picture's shorter side: its lit rim is not even all round. */
const OFF_CENTRE = 0.05;
/** A phone upright, the same phone on its side, and a tablet upright, where the picture is taller than it is wide. */
const SHAPES = [PHONES[0], SIDEWAYS[0], { name: 'a tablet upright', width: 768, height: 1024 }];
/** How long a check that reads the body's picture more than once may take, where a runner draws it slowly. */
const LONG = 300_000;
/** The liver as the fork lights it: its rim wears the teal of the place the body clears a drug. */
const TEAL = { hue: [160, 185] as [number, number], saturation: 0.45, value: 0.45 };
/** The enzyme's ribbon in the crystal's picture: see-through gold over a dark page. */
const GOLD = { hue: [30, 55] as [number, number], saturation: 0.4, value: 0.12 };

const stage = (page: Page) => page.locator('.way');
const picture = (page: Page) => page.locator('.way-picture');
const next = (page: Page) => page.locator('.journey-controls > button').last();
const back = (page: Page) => page.locator('.journey-controls > button').first();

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
  await expect(stage(page)).toHaveAttribute('data-way', 'cut');

  // The liver. The model says how big its liver is, and the bar has to agree with the picture of it.
  await expect(stage(page)).toHaveAttribute('data-stop', 'liver');
  const liver = Number(await stage(page).getAttribute('data-liver'));
  expect(liver, 'the model’s liver is the size of a liver').toBeGreaterThan(0.15);
  expect(liver).toBeLessThan(0.3);
  let seen!: Awaited<ReturnType<typeof liverByTheBar>>;
  await expect.poll(async () => (seen = await liverByTheBar(page)).lit.count, { ...SLOW, message: 'the lit liver is in the picture' }).toBeGreaterThan(2_000);
  const atLiver = await scale(page);
  expect(atLiver.byBar / atLiver.bySpan, 'the bar is drawn to the page’s scale').toBeCloseTo(1, 2);
  // Its outline is a little nearer the camera than its middle, so it is drawn a little large: within a tenth.
  expect(seen.metres / liver, 'the liver measures what the model says, by the bar').toBeGreaterThan(0.95);
  expect(seen.metres / liver).toBeLessThan(1.12);
  expect(seen.share, 'the liver fills most of the picture’s shorter side').toBeGreaterThan(0.55);
  expect(seen.offCentre, 'the liver is in the middle of the picture').toBeLessThan(OFF_CENTRE);
  // On the way down the body's camera is not the reader's: a drag and a wheel over the picture change nothing.
  await dragAndWheel(page);
  const after = await painted(page, picture(page), TEAL);
  expect(samePlace(seen.lit, after), `the body’s picture after a drag and a wheel: ${JSON.stringify({ before: seen.lit, after })}`).toBe(true);
  await expect(page.locator('.stage-credit')).toContainText('BodyParts3D');
  await expect(page.locator('.journey-count')).toContainText('Body model');

  // The cell: 25 µm across by its own outline, and by the bar.
  await next(page).click();
  await expect(stage(page)).toHaveAttribute('data-stop', 'cell');
  await expect(stage(page)).not.toHaveAttribute('data-travelling');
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
      const layers = Array.from(way.querySelectorAll<HTMLElement>('.way-layer'));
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
  await expect(stage(page)).toHaveAttribute('data-way', 'fade');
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
    const layers = Array.from(document.querySelectorAll<HTMLElement>('.way-layer')).map((layer) => (layer.style.visibility === 'visible' ? Number(layer.style.opacity) : 0));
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
      // Back, the two ways and Next are in reach at every stop: in one row, inside the panel, with nothing cut off.
      await expect(next(page)).toBeInViewport({ ratio: 1 });
      const row = await page.evaluate(() => {
        const panel = document.querySelector('.journey')!.getBoundingClientRect();
        return Array.from(document.querySelectorAll('.journey-controls button'), (button) => {
          const at = button.getBoundingClientRect();
          return { name: button.textContent, left: at.left - panel.left, right: panel.right - at.right, top: Math.round(at.top), below: panel.bottom - at.bottom };
        });
      });
      expect(row.map((button) => button.name), `${stop}: the row's buttons`).toEqual(['Back', 'Crossfade', 'Clean cut', 'Next']);
      for (const button of row) {
        expect(Math.min(button.left, button.right, button.below), `${stop}: "${button.name}" lies inside the panel: ${JSON.stringify(row)}`).toBeGreaterThanOrEqual(0);
        expect(button.top, `${stop}: "${button.name}" is in the one row: ${JSON.stringify(row)}`).toBe(row[0].top);
      }
      // What kind of picture this is stays in view.
      await expect(page.locator('.journey-count')).toBeInViewport({ ratio: 1 });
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

test('keeps every picture to its bar when a phone is turned or a window changes shape', async ({ page }) => {
  test.setTimeout(LONG);
  let shape = 0;
  await page.setViewportSize(SHAPES[shape]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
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
    // The liver's outline is nearer the eye than its middle, so by the bar it reads up to a tenth large.
    const [least, most] = stop === 'liver' ? [0.95, 1.12] : [0.995, 1.005];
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
  const logged: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') logged.push(message.text());
  });
  await page.goto('/?descent');
  await expect(stage(page)).toHaveAttribute('data-body', 'ready', SLOW);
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
