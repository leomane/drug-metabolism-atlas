import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from '../App';
import { mountPocket } from '../closeup/PocketScene';
import { CODEINE } from '../journey/codeine';
import { GlassScene, type GlassSceneOptions, type PartSummary } from '../scene/GlassScene';
import { shotAt, travelSeconds } from './course';
import { cellShape, membraneShape } from './drawings';
import { FRAMING, SUNK, courseOf, wayDownOf } from './waydown';

const WAY_DOWN = wayDownOf(CODEINE);

// The way down is part of the journey's own view, so every test here mounts the whole app: at ?descent, which opens
// it inside, or on the journey, from whose fork the reader goes down. jsdom has no GPU: both pictures that need one
// are replaced, and each test says what loading them does.
vi.mock('../scene/GlassScene', () => ({ GlassScene: { create: vi.fn() } }));
vi.mock('../closeup/PocketScene', () => ({ mountPocket: vi.fn() }));

/** The liver in the stub body model: 20 cm wide and 15 cm tall. */
const LIVER = { x: 0.2, y: 0.15, z: 0.1 };
const COURSE = courseOf(WAY_DOWN, LIVER.x);
/** The picture's box, in CSS pixels: a wide one unless a test asks for a phone's. */
const WIDE = { width: 900, height: 600 };
let BOX = WIDE;

const PARTS: PartSummary[] = [{ id: 'liver', label: 'Liver', kind: 'organ', hue: '#f5c451' }];
const body = {
  backend: 'webgl2',
  bodyLoaded: Promise.resolve(PARTS),
  goToStep: vi.fn(),
  partSize: vi.fn(() => LIVER),
  lookInto: vi.fn<(id: string | null, span?: number, options?: { within?: HTMLElement; ease?: boolean; arrived?: () => void }) => void>(),
  rest: vi.fn(),
  select: vi.fn(),
  highlight: vi.fn(),
  playJourney: vi.fn(),
  pauseJourney: vi.fn(),
  restartJourney: vi.fn(),
  dispose: vi.fn(),
};
const unwatch = vi.fn();
const pocket = {
  lookAt: vi.fn(),
  span: vi.fn(() => 34.16),
  onDraw: vi.fn<(listener: () => void) => () => void>(() => unwatch),
  turn: vi.fn(),
  stand: vi.fn(),
  dispose: vi.fn(),
};
/** What the app gave the body model when it last asked for one: how the model tells the app where the journey is. */
let given: Partial<GlassSceneOptions> = {};
const FORK = CODEINE.route.find((step) => step.fork)!;

/** The browser's wish for reduced motion, which a test can set and change. */
const motion = { matches: false, heard: new Set<() => void>() };
/** The animation frames the page has asked for, run by hand. */
let frames: FrameRequestCallback[] = [];
/** Whether the clock jumps an hour at every frame the page asks for, and what it then reads, in milliseconds. */
let jumping = false;
let clock = 0;
let unmount: (() => void) | undefined;

