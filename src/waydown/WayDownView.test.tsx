import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from '../App';
import { mountPocket } from '../closeup/PocketScene';
import { CODEINE } from '../journey/journey';
import { GlassScene } from '../scene/GlassScene';
import WayDownView from './WayDownView';
import { shotAt, travelSeconds } from './course';
import { cellShape, membraneShape } from './drawings';
import { FRAMING, SUNK, WAY_DOWN, courseOf } from './waydown';

// jsdom has no GPU: both pictures that need one are replaced, and each test says what loading them does.
vi.mock('../scene/GlassScene', () => ({ GlassScene: { create: vi.fn() } }));
vi.mock('../closeup/PocketScene', () => ({ mountPocket: vi.fn() }));

/** The liver in the stub body model: 20 cm wide and 15 cm tall. */
const LIVER = { x: 0.2, y: 0.15, z: 0.1 };
const COURSE = courseOf(WAY_DOWN, LIVER.x);
/** The picture's box, in CSS pixels: a wide one unless a test asks for a phone's. */
const WIDE = { width: 900, height: 600 };
let BOX = WIDE;

const body = { backend: 'webgl2', bodyLoaded: Promise.resolve([]), goToStep: vi.fn(), partSize: vi.fn(() => LIVER), lookInto: vi.fn(), rest: vi.fn(), dispose: vi.fn() };
const unwatch = vi.fn();
const pocket = { lookAt: vi.fn(), span: vi.fn(() => 34.16), onDraw: vi.fn<(listener: () => void) => () => void>(() => unwatch), dispose: vi.fn() };

/** The browser's wish for reduced motion, which a test can set and change. */
const motion = { matches: false, heard: new Set<() => void>() };
/** The animation frames the page has asked for, run by hand. */
let frames: FrameRequestCallback[] = [];
let unmount: (() => void) | undefined;

beforeEach(() => {
  motion.matches = false;
  motion.heard.clear();
  frames = [];
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return motion.matches;
    },
    addEventListener: (_type: string, listener: () => void) => motion.heard.add(listener),
    removeEventListener: (_type: string, listener: () => void) => motion.heard.delete(listener),
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly changed: () => void;
      constructor(changed: () => void) {
        this.changed = changed;
      }
      observe() {
        this.changed();
      }
      disconnect() {}
    },
  );
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames[id - 1] = () => {};
  });
  BOX = WIDE;
  for (const [side, across] of [
    ['clientWidth', 'width'],
    ['clientHeight', 'height'],
  ] as const) {
    vi.spyOn(HTMLElement.prototype, side, 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('way-picture') ? BOX[across] : 0;
    });
  }
  vi.mocked(GlassScene.create).mockResolvedValue(body as never);
  vi.mocked(mountPocket).mockResolvedValue(pocket);
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/');
});

/** Open the way down at an address, and wait for both pictures unless told that one never comes. */
async function open(search = '?descent&way=cut', waitFor: { body?: string; pocket?: string } = {}): Promise<HTMLElement> {
  window.history.replaceState({}, '', `/${search}`);
  const root = document.createElement('div');
  document.body.append(root);
  unmount = render(() => <WayDownView />, root);
  await vi.waitFor(() => {
    expect(stage(root).dataset.body).toBe(waitFor.body ?? 'ready');
    expect(stage(root).dataset.pocket).toBe(waitFor.pocket ?? 'ready');
  });
  return root;
}

/** Run the animation frames asked for so far, as if the clock stood at `time` milliseconds. */
function frame(time: number): void {
  const due = frames;
  frames = [];
  for (const run of due) run(time);
}

const stage = (root: HTMLElement) => root.querySelector<HTMLElement>('.way')!;
const text = (root: HTMLElement, selector: string) => root.querySelector(selector)?.textContent?.trim();
const press = (root: HTMLElement, name: string) => [...root.querySelectorAll('button')].find((button) => button.textContent?.trim() === name)!.click();
const layers = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('.way-layer')].map((layer) => ({ shows: Number(layer.style.opacity), visible: layer.style.visibility === 'visible' }));
const [liver, cell, membrane] = CODEINE.way_down.stops;
const closeup = CODEINE.enzyme_closeup;
/** Where on the way the view is a given number of metres wide, between one stop and the next. */
const whereWide = (leg: number, metres: number) => leg + Math.log(COURSE.rests[leg] / metres) / Math.log(COURSE.rests[leg] / COURSE.rests[leg + 1]);
/** A drawing's window: its middle and its height, in the drawing's own unit. */
function windowOf(root: HTMLElement, layer: 'cell' | 'membrane'): { x: number; y: number; height: number } {
  const [x, y, width, height] = root.querySelector(`[data-layer="${layer}"] svg`)!.getAttribute('viewBox')!.split(' ').map(Number);
  return { x: x + width / 2, y: y + height / 2, height };
}

