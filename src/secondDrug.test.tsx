import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { JSX } from 'solid-js';
import { render } from 'solid-js/web';
import PocketView from './closeup/PocketView';
import { mountPocket } from './closeup/PocketScene';
import { CODEINE, CODEINE_PATH } from './journey/codeine';
import type { Journey } from './journey/journey';
import type { JourneyPath } from './journey/path';
import { CODEINES_NAMES, STAND_IN, STAND_IN_PATH, renamed, respoken } from './journey/standIn';
import { validateJourney } from './journey/validate';
import { GlassScene, type GlassSceneOptions, type PartSummary } from './scene/GlassScene';
import SceneView from './scene/SceneView';

// The views are handed the journey they show. Here they are handed two, one after the other: codeine, and a stand-in
// that is codeine with every name changed. Whatever the page says of the stand-in has to be what it says of codeine
// with the names changed, in every state a reader can reach. A view that kept a word of its own about codeine, or
// read codeine's file by itself, would say the same thing of both.
//
// jsdom has no GPU, so the body model and the molecule viewer are replaced, as in the tests of each view.
vi.mock('./scene/GlassScene', () => ({ GlassScene: { create: vi.fn() } }));
vi.mock('./closeup/PocketScene', () => ({ mountPocket: vi.fn() }));

const partIds = (
  JSON.parse(readFileSync(resolve(__dirname, '../pipeline/anatomy_parts.json'), 'utf8')) as { groups: { id: string }[] }
).groups.map((group) => group.id);

// The body model names its own parts, and those names are not a journey's words. Here they are names no journey
// uses, so that "liver", wherever the page says it, is a journey's word.
const PARTS: PartSummary[] = [
  { id: 'liver', label: 'Part one', kind: 'organ', hue: '#f5c451' },
  { id: 'brain', label: 'Part two', kind: 'organ', hue: '#b8a6ff' },
];
const body = {
  backend: 'webgl2',
  bodyLoaded: Promise.resolve(PARTS),
  goToStep: vi.fn(),
  partSize: vi.fn(() => ({ x: 0.2, y: 0.15, z: 0.1 })),
  lookInto: vi.fn<(id: string | null, span?: number, options?: { arrived?: () => void }) => void>(),
  rest: vi.fn(),
  select: vi.fn(),
  highlight: vi.fn(),
  playJourney: vi.fn(),
  pauseJourney: vi.fn(),
  restartJourney: vi.fn(),
  dispose: vi.fn(),
};
const pocket = { lookAt: vi.fn(), span: vi.fn(() => 34.16), onDraw: vi.fn(() => () => {}), turn: vi.fn(), stand: vi.fn(), dispose: vi.fn() };
/** What the view gave the body model when it asked for one. */
let given: GlassSceneOptions | undefined;
let unmount: (() => void) | undefined;