beforeEach(() => {
  motion.matches = false;
  motion.heard.clear();
  frames = [];
  jumping = false;
  clock = 0;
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
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
    if (!jumping) return frames.push(frame);
    clock += 3_600_000;
    frame(clock);
    return 0;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    if (id > 0) frames[id - 1] = () => {};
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
  vi.mocked(GlassScene.create).mockImplementation(async (_host, options) => {
    given = options ?? {};
    return body as never;
  });
  vi.mocked(mountPocket).mockResolvedValue(pocket);
  // The stub's camera is where it was asked to be at once, and says so, as the model's does where it cuts.
  body.lookInto.mockImplementation((_id, _span, options) => options?.arrived?.());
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

/** Show the app at an address. */
function show(search: string): HTMLElement {
  window.history.replaceState({}, '', `/${search}`);
  const root = document.createElement('div');
  document.body.append(root);
  unmount = render(() => <App />, root);
  return root;
}

/** Wait for the way down to be on the stage, with both pictures unless told that one never comes. */
async function inside(root: HTMLElement, waitFor: { body?: string; pocket?: string } = {}): Promise<HTMLElement> {
  await vi.waitFor(() => {
    expect(stage(root)).not.toBeNull();
    expect(stage(root).dataset.body).toBe(waitFor.body ?? 'ready');
    expect(stage(root).dataset.pocket).toBe(waitFor.pocket ?? 'ready');
  });
  return root;
}

/** Open the way down by its address. */
const open = (search = '?descent', waitFor: { body?: string; pocket?: string } = {}) => inside(show(search), waitFor);

/** Open the journey and bring it to the fork, with the dose there, as the body model would report it. */
async function atTheFork(search = ''): Promise<HTMLElement> {
  const root = show(search);
  await vi.waitFor(() => expect(root.querySelector('.stage')?.getAttribute('data-body')).toBe('ready'));
  given.onJourney?.({ step: FORK.step, playing: false, arrived: true, ended: false, reducedMotion: motion.matches });
  await vi.waitFor(() => expect(root.querySelector('.fork-way')).not.toBeNull());
  return root;
}

/** Go down from the fork, by its button. */
async function fromTheFork(search = ''): Promise<HTMLElement> {
  const root = await atTheFork(search);
  root.querySelector<HTMLButtonElement>('.fork-way')!.click();
  return inside(root);
}

const key = (name: string, target: EventTarget = window) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

/** Run the animation frames asked for so far, as if the clock stood at `time` milliseconds. */
function frame(time: number): void {
  const due = frames;
  frames = [];
  for (const run of due) run(time);
}

/**
 * For a test about the stops, and not about the travel between them: from here on a picture that sets off for a
 * stop is there at once, because the clock jumps an hour at every frame the page asks for. A test about the travel
 * leaves the frames to be run by hand, with frame().
 */
function landAtOnce(): void {
  jumping = true;
}

const stage = (root: HTMLElement) => root.querySelector<HTMLElement>('.way')!;
const text = (root: HTMLElement, selector: string) => root.querySelector(selector)?.textContent?.trim();
const press = (root: HTMLElement, name: string) => [...root.querySelectorAll('button')].find((button) => button.textContent?.trim() === name)!.click();
/** The four pictures, in the order of the stops: the body model in the journey's own canvas, then the way down's three. */
const layers = (root: HTMLElement) =>
  [root.querySelector<HTMLElement>('.stage > .stage-canvas')!, ...root.querySelectorAll<HTMLElement>('.way-layer')].map((layer) => ({
    shows: Number(layer.style.opacity),
    visible: layer.style.visibility === 'visible',
  }));
/** The view the body model was last asked for. */
const looked = () => body.lookInto.mock.calls.at(-1) as [string | null, number, { within?: HTMLElement; ease?: boolean; arrived?: () => void }];
/** What the way down asks of the camera each time it asks for the liver: to be told when it is there. */
const told = { arrived: expect.any(Function) };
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
    // The larger of the liver's width and height takes the framing's share of the shorter side of the way down's picture,
    // which is the box the body is asked to hold the liver in. By the address it is there at once.
    expect(looked()).toEqual(['liver', LIVER.x / FRAMING.liverFills, { within: root.querySelector('.way-picture'), ease: false, ...told }]);
    expect(body.rest).toHaveBeenLastCalledWith(false);
    expect(pocket.lookAt).not.toHaveBeenCalled();
  });

  it('measures the liver by its larger side, so that a liver taller than it is wide is still all in the picture', async () => {
    body.partSize.mockReturnValueOnce({ x: 0.15, y: 0.22, z: 0.1 });
    const root = await open();
    expect(stage(root).dataset.liver).toBe('0.2200');
    expect(looked().slice(0, 2)).toEqual(['liver', 0.22 / FRAMING.liverFills]);
  });

  it('opens where the address asks, and on the nearest stop when it asks for somewhere off the way', async () => {
    for (const [asked, stop] of [
      ['9', 'pocket'],
      ['-2', 'liver'],
      ['x', 'liver'],
      ['1', 'cell'],
    ]) {
      const root = await open(`?descent&at=${asked}`);
      expect(stage(root).dataset.stop, `at=${asked}`).toBe(stop);
      expect(stage(root).hasAttribute('data-travelling'), `at=${asked}`).toBe(false);
      unmount?.();
      unmount = undefined;
      root.remove();
    }
  });

  it('goes down stop by stop: each drawing says what is to scale, and the crystal says which drug it holds, before its caption', async () => {
    landAtOnce();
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
    landAtOnce();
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
    landAtOnce();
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
    landAtOnce();
    const root = await open('?descent&at=3');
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
    landAtOnce();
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
    landAtOnce();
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
    landAtOnce();
    const root = await fromTheFork();
    // On arriving: what this is, the first stop, and the way out.
    expect(text(root, '[aria-live]')).toBe(`The way down. Stop 1 of 4. The liver. Body model. ${liver.caption} The scale bar stands for 5 centimetres. Escape goes back to the journey.`);
    press(root, 'Next');
    expect(text(root, '[aria-live]')).toBe(`Stop 2 of 4. One liver cell. Drawing. ${cell.caption} ${cell.to_scale} The scale bar stands for 5 micrometres.`);
    press(root, 'Next');
    press(root, 'Next');
    expect(text(root, '[aria-live]')).toBe(
      `Stop 4 of 4. Inside CYP2D6. Crystal structure. ${closeup.honesty_label} ${closeup.caption} The scale bar stands for 0.5 nanometres (5 ångströms).`,
    );
  });

  it('takes the arrow keys and the rail, and leaves a focused button its own keys', async () => {
    landAtOnce();
    const root = await open();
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

describe('between the stops of the way down', () => {
  it('offers one way between stops, the crossfade: Back and Next with nothing between them, and no word in the address for cuts', async () => {
    // The clean cut that Step 3 built beside the crossfade was not kept. Neither is its word in the address.
    const root = await open('?descent&way=cut');
    expect([...root.querySelectorAll('.journey-controls button')].map((button) => button.textContent?.trim())).toEqual(['Back', 'Next']);
    expect(text(root, '.journey-pace')).toMatch(/arrow keys go from stop to stop/);
    press(root, 'Next');
    expect(stage(root).hasAttribute('data-travelling')).toBe(true);
    expect(frames).toHaveLength(1);
  });

  it('travels from stop to stop: the view narrows over the leg’s own time and arrives exactly', async () => {
    const root = await open();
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

  it('leaves a drawing alone while it does not show: its window waits at the edge of the stretch it shows in', async () => {
    const [intoLiver, intoReticulum, intoEnzyme] = COURSE.handovers;
    /** Which of the two drawings show at a place on the way, and how wide the window of each is, in metres. */
    const drawnAt = async (search?: string) => {
      const root = await open(search);
      const seen = {
        visible: layers(root)
          .slice(1, 3)
          .map((layer) => layer.visible),
        cell: windowOf(root, 'cell').height * 1e-6,
        membrane: windowOf(root, 'membrane').height * 1e-9,
      };
      unmount?.();
      root.remove();
      return seen;
    };
    // On the liver the view is thousands of times wider than either drawing is ever seen at.
    const onLiver = await drawnAt();
    expect(onLiver.visible).toEqual([false, false]);
    expect(onLiver.cell / intoLiver.from).toBeCloseTo(1, 9);
    expect(onLiver.membrane / intoReticulum.from).toBeCloseTo(1, 9);
    // On the pocket it is narrower than either: each drawing is as the view left it.
    const onPocket = await drawnAt('?descent&at=3');
    expect(onPocket.visible).toEqual([false, false]);
    expect(onPocket.cell / intoReticulum.to).toBeCloseTo(1, 9);
    expect(onPocket.membrane / intoEnzyme.to).toBeCloseTo(1, 9);
    // And on the way between them: the cell's drawing is not drawn again while the membrane's gives way to the crystal.
    const halfWay = Math.sqrt(intoEnzyme.from * intoEnzyme.to);
    const between = await drawnAt(`?descent&at=${whereWide(2, halfWay)}`);
    expect(between.visible).toEqual([false, true]);
    expect(between.cell / intoReticulum.to).toBeCloseTo(1, 9);
    expect(between.membrane / halfWay).toBeCloseTo(1, 9);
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
    const root = await open('?descent', { pocket: 'loading' });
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

  it('cuts where the browser asks for reduced motion, and says so: the picture is at the next stop at once and nothing is left travelling', async () => {
    motion.matches = true;
    const root = await open();
    expect(text(root, '.journey-pace')).toMatch(/reduced motion/);
    press(root, 'Next');
    expect(stage(root).hasAttribute('data-travelling')).toBe(false);
    expect(Number(stage(root).dataset.span) / COURSE.rests[1]).toBeCloseTo(1, 4);
    expect(frames).toHaveLength(0);
  });

  it('lands at once if motion is turned off while the picture travels', async () => {
    const root = await open();
    press(root, 'Next');
    frame(0);
    frame(500);
    expect(stage(root).hasAttribute('data-travelling')).toBe(true);
    motion.matches = true;
    for (const listener of motion.heard) listener();
    expect(stage(root).hasAttribute('data-travelling')).toBe(false);
    expect(Number(stage(root).dataset.span) / COURSE.rests[1]).toBeCloseTo(1, 4);
    expect(text(root, '.journey-pace')).toMatch(/reduced motion/);
    // The frame that was waiting does nothing when it comes.
    frame(1000);
    expect(Number(stage(root).dataset.span) / COURSE.rests[1]).toBeCloseTo(1, 4);
  });
});

describe('the way down when a picture cannot be drawn', () => {
  it('keeps its words and its drawings when the body model cannot be drawn', async () => {
    landAtOnce();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(GlassScene.create).mockRejectedValue(new Error('no WebGL'));
    const root = await open('?descent', { body: 'unavailable' });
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
    const root = show('?descent');
    // From the first moment, before the way down itself has been fetched: until then the note is the journey's to show.
    expect(root.querySelector('.way')).toBeNull();
    expect(text(root, '.stage-note')).toBe('Loading anatomy… 0%');
    await inside(root, { body: 'loading', pocket: 'loading' });
    // The liver's bar cannot be measured without the model, so the reader is not told one.
    expect(text(root, '[aria-live]')).toBe(`The way down. Stop 1 of 4. The liver. Body model. ${liver.caption} Escape goes back to the journey.`);
    await vi.waitFor(() => expect(options).toBeDefined());
    options!.onBodyProgress!(0.42);
    // One note, the way down's own, now that it has the stage.
    expect(root.querySelectorAll('.stage-note')).toHaveLength(1);
    expect(text(root, '.stage-note')).toBe('Loading anatomy… 42%');
    expect(root.querySelector('.stage-note')?.getAttribute('role')).toBe('status');
    expect(root.querySelector('.way-bar')).toBeNull();
    // The viewer waits its turn: two renderers are not started at once.
    expect(mountPocket).not.toHaveBeenCalled();
  });

  it('keeps the pocket’s words, the label first, when the crystal cannot be drawn', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(mountPocket).mockRejectedValue(new Error('WebGL is not available'));
    const root = await open('?descent&at=3', { pocket: 'unavailable' });
    expect(text(root, '.stage-note')).toBe('The 3D picture could not be drawn in this browser. The words beside it still hold.');
    expect(text(root, '.pocket-label')).toBe(closeup.honesty_label);
    expect(root.querySelector('.way-bar')).toBeNull();
    expect(root.querySelector('.stage-credit')).toBeNull();
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it('says the viewer is loading if the reader gets to the pocket first', async () => {
    vi.mocked(mountPocket).mockReturnValue(new Promise(() => {}));
    const root = await open('?descent&at=3', { pocket: 'loading' });
    expect(text(root, '.stage-note')).toBe('Loading the molecule viewer…');
    expect(text(root, '.pocket-label')).toBe(closeup.honesty_label);
  });
});

describe('the way down from the fork', () => {
  it('is offered on the branch that makes morphine, in the data file’s words, and on no other step', async () => {
    const root = await atTheFork();
    const offered = [...root.querySelectorAll<HTMLButtonElement>('.fork-way')];
    expect(offered).toHaveLength(1);
    // It is on the row of the branch the data file names, which is the one drawn in coral.
    const row = offered[0].closest('li')!;
    const rows = [...root.querySelectorAll('.fork-keys li')];
    expect(rows.indexOf(row)).toBe(CODEINE.fork.branches.findIndex((branch) => branch.id === CODEINE.way_down.from_branch));
    expect(row.querySelector('.fork-product')?.textContent).toBe('Morphine');
    expect(row.dataset.display).toBe('highlight');
    // It says what it is and where it leads, and says nothing the data file does not.
    expect(text(root, '.fork-way-title')).toBe(CODEINE.way_down.title);
    expect(text(root, '.fork-way-stops')).toBe([liver.title, cell.title, membrane.title, closeup.title].join(' › '));
    expect(offered[0].textContent).toBe(`${CODEINE.way_down.title}${text(root, '.fork-way-stops')}`);
    // Nothing of the way down is on the stage yet, and no other step offers it.
    expect(root.querySelector('.way')).toBeNull();
    expect(mountPocket).not.toHaveBeenCalled();
    given.onJourney?.({ step: FORK.step - 1, playing: false, arrived: true, ended: false, reducedMotion: false });
    expect(root.querySelector('.fork-way')).toBeNull();
  });

  it('is offered again over the journey’s controls, outside the words that scroll, and leaves Back, Play and Next as they were', async () => {
    const root = await atTheFork();
    const controls = () => [...root.querySelectorAll('.journey-controls > button')].map((button) => button.textContent?.trim());
    const again = [...root.querySelectorAll<HTMLButtonElement>('.journey-way')];
    expect(again).toHaveLength(1);
    // The data file's words and no others: its name to read, and the stops it leads through as its description.
    expect(again[0].textContent).toBe(CODEINE.way_down.title);
    expect(again[0].title).toBe([liver.title, cell.title, membrane.title, closeup.title].join(' › '));
    // It stands in the panel itself, between the words, which scroll, and the controls, which do not.
    expect(again[0].parentElement).toBe(root.querySelector('.journey'));
    expect(again[0].previousElementSibling).toBe(root.querySelector('.journey-body'));
    expect(again[0].nextElementSibling).toBe(root.querySelector('.journey-controls'));
    expect(controls()).toEqual(['Back', 'Play', 'Next']);
    // The figure keeps its own, where the branch is.
    expect(root.querySelectorAll('.fork-way')).toHaveLength(1);
    // No other step has it, and the controls are the same three there.
    expect(mountPocket).not.toHaveBeenCalled();
    given.onJourney?.({ step: FORK.step - 1, playing: false, arrived: true, ended: false, reducedMotion: false });
    expect(root.querySelector('.journey-way')).toBeNull();
    expect(controls()).toEqual(['Back', 'Play', 'Next']);
  });

  it('takes the journey’s place on the journey’s stage: the same body model stays, and the list and the step make way', async () => {
    const root = await atTheFork();
    const canvas = root.querySelector('.stage > .stage-canvas')!;
    expect(root.querySelector('.parts')).not.toBeNull();
    expect(canvas.hasAttribute('aria-hidden')).toBe(false);
    root.querySelector<HTMLButtonElement>('.fork-way')!.click();
    await inside(root);

    expect(root.querySelector('.stage')?.hasAttribute('data-inside')).toBe(true);
    // One body model, in the canvas it was already in. It is not asked for again, and the dose does not travel again.
    expect(GlassScene.create).toHaveBeenCalledTimes(1);
    expect(root.querySelector('.stage > .stage-canvas')).toBe(canvas);
    expect(body.goToStep).not.toHaveBeenCalled();
    expect(body.pauseJourney).toHaveBeenCalledTimes(1);
    // The camera travels in to the liver, held in the way down's picture.
    expect(looked()).toEqual(['liver', LIVER.x / FRAMING.liverFills, { within: root.querySelector('.way-picture'), ease: true, ...told }]);
    // The journey's list, hint and panel are off the stage. What is left is the way down's.
    for (const gone of ['.parts', '.parts-toggle', '.stage-hint', '.fork']) expect(root.querySelector(gone), gone).toBeNull();
    expect(root.querySelectorAll('.journey')).toHaveLength(1);
    expect(root.querySelectorAll('.stage-credit')).toHaveLength(1);
    expect(text(root, 'h2')).toBe(liver.title);
    // The picture is described by the way down now, stop by stop, so the journey's description of it is put away.
    expect(canvas.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.way-picture')?.getAttribute('aria-label')).toBe('Body model: The liver.');
    // The button that was pressed has left the page. The focus is on the words that took its place, which a screen reader then starts from.
    const panel = root.querySelector<HTMLElement>('.way .journey')!;
    expect(document.activeElement).toBe(panel);
    expect(panel.tabIndex).toBe(-1);
    // The viewer is asked for now, and not before.
    expect(mountPocket).toHaveBeenCalledTimes(1);
  });

  it('asks for the molecule viewer only once the camera has come to rest on the liver', async () => {
    const root = await atTheFork();
    // The camera is on its way: the model has been asked for the liver, and has not yet said that it is there.
    let arrive: (() => void) | undefined;
    body.lookInto.mockImplementation((_id, _span, options) => void (arrive ??= options?.arrived));
    root.querySelector<HTMLButtonElement>('.fork-way')!.click();
    await inside(root, { pocket: 'loading' });
    expect(looked().slice(0, 2)).toEqual(['liver', LIVER.x / FRAMING.liverFills]);
    // Long enough for a viewer asked for at the press to have been started.
    await new Promise((later) => setTimeout(later, 20));
    expect(mountPocket).not.toHaveBeenCalled();
    arrive!();
    await inside(root);
    expect(mountPocket).toHaveBeenCalledTimes(1);
  });

  it('does not keep the viewer from a reader who goes on before the camera has arrived', async () => {
    landAtOnce();
    const root = await atTheFork();
    body.lookInto.mockImplementation(() => {});
    root.querySelector<HTMLButtonElement>('.fork-way')!.click();
    await inside(root, { pocket: 'loading' });
    await new Promise((later) => setTimeout(later, 20));
    expect(mountPocket).not.toHaveBeenCalled();
    press(root, 'Next');
    await inside(root);
    expect(stage(root).dataset.stop).toBe('cell');
    expect(mountPocket).toHaveBeenCalledTimes(1);
  });

  it('does not wait for the camera of a body model that has been lost, or when it is opened by its address', async () => {
    const root = await atTheFork();
    body.lookInto.mockImplementation(() => {});
    root.querySelector<HTMLButtonElement>('.fork-way')!.click();
    await inside(root, { pocket: 'loading' });
    vi.mocked(GlassScene.create).mockRejectedValue(new Error('no WebGL'));
    given.onLost?.('webgpu');
    await inside(root, { body: 'unavailable' });
    expect(mountPocket).toHaveBeenCalledTimes(1);

    // By the address no camera travels: the viewer starts as soon as the body is in.
    unmount?.();
    document.body.innerHTML = '';
    vi.mocked(mountPocket).mockClear();
    vi.mocked(GlassScene.create).mockImplementation(async (_host, options) => {
      given = options ?? {};
      return body as never;
    });
    await open();
    expect(looked()[2].ease).toBe(false);
    expect(mountPocket).toHaveBeenCalledTimes(1);
  });

  it('lets go of an organ the reader had selected, so that nothing is faded on the way in', async () => {
    const root = await atTheFork();
    given.onSelect?.('liver');
    root.querySelector<HTMLButtonElement>('.fork-way')!.click();
    await inside(root);
    expect(body.select).toHaveBeenCalledWith(null);
    expect(body.select.mock.invocationCallOrder[0]).toBeLessThan(body.lookInto.mock.invocationCallOrder[0]);
  });

  it('puts the organ list away on the way in, so that it is not out when the reader comes back', async () => {
    const root = await atTheFork();
    root.querySelector<HTMLButtonElement>('.parts-toggle')!.click();
    expect(root.querySelector('.parts')?.hasAttribute('data-open')).toBe(true);
    // From the keyboard the button can be pressed with the list still out.
    root.querySelector<HTMLButtonElement>('.fork-way')!.click();
    await inside(root);
    key('Escape');
    expect(root.querySelector('.parts')).not.toBeNull();
    expect(root.querySelector('.parts')?.hasAttribute('data-open')).toBe(false);
  });

  it('opens on the liver from the fork, whatever stop the address names', async () => {
    const root = await fromTheFork('?at=2');
    expect(stage(root).dataset.stop).toBe('liver');
    expect(layers(root).map((layer) => layer.shows)).toEqual([1, 0, 0, 0]);
  });

  it('comes back to the fork by the button over the picture, and gives the body model back to the journey', async () => {
    const root = await fromTheFork();
    const back = root.querySelector<HTMLButtonElement>('.way-leave')!;
    // Named for the step it goes back to, in the data file's words.
    expect(back.textContent).toBe(FORK.title);
    expect(back.getAttribute('aria-label')).toBe(`Back to the journey: step ${FORK.step}, ${FORK.title}`);
    back.click();

    expect(root.querySelector('.way')).toBeNull();
    expect(root.querySelector('.stage')?.hasAttribute('data-inside')).toBe(false);
    expect(text(root, '.journey h2')).toBe(FORK.title);
    expect(root.querySelector('.parts')).not.toBeNull();
    // The liver was all that was on screen, so the camera travels back to the journey's view.
    expect(looked()).toEqual([null, 0, { ease: true }]);
    expect(body.rest).toHaveBeenLastCalledWith(false);
    const canvas = root.querySelector<HTMLElement>('.stage > .stage-canvas')!;
    expect([canvas.style.opacity, canvas.style.visibility, canvas.hasAttribute('aria-hidden')]).toEqual(['1', 'visible', false]);
    // The viewer is given back, and the body model is kept.
    expect(pocket.dispose).toHaveBeenCalledTimes(1);
    expect(unwatch).toHaveBeenCalledTimes(1);
    expect(body.dispose).not.toHaveBeenCalled();
    // The reader is told where they are, and the focus is on the button that led down.
    expect(text(root, '[aria-live]')).toBe(`Back on the journey. Step ${FORK.step} of ${CODEINE.route.length}. ${FORK.title}. ${FORK.caption}`);
    expect(document.activeElement).toBe(root.querySelector('.fork-way'));
  });

  it('goes down by either button, and comes back with the focus on the one that was pressed', async () => {
    const root = await atTheFork();
    const down = async (by: string) => {
      root.querySelector<HTMLButtonElement>(by)!.click();
      await inside(root);
    };
    await down('.journey-way');
    // The same way down as by the figure's button: the journey is paused, and the camera travels in to the liver.
    expect(stage(root).dataset.stop).toBe('liver');
    expect(body.pauseJourney).toHaveBeenCalledTimes(1);
    expect(looked()).toEqual(['liver', LIVER.x / FRAMING.liverFills, { within: root.querySelector('.way-picture'), ease: true, ...told }]);
    expect(root.querySelector('.journey-way')).toBeNull();
    key('Escape');
    expect(document.activeElement).toBe(root.querySelector('.journey-way'));
    // Each time, the one that was pressed that time.
    await down('.fork-way');
    key('Escape');
    expect(document.activeElement).toBe(root.querySelector('.fork-way'));
    await down('.journey-way');
    root.querySelector<HTMLButtonElement>('.way-leave')!.click();
    expect(document.activeElement).toBe(root.querySelector('.journey-way'));
  });

  it('comes back on Escape from any stop, and brings the body model back at once if it was not on screen', async () => {
    landAtOnce();
    const root = await fromTheFork();
    press(root, 'Next');
    press(root, 'Next');
    expect(body.rest).toHaveBeenLastCalledWith(true);
    expect(layers(root)[0].visible).toBe(false);
    // From a focused button too: Escape is not one of a button's own keys.
    key('Escape', root.querySelector('.journey-controls button')!);
    expect(root.querySelector('.way')).toBeNull();
    expect(looked()).toEqual([null, 0, { ease: false }]);
    expect(body.rest).toHaveBeenLastCalledWith(false);
    expect(layers(root)[0]).toEqual({ shows: 1, visible: true });
    // And down again, as often as the reader likes: the viewer is asked for afresh.
    root.querySelector<HTMLButtonElement>('.fork-way')!.click();
    await inside(root);
    expect(stage(root).dataset.stop).toBe('liver');
    expect(mountPocket).toHaveBeenCalledTimes(2);
  });

  it('has the keyboard to itself while the reader is on it, and gives it back with the journey', async () => {
    landAtOnce();
    const root = await fromTheFork();
    key('ArrowRight');
    expect(stage(root).dataset.stop).toBe('cell');
    key(' ');
    // The journey behind it neither stepped nor played.
    expect(body.goToStep).not.toHaveBeenCalled();
    expect(body.playJourney).not.toHaveBeenCalled();
    key('Escape');
    // Escape went back, and did not also reset the journey's view.
    expect(body.select).not.toHaveBeenCalled();
    key('ArrowRight');
    expect(body.goToStep).toHaveBeenCalledWith(FORK.step + 1);
    key(' ');
    expect(body.playJourney).toHaveBeenCalledTimes(1);
  });

  it('fades the journey’s own canvas as the cell comes in over it', async () => {
    // Half-way through the hand-over from the body model to the cell's drawing.
    const { from, to } = COURSE.handovers[0];
    const root = await open(`?descent&at=${whereWide(0, Math.sqrt(from * to))}`);
    const [model, cellLayer] = layers(root);
    expect(model.visible && cellLayer.visible).toBe(true);
    expect(model.shows).toBeCloseTo(0.5, 6);
    expect(model.shows + cellLayer.shows).toBeCloseTo(1, 9);
    // Both are at one width: the body is asked for the width the cell is drawn to.
    expect(looked()[1]).toBeCloseTo(Math.sqrt(from * to), 12);
    expect((windowOf(root, 'cell').height * 1e-6) / Math.sqrt(from * to)).toBeCloseTo(1, 6);
  });

  it('opens at the fork when it is opened by the address, and going back leaves the journey there with a clean address', async () => {
    const root = await open('?descent&at=1&renderer=webgl2');
    expect(body.goToStep).toHaveBeenCalledWith(FORK.step);
    given.onJourney?.({ step: FORK.step, playing: false, arrived: true, ended: false, reducedMotion: false });
    // By the address nothing takes the focus from where the browser put it.
    expect(document.activeElement).toBe(document.body);
    key('Escape');
    expect(window.location.search).toBe('?renderer=webgl2');
    expect(text(root, '.journey h2')).toBe(FORK.title);
    // Down again from the fork starts at the liver, whatever the address once asked for.
    root.querySelector<HTMLButtonElement>('.fork-way')!.click();
    await inside(root);
    expect(stage(root).dataset.stop).toBe('liver');
    expect(window.location.search).toBe('?renderer=webgl2');
  });

  it('holds the liver again in a new body model if the first is lost on the way', async () => {
    const root = await open();
    const second = { ...body, goToStep: vi.fn(), lookInto: vi.fn(), rest: vi.fn(), dispose: vi.fn() };
    vi.mocked(GlassScene.create).mockImplementationOnce(async (_host, options) => {
      given = options ?? {};
      return second as never;
    });
    given.onLost?.('webgpu');
    expect(body.dispose).toHaveBeenCalledTimes(1);
    expect(stage(root).dataset.body).toBe('loading');
    await vi.waitFor(() => expect(second.lookInto).toHaveBeenCalled());
    expect(second.goToStep).toHaveBeenCalledWith(FORK.step);
    expect(second.lookInto.mock.calls.at(-1)!.slice(0, 2)).toEqual(['liver', LIVER.x / FRAMING.liverFills]);
    expect(stage(root).dataset.body).toBe('ready');
    // The crystal's viewer was not lost, and is not asked for again.
    expect(mountPocket).toHaveBeenCalledTimes(1);
  });
});

describe('the way down by keyboard and on a phone', () => {
  it('lets the keyboard turn the crystal once the picture is at rest on it', async () => {
    landAtOnce();
    const root = await open('?descent&at=3');
    const handle = root.querySelector<HTMLElement>('.way-turn')!;
    // It can be reached with Tab, and says what the keys do.
    expect(handle.tabIndex).toBe(0);
    expect(handle.getAttribute('role')).toBe('group');
    expect(handle.getAttribute('aria-label')).toBe('The molecule, to turn');
    expect(handle.getAttribute('aria-describedby')).toBe('way-keys');
    expect(text(root, '#way-keys')).toMatch(/arrow keys turn the molecule/);
    const step = Math.PI / 18;
    for (const [name, turned] of [
      ['ArrowRight', [step, 0]],
      ['ArrowLeft', [-step, 0]],
      ['ArrowUp', [0, step]],
      ['ArrowDown', [0, -step]],
    ] as const) {
      // Each key is used up, so the page does not scroll as well.
      expect(key(name, handle), name).toBe(false);
      expect(pocket.turn).toHaveBeenLastCalledWith(...turned);
    }
    // The arrows turned the molecule and did not also leave the stop.
    expect(stage(root).dataset.stop).toBe('pocket');
    key('+', handle);
    expect(pocket.stand).toHaveBeenLastCalledWith(1 / 1.2);
    key('-', handle);
    expect(pocket.stand).toHaveBeenLastCalledWith(1.2);
    // The plus sign is on the equals key, and nobody should need Shift to come nearer.
    key('=', handle);
    expect(pocket.stand).toHaveBeenLastCalledWith(1 / 1.2);
    expect(pocket.stand).toHaveBeenCalledTimes(3);
    for (const name of ['0', 'Home']) {
      pocket.lookAt.mockClear();
      key(name, handle);
      expect(pocket.lookAt, name).toHaveBeenCalledTimes(1);
      expect(pocket.lookAt.mock.calls[0][0]).toBeCloseTo(closeup.scene.span_angstrom, 9);
      expect(pocket.lookAt.mock.calls[0][1]).toBe(1);
    }
    // Any other key is left alone.
    expect(key('a', handle)).toBe(true);
    expect(pocket.turn).toHaveBeenCalledTimes(4);
    // The crystal's keys are its own only while the picture has the focus: from anywhere else the arrows go from stop to stop.
    key('ArrowLeft');
    expect(stage(root).dataset.stop).toBe('membrane');
    expect(pocket.turn).toHaveBeenCalledTimes(4);
    key('ArrowRight');
    expect(stage(root).dataset.stop).toBe('pocket');

    // Away from the crystal there is nothing to turn, and the note says what it said before.
    press(root, 'Back');
    expect(root.querySelector('.way-turn')).toBeNull();
    expect(root.querySelector('#way-keys')).toBeNull();
    expect(text(root, '.journey-pace')).toMatch(/arrow keys go from stop to stop/);
  });

  it('has nothing to turn until the crystal is there', async () => {
    vi.mocked(mountPocket).mockReturnValue(new Promise(() => {}));
    const root = await open('?descent&at=3', { pocket: 'loading' });
    expect(root.querySelector('.way-turn')).toBeNull();
    expect(root.querySelector('#way-keys')).toBeNull();
  });

  it('keeps what in a drawing is to scale behind the journey’s Notes button for the phone sheet, closed at every new stop', async () => {
    landAtOnce();
    const root = await open();
    const panel = root.querySelector<HTMLElement>('.way .journey')!;
    const toggle = () => root.querySelector<HTMLButtonElement>('.journey-toggle');
    // The liver's stop has no extra matter, so it has no button.
    expect(toggle()).toBeNull();
    press(root, 'Next');
    expect(toggle()?.textContent).toBe('Notes');
    expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
    // The button says what it opens, and what it opens holds the line.
    const extra = root.querySelector(`#${toggle()?.getAttribute('aria-controls')}`)!;
    expect(extra.classList.contains('journey-extra')).toBe(true);
    expect(extra.querySelector('.way-to-scale')?.textContent).toBe(cell.to_scale);
    expect(panel.hasAttribute('data-open')).toBe(false);
    toggle()!.click();
    expect(panel.hasAttribute('data-open')).toBe(true);
    expect(toggle()?.textContent).toBe('Hide notes');
    expect(toggle()?.getAttribute('aria-expanded')).toBe('true');
    // The next stop starts closed, whatever the reader did at this one.
    press(root, 'Next');
    expect(panel.hasAttribute('data-open')).toBe(false);
    expect(toggle()?.textContent).toBe('Notes');
    press(root, 'Next');
    // The pocket's label is not extra matter: it is always with the picture, and there is nothing to open.
    expect(toggle()).toBeNull();
    expect(text(root, '.pocket-label')).toBe(closeup.honesty_label);
  });
});

describe('the way down in the app', () => {
  it('gives both pictures back when the app is closed', async () => {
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

  it('is where the app opens at ?descent, in the journey’s place, and the close-up alone at ?pocket', async () => {
    const root = await open();
    expect(root.querySelector('.stage')?.hasAttribute('data-inside')).toBe(true);
    expect(root.querySelector('.pocket')).toBeNull();
    // The journey's own list and panel are off the stage, and there is one panel of words, the way down's.
    expect(root.querySelector('.parts')).toBeNull();
    expect(root.querySelector('.parts-toggle')).toBeNull();
    expect(root.querySelectorAll('.journey')).toHaveLength(1);
    expect(root.querySelector('.journey')?.getAttribute('aria-label')).toBe('The way down');
    expect(text(root, 'h1')).toBe('Drug Metabolism Atlas');
    unmount!();
    root.remove();
    const alone = show('?pocket');
    expect(alone.querySelector('.way')).toBeNull();
    expect(alone.querySelector('.stage[data-inside]')).toBeNull();
    expect(alone.querySelector('.pocket')).not.toBeNull();
  });
});