describe('the way down', () => {
  it('opens on the liver, with the stop’s words and what kind of picture it is', async () => {
    const root = await open();
    expect(stage(root).dataset.stop).toBe('liver');
    expect(text(root, '.journey-count')).toBe('Stop 1 of 4Body model');
    expect(text(root, 'h2')).toBe('The liver');
    expect(text(root, '.journey-caption')).toBe(liver.caption);
    expect(root.querySelector('.way-to-scale')).toBeNull();
    expect(root.querySelector('.pocket-label')).toBeNull();
    expect(root.querySelectorAll('.journey-rail button')).toHaveLength(4);
    expect(root.querySelector('.journey-rail [aria-current="step"]')?.getAttribute('aria-label')).toBe('Stop 1: The liver');
    expect([...root.querySelectorAll<HTMLButtonElement>('.journey-controls > button')].map((button) => button.disabled)).toEqual([true, false]);
  });

  it('shows the fork’s step in the body and holds the view on the liver, which fills its share of the picture', async () => {
    const root = await open();
    expect(body.goToStep).toHaveBeenCalledWith(CODEINE.route.find((step) => step.fork)!.step);
    expect(body.partSize).toHaveBeenCalledWith('liver');
    expect(stage(root).dataset.liver).toBe('0.2000');
    // The larger of the liver's width and height takes the framing's share of the picture's shorter side.
    expect(body.lookInto).toHaveBeenLastCalledWith('liver', LIVER.x / FRAMING.liverFills);
    expect(body.rest).toHaveBeenLastCalledWith(false);
    expect(pocket.lookAt).not.toHaveBeenCalled();
  });

  it('measures the liver by its larger side, so that a liver taller than it is wide is still all in the picture', async () => {
    body.partSize.mockReturnValueOnce({ x: 0.15, y: 0.22, z: 0.1 });
    const root = await open();
    expect(stage(root).dataset.liver).toBe('0.2200');
    expect(body.lookInto).toHaveBeenLastCalledWith('liver', 0.22 / FRAMING.liverFills);
  });

  it('opens where the address asks, and on the nearest stop when it asks for somewhere off the way', async () => {
    for (const [asked, stop] of [
      ['9', 'pocket'],
      ['-2', 'liver'],
      ['x', 'liver'],
      ['1', 'cell'],
    ]) {
      const root = await open(`?descent&way=cut&at=${asked}`);
      expect(stage(root).dataset.stop, `at=${asked}`).toBe(stop);
      expect(stage(root).hasAttribute('data-travelling'), `at=${asked}`).toBe(false);
      unmount?.();
      unmount = undefined;
      root.remove();
    }
  });

  it('goes down stop by stop: each drawing says what is to scale, and the crystal says which drug it holds, before its caption', async () => {
    const root = await open();
    press(root, 'Next');
    expect(stage(root).dataset.stop).toBe('cell');
    expect(text(root, '.journey-count')).toBe('Stop 2 of 4Drawing');
    expect(text(root, '.journey-caption')).toBe(cell.caption);
    expect(text(root, '.way-to-scale')).toBe(cell.to_scale);
    press(root, 'Next');
    expect(stage(root).dataset.stop).toBe('membrane');
    expect(text(root, 'h2')).toBe('The membrane');
    expect(text(root, '.journey-caption')).toBe(membrane.caption);
    expect(text(root, '.way-to-scale')).toBe(membrane.to_scale);
    press(root, 'Next');
    expect(stage(root).dataset.stop).toBe('pocket');
    expect(text(root, '.journey-count')).toBe('Stop 4 of 4Crystal structure');
    expect(text(root, 'h2')).toBe(closeup.title);
    expect(text(root, '.pocket-label')).toBe(closeup.honesty_label);
    expect(text(root, '.journey-caption')).toBe(closeup.caption);
    const [label, caption] = [root.querySelector('.pocket-label')!, root.querySelector('.journey-caption')!];
    expect(label.compareDocumentPosition(caption) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(root.querySelector('.way-to-scale')).toBeNull();
    expect([...root.querySelectorAll<HTMLButtonElement>('.journey-controls > button')].map((button) => button.disabled)).toEqual([false, true]);
  });

  it('shows one picture at each stop, at the width the course gives, with a scale bar worked out from that width', async () => {
    const root = await open();
    const seen = [];
    for (const stop of [0, 1, 2, 3]) {
      if (stop > 0) press(root, 'Next');
      seen.push({ span: Number(stage(root).dataset.span), bar: text(root, '.way-bar'), line: root.querySelector<HTMLElement>('.way-bar-line')!.style.width, visible: layers(root).map((layer) => layer.visible) });
    }
    expect(seen.map((stop) => stop.visible)).toEqual([
      [true, false, false, false],
      [false, true, false, false],
      [false, false, true, false],
      [false, false, false, true],
    ]);
    seen.forEach((stop, index) => expect(stop.span / COURSE.rests[index]).toBeCloseTo(1, 4));
    // In a picture 600 px tall, 120 px of the liver's view is 6.5 cm, so the bar is 5 cm, and so on down.
    expect(seen.map((stop) => stop.bar)).toEqual(['5 cm', '5 µm', '2 nm (20 Å)', '0.5 nm (5 Å)']);
    expect(Number.parseFloat(seen[1].line)).toBeCloseTo((5e-6 / COURSE.rests[1]) * BOX.height, 6);
    expect(Number.parseFloat(seen[2].line)).toBeCloseTo((2e-9 / COURSE.rests[2]) * BOX.height, 6);
  });

  it('lets the body rest while another picture has the screen, and brings the crystal to its own view', async () => {
    const root = await open();
    press(root, 'Next');
    expect(body.rest).toHaveBeenLastCalledWith(true);
    const looks = body.lookInto.mock.calls.length;
    press(root, 'Next');
    press(root, 'Next');
    // The body was not moved while it could not be seen.
    expect(body.lookInto).toHaveBeenCalledTimes(looks);
    expect(pocket.lookAt).toHaveBeenCalledTimes(1);
    const [span, closed] = pocket.lookAt.mock.calls[0];
    expect(span).toBeCloseTo(closeup.scene.span_angstrom, 9);
    expect(closed).toBe(1);
    // At rest on the crystal the reader may turn it: the layer is no longer held.
    expect(root.querySelector('.way-pocket')?.hasAttribute('data-held')).toBe(false);
    press(root, 'Back');
    expect(root.querySelector('.way-pocket')?.hasAttribute('data-held')).toBe(true);
  });

  it('measures the crystal by what Mol* is showing once the picture has come to rest there', async () => {
    const root = await open('?descent&way=cut&at=3');
    expect(text(root, '.way-bar')).toBe('0.5 nm (5 Å)');
    // The reader zooms out to twice the width, and Mol* draws.
    pocket.span.mockReturnValue(68.32);
    pocket.onDraw.mock.calls[0][0]();
    expect(text(root, '.way-bar')).toBe('1 nm (10 Å)');
    expect(Number(stage(root).dataset.span)).toBeCloseTo(6.832e-9, 12);
    // Leaving gives that zoom up: back at the crystal the bar is the scene's own again, until Mol* draws.
    press(root, 'Back');
    pocket.onDraw.mock.calls[0][0]();
    expect(text(root, '.way-bar')).toBe('2 nm (20 Å)');
    press(root, 'Next');
    expect(text(root, '.way-bar')).toBe('0.5 nm (5 Å)');
    expect(Number(stage(root).dataset.span)).toBeCloseTo(COURSE.rests[3], 15);
  });

  it('keeps to the course’s width on the way to the crystal, whatever Mol* drew a frame behind', async () => {
    const root = await open('?descent&at=2');
    press(root, 'Next');
    frame(0);
    frame(800);
    // Mol* draws the view it was last given, which by now is wider than the course's.
    pocket.span.mockReturnValue(120);
    pocket.onDraw.mock.calls[0][0]();
    const onTheWay = Number(stage(root).dataset.span);
    expect(onTheWay).toBeLessThan(COURSE.rests[2]);
    expect(onTheWay).toBeGreaterThan(COURSE.rests[3]);
    frame(60_000);
    expect(stage(root).hasAttribute('data-travelling')).toBe(false);
    expect(Number(stage(root).dataset.span)).toBeCloseTo(COURSE.rests[3], 15);
  });

  it('credits the body model while it shows and the structure while it shows, and neither over a drawing', async () => {
    const root = await open();
    expect(text(root, '.stage-credit')).toMatch(/^Anatomy: BodyParts3D/);
    press(root, 'Next');
    expect(root.querySelector('.stage-credit')).toBeNull();
    press(root, 'Next');
    expect(root.querySelector('.stage-credit')).toBeNull();
    press(root, 'Next');
    expect(text(root, '.stage-credit')).toBe('Structure: PDB 3TBG, CC0 1.0 · cut down · Mol*');
  });

  it('describes the picture on show for a reader who cannot see it, in the data file’s words', async () => {
    const root = await open();
    const picture = () => root.querySelector('.way-picture')!;
    expect(picture().getAttribute('role')).toBe('img');
    expect(picture().getAttribute('aria-label')).toBe('Body model: The liver.');
    press(root, 'Next');
    expect(picture().getAttribute('aria-label')).toBe('Drawing: One liver cell. Named in it: Nucleus, Endoplasmic reticulum.');
    press(root, 'Next');
    expect(picture().getAttribute('aria-label')).toBe('Drawing: The membrane. Named in it: CYP2D6, Cytosol, Inside the reticulum.');
    press(root, 'Next');
    expect(picture().getAttribute('aria-label')).toBe('CYP2D6 drawn as a ribbon, with its heme and 2 molecules of thioridazine bound.');
  });

  it('says where the reader has got to, with the stop’s words and its scale', async () => {
    const root = await open();
    expect(text(root, '[aria-live]')).toBe('');
    press(root, 'Next');
    expect(text(root, '[aria-live]')).toBe(`Stop 2 of 4. One liver cell. Drawing. ${cell.caption} ${cell.to_scale} The scale bar stands for 5 micrometres.`);
    press(root, 'Next');
    press(root, 'Next');
    expect(text(root, '[aria-live]')).toBe(
      `Stop 4 of 4. Inside CYP2D6. Crystal structure. ${closeup.honesty_label} ${closeup.caption} The scale bar stands for 0.5 nanometres (5 ångströms).`,
    );
  });

  it('takes the arrow keys and the rail, and leaves a focused button its own keys', async () => {
    const root = await open();
    const key = (name: string, target: EventTarget = window) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    key('ArrowRight');
    expect(stage(root).dataset.stop).toBe('cell');
    key('ArrowLeft');
    expect(stage(root).dataset.stop).toBe('liver');
    key('ArrowLeft');
    expect(stage(root).dataset.stop).toBe('liver');
    key('ArrowRight', root.querySelector('.journey-controls button')!);
    expect(stage(root).dataset.stop).toBe('liver');
    root.querySelector<HTMLButtonElement>('.journey-rail [data-stop="membrane"]')!.click();
    expect(stage(root).dataset.stop).toBe('membrane');
    expect(root.querySelectorAll('.journey-rail [data-passed]')).toHaveLength(2);
  });
});

describe('the two ways down', () => {
  it('crossfades unless the address asks for cuts, and the switch changes one for the other', async () => {
    const root = await open('?descent');
    expect(stage(root).dataset.way).toBe('fade');
    const pressed = () => [...root.querySelectorAll('.way-ways button')].map((button) => `${button.textContent}:${button.getAttribute('aria-pressed')}`);
    expect(pressed()).toEqual(['Crossfade:true', 'Clean cut:false']);
    press(root, 'Clean cut');
    expect(stage(root).dataset.way).toBe('cut');
    expect(pressed()).toEqual(['Crossfade:false', 'Clean cut:true']);
    expect(root.querySelector('.way-ways')?.getAttribute('role')).toBe('group');
  });

  it('cuts in one step: the picture is at the next stop at once and nothing is left travelling', async () => {
    const root = await open('?descent&way=cut');
    press(root, 'Next');
    expect(stage(root).hasAttribute('data-travelling')).toBe(false);
    expect(Number(stage(root).dataset.span) / COURSE.rests[1]).toBeCloseTo(1, 4);
    expect(frames).toHaveLength(0);
  });

  it('travels when it crossfades: the view narrows over the leg’s own time and arrives exactly', async () => {
    const root = await open('?descent');
    press(root, 'Next');
    // The words are the next stop's at once. The picture has not moved yet.
    expect(stage(root).dataset.stop).toBe('cell');
    expect(stage(root).hasAttribute('data-travelling')).toBe(true);
    const seconds = travelSeconds(COURSE, 0, 1);
    frame(1000);
    expect(Number(stage(root).dataset.span) / COURSE.rests[0]).toBeCloseTo(1, 4);
    let last = Infinity;
    for (const share of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      frame(1000 + share * seconds * 1000);
      const span = Number(stage(root).dataset.span);
      expect(span).toBeLessThan(last);
      last = span;
    }
    // Half-way in time is half-way along the leg, by ratio.
    frame(1000 + 0.5 * seconds * 1000);
    expect(Number(stage(root).dataset.span) / Math.sqrt(COURSE.rests[0] * COURSE.rests[1])).toBeCloseTo(1, 3);
    // It sets off gently and lands gently: three quarters of the time in, it is fifteen sixteenths of the way.
    frame(1000 + 0.75 * seconds * 1000);
    expect(Number(stage(root).dataset.span) / (COURSE.rests[0] * (COURSE.rests[1] / COURSE.rests[0]) ** (15 / 16))).toBeCloseTo(1, 3);
    frame(1000 + seconds * 1000 + 1);
    expect(stage(root).hasAttribute('data-travelling')).toBe(false);
    expect(Number(stage(root).dataset.span) / COURSE.rests[1]).toBeCloseTo(1, 4);
    expect(frames).toHaveLength(0);
  });

  it('shows two pictures at one scale during a hand-over, in shares that add up to one', async () => {
    // Part-way from the cell to the membrane, where both drawings show one line.
    const { from, to } = COURSE.handovers[1];
    const middle = Math.sqrt(from * to);
    const at = 1 + Math.log(COURSE.rests[1] / middle) / Math.log(COURSE.rests[1] / COURSE.rests[2]);
    const root = await open(`?descent&at=${at}`);
    const [, cellLayer, membraneLayer] = layers(root);
    expect(cellLayer.visible && membraneLayer.visible).toBe(true);
    expect(cellLayer.shows).toBeCloseTo(0.5, 6);
    expect(cellLayer.shows + membraneLayer.shows).toBeCloseTo(1, 9);
    // Both drawings are given the same width to draw at: their windows are the same size in metres.
    const [cellBox, membraneBox] = [...root.querySelectorAll('.way-drawing')].map((drawing) => drawing.getAttribute('viewBox')!.split(' ').map(Number));
    expect((cellBox[3] * 1e-6) / middle).toBeCloseTo(1, 6);
    expect((membraneBox[3] * 1e-9) / middle).toBeCloseTo(1, 6);
    expect(stage(root).hasAttribute('data-travelling')).toBe(true);
  });

  it('draws the cell to its width and closes on the strand the way down follows', async () => {
    const shape = cellShape(cell.drawn_width_um);
    // At rest the whole cell is in the window, about its nucleus, with its names written and the glow of the liver turned down.
    let root = await open('?descent&at=1');
    const corners = root.querySelector('[data-measure="cell"]')!.getAttribute('points')!.split(' ').map((corner) => Number(corner.split(',')[0]));
    expect(Math.max(...corners) - Math.min(...corners)).toBeCloseTo(cell.drawn_width_um, 6);
    expect(windowOf(root, 'cell')).toEqual({ x: 0, y: 0, height: expect.closeTo((COURSE.rests[1] / 1e-6), 6) });
    expect(root.querySelector('[data-layer="cell"] .way-names')!.getAttribute('opacity')).toBe('1');
    expect(Number(root.querySelector('.way-glow')!.getAttribute('opacity'))).toBeCloseTo(0.25, 9);
    unmount?.();
    root.remove();
    // Half-way through the hand-over to the membrane, the window is about the middle of the level stretch of that strand.
    const { from, to } = COURSE.handovers[1];
    root = await open(`?descent&at=${whereWide(1, Math.sqrt(from * to))}`);
    const closed = windowOf(root, 'cell');
    expect(closed.x).toBeCloseTo(shape.into.x, 6);
    expect(closed.y).toBeCloseTo(shape.into.y, 6);
    // And the membrane's drawing, at the same moment, is about its own mid-line, which it draws level at nought.
    const membraneWindow = windowOf(root, 'membrane');
    expect([membraneWindow.x, membraneWindow.y]).toEqual([0, 0]);
    const line = root.querySelector('.way-membrane line')!;
    expect([line.getAttribute('y1'), line.getAttribute('y2')]).toEqual(['0', '0']);
  });

  it('writes no names on a cell too small to read them in, and shows the liver’s glow whole until the cell is there', async () => {
    // Where the cell takes a fifth of the picture's shorter side.
    const root = await open(`?descent&at=${whereWide(0, (cell.drawn_width_um * 1e-6) / 0.2)}`);
    expect(Number(root.querySelector('[data-layer="cell"] svg')!.getAttribute('data-drawn'))).toBe(1);
    expect(root.querySelector('[data-layer="cell"] .way-names')!.getAttribute('opacity')).toBe('0');
    unmount?.();
    root.remove();
    // Where the cell would be 3 pixels across, there is only the glow.
    const far = await open(`?descent&at=${whereWide(0, (cell.drawn_width_um * 1e-6 * BOX.height) / 3)}`);
    expect(Number(far.querySelector('[data-layer="cell"] svg')!.getAttribute('data-drawn'))).toBe(0);
    expect(far.querySelector('.way-glow')!.getAttribute('opacity')).toBe('1');
  });

  it('breaks the cell’s longer name into two lines in a picture as narrow as a phone’s', async () => {
    const lines = (root: HTMLElement) => [...root.querySelectorAll('[data-layer="cell"] .way-names tspan')].map((line) => line.textContent);
    let root = await open('?descent&at=1');
    expect(lines(root)).toEqual(['Endoplasmic reticulum']);
    unmount?.();
    root.remove();
    BOX = { width: 390, height: 424 };
    root = await open('?descent&at=1');
    expect(lines(root)).toEqual(['Endoplasmic', 'reticulum']);
  });

  it('draws the membrane about the middle of what it shows, then closes on the enzyme and lets everything else go', async () => {
    const shape = membraneShape(membrane.bilayer_nm, membrane.enzyme_widest_angstrom / 10, SUNK / 1e-9);
    let root = await open('?descent&at=2');
    const resting = windowOf(root, 'membrane');
    expect([resting.x, resting.y]).toEqual([shape.middle.x, expect.closeTo(shape.middle.y, 9)]);
    const names = (from: HTMLElement) => [...from.querySelectorAll('[data-layer="membrane"] .way-names > *')].map((name) => Number(name.getAttribute('opacity')));
    expect(names(root)).toEqual([1, 1]);
    expect(root.querySelector('.way-membrane')!.getAttribute('opacity')).toBe('1');
    unmount?.();
    root.remove();
    // Half-way through the hand-over to the crystal: the window is about the disc, and the disc is all that is drawn.
    const { from, to } = COURSE.handovers[2];
    root = await open(`?descent&at=${whereWide(2, Math.sqrt(from * to))}`);
    const closed = windowOf(root, 'membrane');
    expect(closed.x).toBeCloseTo(shape.enzyme.centre.x, 9);
    expect(closed.y).toBeCloseTo(shape.enzyme.centre.y, 9);
    expect(root.querySelector('.way-membrane')!.getAttribute('opacity')).toBe('0');
    expect(names(root)).toEqual([0, 0]);
    const disc = root.querySelector('[data-measure="enzyme"]')!;
    expect(2 * Number(disc.getAttribute('r'))).toBeCloseTo(membrane.enzyme_widest_angstrom / 10, 9);
    expect(disc.parentElement!.getAttribute('opacity')).toBe('1');
  });

  it('keeps the membrane’s drawing whole under the crystal while the crystal comes in over it', async () => {
    const { from, to } = COURSE.handovers[2];
    const at = 2 + Math.log(COURSE.rests[2] / Math.sqrt(from * to)) / Math.log(COURSE.rests[2] / COURSE.rests[3]);
    const root = await open(`?descent&at=${at}`);
    const shown = layers(root);
    expect(shotAt(COURSE, at).shows[2]).toBeCloseTo(0.5, 6);
    // The crystal's picture has a background of its own, so at half strength it already dims what is under it by half.
    expect(shown[3].shows).toBeCloseTo(0.5, 6);
    expect(shown[2].shows).toBe(1);
    // By then the drawing has let go of the membrane: only the enzyme's disc is left to match the crystal against.
    expect(Number(root.querySelector('[data-layer="membrane"] svg')!.getAttribute('data-held'))).toBe(0);
    const [span, closed] = pocket.lookAt.mock.calls.at(-1)!;
    expect(span * 1e-10).toBeCloseTo(Math.sqrt(from * to), 15);
    expect(closed).toBe(0);
  });

  it('asks for the course’s view before any picture of the crystal is shown, if the crystal arrives part-way', async () => {
    const { from, to } = COURSE.handovers[2];
    const at = 2 + Math.log(COURSE.rests[2] / Math.sqrt(from * to)) / Math.log(COURSE.rests[2] / COURSE.rests[3]);
    let arrive!: (scene: typeof pocket) => void;
    vi.mocked(mountPocket).mockReturnValue(new Promise((resolve) => (arrive = resolve as never)));
    const root = await open(`?descent&at=${at}`, { pocket: 'loading' });
    await vi.waitFor(() => expect(mountPocket).toHaveBeenCalled());
    // PocketScene hands the scene over while its canvas is still hidden, and shows the picture drawn after that.
    const first = vi.mocked(mountPocket).mock.calls[0][2]!;
    expect(pocket.lookAt).not.toHaveBeenCalled();
    first(pocket);
    expect(pocket.lookAt).toHaveBeenCalledTimes(1);
    const [span, closed] = pocket.lookAt.mock.calls[0];
    expect(span * 1e-10).toBeCloseTo(Math.sqrt(from * to), 15);
    expect(closed).toBe(0);
    arrive(pocket);
    await vi.waitFor(() => expect(stage(root).dataset.pocket).toBe('ready'));
  });

  it('leaves the crystal at the scene’s own view if it arrives while it does not show', async () => {
    let arrive!: (scene: typeof pocket) => void;
    vi.mocked(mountPocket).mockReturnValue(new Promise((resolve) => (arrive = resolve as never)));
    const root = await open('?descent&way=cut', { pocket: 'loading' });
    await vi.waitFor(() => expect(mountPocket).toHaveBeenCalled());
    vi.mocked(mountPocket).mock.calls[0][2]!(pocket);
    arrive(pocket);
    await vi.waitFor(() => expect(stage(root).dataset.pocket).toBe('ready'));
    expect(pocket.lookAt).not.toHaveBeenCalled();
  });

  it('never shows the crystal without the line that says which drug is in it, coming or going', async () => {
    const root = await open('?descent&at=3');
    press(root, 'Back');
    const seconds = travelSeconds(COURSE, 3, 2);
    frame(0);
    // On the way back up the words stay the pocket's for as long as any of the crystal shows.
    for (const share of [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
      frame(share * seconds * 1000);
      const crystal = layers(root)[3];
      expect(stage(root).dataset.stop).toBe(crystal.visible ? 'pocket' : 'membrane');
      expect(root.querySelector('.pocket-label') !== null).toBe(crystal.visible);
    }
    frame(seconds * 1000 + 1);
    expect(stage(root).dataset.stop).toBe('membrane');
    // Going down, the label is up from the moment the picture sets off.
    press(root, 'Next');
    expect(text(root, '.pocket-label')).toBe(closeup.honesty_label);
    expect(layers(root)[3].visible).toBe(false);
  });

  it('lands at once when cuts are asked for part-way through a crossfade', async () => {
    const root = await open('?descent');
    press(root, 'Next');
    frame(0);
    frame(900);
    expect(stage(root).hasAttribute('data-travelling')).toBe(true);
    press(root, 'Clean cut');
    expect(stage(root).hasAttribute('data-travelling')).toBe(false);
    expect(Number(stage(root).dataset.span) / COURSE.rests[1]).toBeCloseTo(1, 4);
    // The frame that was waiting does nothing when it comes.
    frame(1000);
    expect(Number(stage(root).dataset.span) / COURSE.rests[1]).toBeCloseTo(1, 4);
  });

  it('always cuts where the browser asks for reduced motion, and says so', async () => {
    motion.matches = true;
    const root = await open('?descent');
    expect(stage(root).dataset.way).toBe('cut');
    expect([...root.querySelectorAll<HTMLButtonElement>('.way-ways button')].map((button) => button.disabled)).toEqual([true, true]);
    expect(text(root, '.journey-pace')).toMatch(/reduced motion/);
    press(root, 'Next');
    expect(stage(root).hasAttribute('data-travelling')).toBe(false);
    expect(frames).toHaveLength(0);
  });

  it('lands at once if motion is turned off while the picture travels', async () => {
    const root = await open('?descent');
    press(root, 'Next');
    frame(0);
    frame(500);
    expect(stage(root).hasAttribute('data-travelling')).toBe(true);
    motion.matches = true;
    for (const listener of motion.heard) listener();
    expect(stage(root).hasAttribute('data-travelling')).toBe(false);
    expect(stage(root).dataset.way).toBe('cut');
  });
});

describe('the way down when a picture cannot be drawn', () => {
  it('keeps its words and its drawings when the body model cannot be drawn', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(GlassScene.create).mockRejectedValue(new Error('no WebGL'));
    const root = await open('?descent&way=cut', { body: 'unavailable' });
    expect(text(root, '.stage-note')).toBe('The 3D picture could not be drawn in this browser. The words beside it still hold.');
    expect(text(root, '.journey-caption')).toBe(liver.caption);
    // No picture, so no scale bar and no credit for one.
    expect(root.querySelector('.way-bar')).toBeNull();
    expect(root.querySelector('.stage-credit')).toBeNull();
    press(root, 'Next');
    expect(root.querySelector('.stage-note')).toBeNull();
    expect(text(root, '.way-bar')).toBe('5 µm');
    expect(logged).toHaveBeenCalledTimes(1);
    // The crystal is still asked for: one failure does not cost the other picture.
    expect(mountPocket).toHaveBeenCalledTimes(1);
  });

  it('says the body model is loading until it is there', async () => {
    let options: Parameters<typeof GlassScene.create>[1];
    vi.mocked(GlassScene.create).mockImplementation(async (_host, given) => {
      options = given;
      return { ...body, bodyLoaded: new Promise(() => {}) } as never;
    });
    const root = await open('?descent&way=cut', { body: 'loading', pocket: 'loading' });
    await vi.waitFor(() => expect(options).toBeDefined());
    options!.onBodyProgress!(0.42);
    expect(text(root, '.stage-note')).toBe('Loading anatomy… 42%');
    expect(root.querySelector('.stage-note')?.getAttribute('role')).toBe('status');
    expect(root.querySelector('.way-bar')).toBeNull();
    // The viewer waits its turn: two renderers are not started at once.
    expect(mountPocket).not.toHaveBeenCalled();
  });

  it('keeps the pocket’s words, the label first, when the crystal cannot be drawn', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(mountPocket).mockRejectedValue(new Error('WebGL is not available'));
    const root = await open('?descent&way=cut&at=3', { pocket: 'unavailable' });
    expect(text(root, '.stage-note')).toBe('The 3D picture could not be drawn in this browser. The words beside it still hold.');
    expect(text(root, '.pocket-label')).toBe(closeup.honesty_label);
    expect(root.querySelector('.way-bar')).toBeNull();
    expect(root.querySelector('.stage-credit')).toBeNull();
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it('says the viewer is loading if the reader gets to the pocket first', async () => {
    vi.mocked(mountPocket).mockReturnValue(new Promise(() => {}));
    const root = await open('?descent&way=cut&at=3', { pocket: 'loading' });
    expect(text(root, '.stage-note')).toBe('Loading the molecule viewer…');
    expect(text(root, '.pocket-label')).toBe(closeup.honesty_label);
  });
});

describe('the way down in the app', () => {
  it('gives both pictures back when the reader leaves', async () => {
    await open();
    unmount!();
    unmount = undefined;
    expect(body.dispose).toHaveBeenCalledTimes(1);
    expect(unwatch).toHaveBeenCalledTimes(1);
    expect(pocket.dispose).toHaveBeenCalledTimes(1);
  });

  it('gives a picture back if the reader has left before it arrives', async () => {
    let arrive!: (scene: typeof pocket) => void;
    vi.mocked(mountPocket).mockReturnValue(new Promise((resolve) => (arrive = resolve as never)));
    await open('?descent', { pocket: 'loading' });
    await vi.waitFor(() => expect(mountPocket).toHaveBeenCalled());
    unmount!();
    unmount = undefined;
    arrive(pocket);
    await vi.waitFor(() => expect(pocket.dispose).toHaveBeenCalledTimes(1));
  });

  it('is what the app shows at ?descent, and only there', async () => {
    window.history.replaceState({}, '', '/?descent');
    const root = document.createElement('div');
    document.body.append(root);
    unmount = render(() => <App />, root);
    expect(root.querySelector('.way')).not.toBeNull();
    expect(root.querySelector('.pocket')).toBeNull();
    expect(root.querySelector('.parts')).toBeNull();
    expect(text(root, 'h1')).toBe('Drug Metabolism Atlas');
    unmount();
    window.history.replaceState({}, '', '/?pocket');
    unmount = render(() => <App />, root);
    expect(root.querySelector('.way')).toBeNull();
    expect(root.querySelector('.pocket')).not.toBeNull();
  });
});