beforeEach(() => {
  // Reduced motion: every picture cuts, so a state is reached as soon as it is asked for.
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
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
  for (const [side, pixels] of [
    ['clientWidth', 900],
    ['clientHeight', 600],
  ] as const) {
    vi.spyOn(HTMLElement.prototype, side, 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('way-picture') ? pixels : 0;
    });
  }
  vi.mocked(GlassScene.create).mockImplementation(async (_host, options) => {
    given = options;
    return body as never;
  });
  vi.mocked(mountPocket).mockResolvedValue(pocket as never);
  body.lookInto.mockImplementation((_id, _span, options) => options?.arrived?.());
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
  given = undefined;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function show(view: () => JSX.Element): HTMLElement {
  const root = document.createElement('div');
  document.body.append(root);
  unmount = render(view, root);
  return root;
}

/** One state of the page: what it is, and the whole of what the page holds there, words and attributes alike. */
interface Seen {
  state: string;
  page: string;
}

/**
 * Take a journey through everything the views can show of it: each step, the fork and its figure, the way down
 * stop by stop, the way back, and the close-up by itself.
 */
async function walk(journey: Journey, path: JourneyPath): Promise<Seen[]> {
  const seen: Seen[] = [];
  const root = show(() => (
    <main class="shell">
      <SceneView journey={journey} path={path} />
    </main>
  ));
  const look = (state: string) => seen.push({ state, page: root.innerHTML });
  await vi.waitFor(() => expect(root.querySelector('.parts')).not.toBeNull());
  expect(given?.journey, 'the body model is handed the journey').toBe(journey);
  expect(given?.path, 'and its path').toBe(path);

  const last = journey.route.length;
  const at = (step: number) => given!.onJourney?.({ step, playing: false, arrived: true, ended: step === last, reducedMotion: true });
  for (const { step } of journey.route) {
    at(step);
    await vi.waitFor(() => expect(root.querySelector('.journey-count')?.textContent).toContain(`Step ${step} of ${last}`));
    look(`step ${step}`);
  }

  at(journey.route.find((step) => step.fork)!.step);
  await vi.waitFor(() => expect(root.querySelector('.fork-way')).not.toBeNull());
  root.querySelector<HTMLButtonElement>('.fork-way')!.click();
  const way = () => root.querySelector<HTMLElement>('.way');
  await vi.waitFor(() => expect(way()?.dataset.pocket).toBe('ready'));
  const stops = journey.way_down.stops.length;
  for (let stop = 1; stop <= stops; stop += 1) {
    await vi.waitFor(() => expect(way()?.querySelector('.journey-count')?.textContent).toContain(`Stop ${stop} of ${stops}`));
    look(`stop ${stop}`);
    [...way()!.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Next')!.click();
  }
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await vi.waitFor(() => expect(way()).toBeNull());
  look('back at the fork');
  unmount?.();
  root.remove();

  const alone = show(() => <PocketView journey={journey} />);
  await vi.waitFor(() => expect(alone.querySelector('.pocket')?.getAttribute('data-pocket')).toBe('ready'));
  seen.push({ state: 'the close-up by itself', page: alone.innerHTML });
  return seen;
}

/** The attributes whose words a reader meets: heard, or shown on hover. In any other, a name is part of an id or an address. */
const SPOKEN = ['aria-label', 'title', 'alt'];

/** A page as it would read with the stand-in's names in codeine's place: what the stand-in's own page has to be. */
function inStandInsNames(page: string): string {
  const parsed = document.createElement('template');
  parsed.innerHTML = page;
  const nodes = document.createTreeWalker(parsed.content, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    if (node instanceof Text) node.data = respoken(node.data);
    if (!(node instanceof Element)) continue;
    for (const attribute of [...node.attributes]) {
      attribute.value = SPOKEN.includes(attribute.name) ? respoken(attribute.value) : renamed(attribute.value);
    }
  }
  return parsed.innerHTML;
}

/** What a reader meets on a page: its text, and the words of the attributes that are read out or shown. */
function readerMeets(page: string): string {
  const parsed = document.createElement('template');
  parsed.innerHTML = page;
  const spoken = [...parsed.content.querySelectorAll('*')].flatMap((element) => SPOKEN.map((name) => element.getAttribute(name) ?? ''));
  return [parsed.content.textContent ?? '', ...spoken].join('\n');
}

describe('a second drug, shown through the same views', () => {
  it('is a journey that keeps the file’s own rules, with none of codeine’s names in it', () => {
    expect(validateJourney(STAND_IN, partIds)).toEqual([]);
    expect(JSON.stringify(STAND_IN)).not.toMatch(CODEINES_NAMES);
    expect(JSON.stringify(STAND_IN_PATH)).not.toMatch(CODEINES_NAMES);
    // It is codeine's journey otherwise: the same steps through the same body, and the same number of everything.
    expect(STAND_IN.route.map((step) => step.parts)).toEqual(CODEINE.route.map((step) => step.parts));
    expect(STAND_IN.drug.name).toBe('Zetaprine');
    expect(STAND_IN.way_down.stops[0].title).toBe('The glandle');
    expect(STAND_IN.way_down.stops[0].part).toBe('liver');
  });

  it('says of the stand-in what it says of codeine, with the names changed and nothing of codeine’s left', async () => {
    const codeine = await walk(CODEINE, CODEINE_PATH);
    const standIn = await walk(STAND_IN, STAND_IN_PATH);

    // Nine steps, four stops, the way back and the close-up: the walk went everywhere, for both.
    expect(codeine.map((seen) => seen.state)).toEqual([
      ...CODEINE.route.map((step) => `step ${step.step}`),
      'stop 1',
      'stop 2',
      'stop 3',
      'stop 4',
      'back at the fork',
      'the close-up by itself',
    ]);
    expect(standIn.map((seen) => seen.state)).toEqual(codeine.map((seen) => seen.state));

    for (const [index, { state, page }] of standIn.entries()) {
      // Codeine's own page does hold its names, in every state, so the search below has something to find.
      expect(codeine[index].page, `codeine, ${state}`).toMatch(CODEINES_NAMES);
      expect(page.match(CODEINES_NAMES)?.[0], `a name of codeine’s on the stand-in’s page, ${state}`).toBeUndefined();
      expect(readerMeets(page).match(/\bliver\b/i)?.[0], `the organ at codeine’s fork on the stand-in’s page, ${state}`).toBeUndefined();
      expect(page, state).toBe(inStandInsNames(codeine[index].page));
    }
    // And the organ is spoken of on codeine's page where the walk goes: at the fork, and at the top of the way down.
    const fork = CODEINE.route.findIndex((step) => step.fork);
    expect(readerMeets(codeine[fork].page)).toMatch(/\bliver\b/);
    expect(readerMeets(codeine[CODEINE.route.length].page)).toMatch(/\bliver\b/);
  });

  it('counts and names a journey of another shape by that journey: fewer steps, an earlier fork, other titles', async () => {
    // The stand-in has codeine's shape, so a view that kept "of 9", "step 5" or a title of its own would say the same
    // of both. This one has lost its first step, and calls its fork and its way down something else.
    const route = STAND_IN.route.slice(1).map((step, index) => ({ ...step, step: index + 1, ...(step.fork ? { title: 'The split' } : {}) }));
    // Its point is another sentence, resting on one source where the stand-in's rests on two.
    const thesis = { headline: 'Most of a dose goes another way.', src: STAND_IN.thesis.src.slice(1) };
    const other: Journey = { ...STAND_IN, route, thesis, way_down: { ...STAND_IN.way_down, title: 'The way in' } };
    const paths = STAND_IN_PATH.paths.map((path) => ({
      ...path,
      legs: path.legs.filter((leg) => leg.step > 1).map((leg) => ({ ...leg, step: leg.step - 1 })),
    }));
    const seen = await walk(other, { ...STAND_IN_PATH, paths });
    const page = (state: string): DocumentFragment => {
      const parsed = document.createElement('template');
      parsed.innerHTML = seen.find((candidate) => candidate.state === state)!.page;
      return parsed.content;
    };
    const fork = route.find((step) => step.fork)!;
    expect(fork.step).toBe(CODEINE.route.find((step) => step.fork)!.step - 1);
    expect(seen.map(({ state }) => state).filter((state) => state.startsWith('step'))).toHaveLength(CODEINE.route.length - 1);

    // The first screen is this journey's first step, under this journey's point and that point's one source.
    const first = page('step 1');
    expect(first.querySelector('.journey')?.hasAttribute('data-start')).toBe(true);
    expect(first.querySelector('.journey-head h2')?.textContent).toBe(route[0].title);
    expect(first.querySelector('.journey-thesis p')?.textContent).toBe('Most of a dose goes another way.');
    expect([...first.querySelectorAll('.journey-thesis a')].map((link) => link.getAttribute('href'))).toEqual([
      STAND_IN.sources[STAND_IN.thesis.src[1]].url,
    ]);
    expect(page('step 2').querySelector('.journey')?.hasAttribute('data-start')).toBe(false);

    const atFork = page(`step ${fork.step}`);
    expect(atFork.querySelectorAll('.journey-rail button')).toHaveLength(route.length);
    expect(atFork.querySelector('.journey-count')?.textContent).toContain(`Step ${fork.step} of ${route.length}`);
    expect(atFork.querySelector('.journey-head h2')?.textContent).toBe('The split');
    expect(atFork.querySelector('.journey-way')?.textContent?.trim()).toBe('The way in');
    expect(atFork.querySelector('.fork-way-title')?.textContent).toBe('The way in');
    expect(atFork.querySelector('[aria-live]')?.textContent).toContain(`Step ${fork.step} of ${route.length}. The split.`);

    const down = page('stop 1');
    expect(down.querySelector('.way-leave')?.getAttribute('aria-label')).toBe(`Back to the journey: step ${fork.step}, The split`);
    expect(down.querySelector('.way-leave')?.textContent?.trim()).toBe('The split');
    expect(down.querySelector('.way .journey')?.getAttribute('aria-label')).toBe('The way in');
    expect(down.querySelector('[aria-live]')?.textContent).toMatch(/^The way in\. Stop 1 of 4\. /);

    expect(page('back at the fork').querySelector('[aria-live]')?.textContent).toContain(`Back on the journey. Step ${fork.step} of ${route.length}. The split.`);
  });

  it('asks the molecule viewer for the scene of the journey it was handed', async () => {
    await walk(STAND_IN, STAND_IN_PATH);
    const asked = vi.mocked(mountPocket).mock.calls.map(([, sceneUrl]) => sceneUrl);
    // Once on the way down and once for the close-up by itself.
    expect(asked).toEqual([STAND_IN.enzyme_closeup.scene.url, STAND_IN.enzyme_closeup.scene.url]);
    expect(STAND_IN.enzyme_closeup.scene.url).toBe('/structures/enz9x9-9zzz.mvsj');
  });
});
