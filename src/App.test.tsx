import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
import { CODEINE, CODEINE_PATH } from './journey/codeine';
import type { GlassSceneOptions, JourneyState, PartSummary } from './scene/GlassScene';

// jsdom has no GPU, so the three.js scene is replaced with a stub whose
// create() never settles: the shell stays in its loading state. mount()
// swaps in a scene whose body has loaded.
const dispose = vi.fn();
const select = vi.fn();
const highlight = vi.fn();
const pauseJourney = vi.fn();
const goToStep = vi.fn();
const playJourney = vi.fn();
const restartJourney = vi.fn();
const SCENE = { dispose, select, highlight, pauseJourney, goToStep, playJourney, restartJourney };
const PARTS: PartSummary[] = [
  { id: 'brain', label: 'Brain', kind: 'organ', hue: '#b8a6ff' },
  { id: 'liver', label: 'Liver', kind: 'organ', hue: '#f5c451' },
  { id: 'hepatic_portal_vein', label: 'Hepatic portal vein', kind: 'vessel', hue: '#c9d3e0' },
];

vi.mock('./scene/GlassScene', () => ({
  GlassScene: {
    create: vi.fn(() => new Promise(() => {})),
  },
}));

let unmount: (() => void) | undefined;

afterEach(() => {
  unmount?.();
  unmount = undefined;
  document.body.innerHTML = '';
  for (const mock of Object.values(SCENE)) mock.mockClear();
});

/** Render the app into a root of its own. */
function show(): HTMLElement {
  const root = document.createElement('div');
  document.body.append(root);
  unmount = render(() => <App />, root);
  return root;
}

/** Mount the app over a scene stub whose body has loaded; returns the root and the callbacks the app gave the scene. */
async function mount() {
  const { GlassScene } = await import('./scene/GlassScene');
  let options!: GlassSceneOptions;
  vi.mocked(GlassScene.create).mockImplementationOnce(async (_host, given) => {
    options = given;
    return { backend: 'webgl2', bodyLoaded: Promise.resolve(PARTS), ...SCENE } as never;
  });
  const root = show();
  await vi.waitFor(() => expect(root.querySelector('.parts')).not.toBeNull());
  return { root, options };
}

describe('app shell', () => {
  const button = (root: HTMLElement, label: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('.parts button')].find((b) => b.textContent === label)!;

  it('renders the title, tagline and 3D stage', () => {
    const root = show();

    expect(root.querySelector('h1')?.textContent).toBe('Drug Metabolism Atlas');
    expect(root.textContent).toContain('Where drugs go, and what happens when they get there.');
    const stage = root.querySelector('.stage');
    expect(stage).not.toBeNull();
    expect(stage?.getAttribute('data-renderer')).toBe('loading');
  });

  it('shows download progress, then an error if the body fails to load', async () => {
    const { GlassScene } = await import('./scene/GlassScene');
    let fail!: (error: Error) => void;
    vi.mocked(GlassScene.create).mockImplementationOnce(async (_host, options) => {
      options?.onBodyProgress?.(0.42);
      const bodyLoaded = new Promise<never>((_, reject) => (fail = reject));
      return { backend: 'webgl2', bodyLoaded, dispose } as never;
    });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    const root = show();

    await vi.waitFor(() => expect(root.querySelector('.stage-note')?.textContent).toBe('Loading anatomy… 42%'));
    fail(new Error('404'));
    await vi.waitFor(() => expect(root.querySelector('.stage')?.getAttribute('data-body')).toBe('failed'));
    expect(root.querySelector('[role="alert"]')?.textContent).toContain("didn't load");
    consoleError.mockRestore();
  });

  it('disposes the 3D scene when the app unmounts', async () => {
    const { GlassScene } = await import('./scene/GlassScene');
    vi.mocked(GlassScene.create).mockResolvedValueOnce({ backend: 'webgl2', bodyLoaded: Promise.resolve(PARTS), dispose } as never);

    const root = show();

    await vi.waitFor(() => expect(root.querySelector('.stage')?.getAttribute('data-renderer')).toBe('webgl2'));
    expect(root.querySelector('.stage-tag')?.textContent).toBe('WebGL 2');
    await vi.waitFor(() => expect(root.querySelector('.stage')?.getAttribute('data-body')).toBe('ready'));
    expect(root.querySelector('.stage-note')).toBeNull();

    unmount?.();
    unmount = undefined;
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('hands the body model the one journey the atlas holds, and the path drawn for it', async () => {
    const { options } = await mount();
    expect(options.journey).toBe(CODEINE);
    expect(options.path).toBe(CODEINE_PATH);
  });

  it('lists the organs, then the vessels, once the body is in', async () => {
    const { root } = await mount();
    const headings = [...root.querySelectorAll('.parts h2')].map((h) => h.textContent);
    expect(headings).toEqual(['Organs', 'Vessels']);
    const labels = [...root.querySelectorAll('.parts li button')].map((b) => b.textContent);
    expect(labels).toEqual(['Brain', 'Liver', 'Hepatic portal vein']);
    expect(root.querySelector('.stage-canvas')?.getAttribute('role')).toBe('img');
  });

  it('selects from the list and mirrors a selection made on the canvas', async () => {
    const { root, options } = await mount();
    button(root, 'Liver').click();
    expect(select).toHaveBeenLastCalledWith('liver');

    options.onSelect?.('liver'); // the scene confirms
    await vi.waitFor(() => expect(button(root, 'Liver').getAttribute('aria-pressed')).toBe('true'));
    expect(button(root, 'Brain').getAttribute('aria-pressed')).toBe('false');
    expect(root.querySelector('[aria-live]')?.textContent).toBe('Liver selected. Press Escape to reset the view.');

    button(root, 'Liver').click(); // pressing it again goes home
    expect(select).toHaveBeenLastCalledWith(null);
    options.onSelect?.(null);
    await vi.waitFor(() => expect(button(root, 'Liver').getAttribute('aria-pressed')).toBe('false'));
    expect(root.querySelector('[aria-live]')?.textContent).toBe('View reset.');
  });

  it('resets the view on Escape and from the reset button', async () => {
    const { root } = await mount();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(select).toHaveBeenLastCalledWith(null);
    select.mockClear();
    button(root, 'Reset view').click();
    expect(select).toHaveBeenCalledWith(null);
  });

  it('puts the list behind a button that names the part selected, for a phone', async () => {
    const { root, options } = await mount();
    const toggle = root.querySelector<HTMLButtonElement>('.parts-toggle')!;
    const list = root.querySelector<HTMLElement>('.parts')!;
    expect(toggle.textContent).toBe('Organs');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    // The button says what it opens, and comes just before it, so Tab goes from one into the other.
    expect(toggle.getAttribute('aria-controls')).toBe(list.id);
    expect(toggle.nextElementSibling).toBe(list);
    expect(list.hasAttribute('data-open')).toBe(false);

    toggle.click();
    expect(list.hasAttribute('data-open')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    // Picking a part puts the list away, and focus goes back to the button rather than nowhere.
    button(root, 'Liver').click();
    options.onSelect?.('liver');
    expect(list.hasAttribute('data-open')).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
    expect(toggle.textContent).toBe('Liver');
    expect(toggle.getAttribute('aria-label')).toBe('Organs and vessels. Liver selected.');

    options.onSelect?.(null);
    expect(toggle.textContent).toBe('Organs');
    expect(toggle.getAttribute('aria-label')).toBe('Organs and vessels');

    // Reset view puts the list away even when the view is already home and the scene has nothing to say.
    toggle.click();
    button(root, 'Reset view').click();
    expect(select).toHaveBeenLastCalledWith(null);
    expect(list.hasAttribute('data-open')).toBe(false);
    expect(document.activeElement).toBe(toggle);
  });

  it('puts the open list away on Escape or a press anywhere else, as a menu would', async () => {
    const { root, options } = await mount();
    const toggle = root.querySelector<HTMLButtonElement>('.parts-toggle')!;
    const list = root.querySelector<HTMLElement>('.parts')!;
    options.onSelect?.('liver');
    select.mockClear();

    toggle.click();
    button(root, 'Brain').focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(list.hasAttribute('data-open')).toBe(false);
    // Focus was on an entry that is no longer on screen, so it goes back to the button.
    expect(document.activeElement).toBe(toggle);
    // The first Escape closed the list and left the liver selected; the second resets the view.
    expect(select).not.toHaveBeenCalled();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(select).toHaveBeenLastCalledWith(null);

    // A press inside the list is how a part is picked, so it leaves the list out.
    toggle.click();
    button(root, 'Brain').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(list.hasAttribute('data-open')).toBe(true);
    for (const elsewhere of ['.stage-canvas', '.stage-credit']) {
      if (!list.hasAttribute('data-open')) toggle.click();
      root.querySelector(elsewhere)?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(list.hasAttribute('data-open'), elsewhere).toBe(false);
    }
  });

  it('lights a part while its list entry is hovered or focused', async () => {
    const { root } = await mount();
    const brain = button(root, 'Brain');
    brain.dispatchEvent(new Event('pointerenter'));
    expect(highlight).toHaveBeenLastCalledWith('brain');
    brain.dispatchEvent(new Event('pointerleave'));
    expect(highlight).toHaveBeenLastCalledWith(null);
    brain.focus();
    expect(highlight).toHaveBeenLastCalledWith('brain');
    brain.blur();
    expect(highlight).toHaveBeenLastCalledWith(null);
  });

  it('names the part under the pointer', async () => {
    const { root, options } = await mount();
    expect(root.querySelector('.stage-tip')).toBeNull();
    options.onHover?.('hepatic_portal_vein');
    await vi.waitFor(() => expect(root.querySelector('.stage-tip')?.textContent).toBe('Hepatic portal vein'));
    expect(root.querySelector('.parts button.is-hovered')?.textContent).toBe('Hepatic portal vein');
    options.onHover?.(null);
    await vi.waitFor(() => expect(root.querySelector('.stage-tip')).toBeNull());
  });

  it('shows frame stats only when the URL asks for them', async () => {
    const plain = await mount();
    expect(plain.options.onStats).toBeUndefined();
    unmount?.();
    document.body.innerHTML = '';

    window.history.replaceState(null, '', '/?stats');
    try {
      const { root, options } = await mount();
      expect(root.querySelector('.stage-stats')).toBeNull();
      options.onStats?.({ fps: 59.6, frameMs: 16.78, worstMs: 21.04, drawn: 30, drawCalls: 19, triangles: 560_424, firstBodyFrameMs: 1423 });
      await vi.waitFor(() =>
        expect(root.querySelector('.stage-stats')?.textContent).toBe(
          '60 fps  16.8 ms (worst 21.0)  30 drawn\n19 draw calls  560k triangles\nfirst body frame 1.42 s',
        ),
      );
      // A body at rest is not drawn again, and the overlay says so.
      options.onStats?.({ fps: 60, frameMs: 16.67, worstMs: 16.9, drawn: 0, drawCalls: 19, triangles: 560_424, firstBodyFrameMs: 1423 });
      await vi.waitFor(() => expect(root.querySelector('.stage-stats')?.textContent).toContain('60 fps  16.7 ms (worst 16.9)  0 drawn\n'));
      expect(root.querySelector('.parts [data-part="liver"]')?.textContent).toBe('Liver');
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('credits the anatomy under CC BY 4.0, with links to the source, licence and changes', async () => {
    const { root } = await mount();
    const credit = root.querySelector('.stage-credit');
    expect(credit?.textContent).toBe('Anatomy: BodyParts3D, © DBCLS, CC BY 4.0 · adapted');
    const links = [...(credit?.querySelectorAll('a') ?? [])].map((a) => [a.textContent, a.getAttribute('href')]);
    expect(links).toEqual([
      ['BodyParts3D', 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html'],
      ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
      ['adapted', '/anatomy/LICENSE'],
    ]);
    expect(credit?.querySelector('abbr')?.getAttribute('title')).toBe('The Database Center for Life Science');
  });
});

describe('the fork, on screen', () => {
  /** Mount the app and tell it the journey has reached a step. */
  async function atStep(step: number) {
    const { root, options } = await mount();
    options.onJourney?.({ step, playing: true, arrived: true, ended: false, reducedMotion: false });
    await vi.waitFor(() => expect(root.querySelector('.journey h2')).not.toBeNull());
    return root;
  }

  it('shows the bar only on the step where the dose splits', async () => {
    const liver = await atStep(5);
    expect(liver.querySelector('.journey h2')?.textContent).toBe('The fork');
    expect(liver.querySelector('.fork-bar')).not.toBeNull();
    unmount?.();
    document.body.innerHTML = '';
    const stomach = await atStep(2);
    expect(stomach.querySelector('.fork-bar')).toBeNull();
  });

  it('draws every branch to its share, and the branch that matters in coral', async () => {
    const root = await atStep(5);
    const bands = [...root.querySelectorAll<HTMLElement>('.fork-band')];
    expect(bands.map((band) => band.dataset.band)).toEqual([
      'morphine',
      'codeine_6_glucuronide',
      'norcodeine',
      'remainder',
    ]);
    // The widths are the shares: 10, 60, 10 and the 20 left unaccounted for.
    expect(bands.map((band) => band.style.flexGrow)).toEqual(['10', '60', '10', '20']);
    const morphine = bands[0];
    // The stylesheet paints the highlighted band coral; e2e/journey.spec.ts checks the colour in a real browser.
    expect(bands.map((band) => band.dataset.display)).toEqual(['highlight', 'grey', 'grey', 'grey_unaccounted']);
    // Morphine's band is a sliver next to the one that does nothing.
    expect(Number(bands[1].style.flexGrow)).toBeGreaterThan(Number(morphine.style.flexGrow) * 5);
  });

  it('hatches the uncertain tail of a range and nothing else', async () => {
    const root = await atStep(5);
    const hatched = [...root.querySelectorAll<HTMLElement>('.fork-band')].filter((band) =>
      band.querySelector('.fork-unsure'),
    );
    expect(hatched.map((band) => band.dataset.band)).toEqual(['morphine', 'norcodeine', 'remainder']);
    // 5 to 10%: certain up to half the band's width, hatched above it.
    expect(root.querySelector<HTMLElement>('[data-band="morphine"] .fork-unsure')?.style.left).toBe('50%');
    // Nothing is accounted for in the last band, so all of it is hatched.
    expect(root.querySelector<HTMLElement>('[data-band="remainder"] .fork-unsure')?.style.left).toBe('0%');
  });

  it('puts no number on the share nobody has accounted for, and says why', async () => {
    const root = await atStep(5);
    const rows = [...root.querySelectorAll('.fork-keys li')];
    expect(rows).toHaveLength(4);
    const rest = rows[3];
    expect(rest.querySelector('.fork-product')?.textContent).toBe('The rest of the dose');
    expect(rest.querySelector('.fork-share')?.textContent).not.toMatch(/\d/);
    expect(rest.querySelector('.fork-enzyme')).toBeNull();
    expect(root.querySelector('.fork-figure > figcaption')?.textContent).toContain('do not sum to 100%');
    // It says what is known to be in it: codeine that is never changed, and the gap between two sources.
    expect(rest.textContent).toContain('leaves by the kidneys unchanged');
    expect(rest.textContent).toContain("FDA label's higher figure");
    // The hatching means one thing, and the panel says what. It also says whose dose
    // the bar describes, in the data file's own sourced words.
    const legend = root.querySelector('.fork-legend')?.textContent;
    expect(legend).toContain('do not pin down');
    expect(legend).toContain(CODEINE.fork.applies_to);
    expect(CODEINE.fork.applies_to).toMatch(/not one person's dose/);
  });

  it('names the enzyme behind each sourced branch', async () => {
    const root = await atStep(5);
    const enzymes = [...root.querySelectorAll('.fork-keys .fork-enzyme')].map((span) => span.textContent);
    expect(enzymes).toEqual([
      'CYP2D6 · O-demethylation',
      // Codeine is glucuronidated about equally well by both, so both are named.
      'UGT2B7 and UGT2B4 · Glucuronidation',
      'CYP3A4 · N-demethylation',
    ]);
    // Blocking the N-demethylation branch makes more morphine, and the branch says so.
    const rows = [...root.querySelectorAll('.fork-keys li')];
    expect(rows[2].querySelector('.fork-why')?.textContent).toContain('block CYP3A4');
    // The two sources disagree on the largest branch, and it says so rather than picking one quietly.
    expect(rows[1].querySelector('.fork-why')?.textContent).toMatch(/about 60%.*70 to 80%/);
  });

  it('says morphine is metabolised further, so the fork is not the end', async () => {
    const root = await atStep(5);
    const after = root.querySelector('.fork-after')?.textContent ?? '';
    expect(after).toContain('morphine-6-glucuronide');
    expect(after).toContain('morphine-3-glucuronide');
  });

  it('draws codeine and morphine side by side, in that order', async () => {
    const root = await atStep(5);
    const shots = [...root.querySelectorAll<HTMLImageElement>('.fork-change img')];
    expect(shots.map((image) => new URL(image.src).pathname)).toEqual([
      '/structures/codeine.svg',
      '/structures/morphine.svg',
    ]);
    // The alt text carries the molecule and its formula, for anyone who can't see the drawing.
    expect(shots[0].alt).toContain('Codeine');
    expect(shots[0].alt).toContain('C18H21NO3');
    expect(shots[1].alt).toContain('C17H19NO3');
    for (const image of shots) expect(image.alt).toContain('marked');
    // Between them an arrow, and under them what makes the change and what it is called.
    expect(root.querySelector('.fork-arrow')?.getAttribute('aria-hidden')).toBe('true');
    const reaction = root.querySelector('.fork-reaction')?.textContent ?? '';
    expect(reaction).toContain('CYP2D6');
    expect(reaction).toContain('O-demethylation');
    expect(root.querySelector('.fork-change-words')?.textContent).toContain('methyl group');
    // And the structures are credited to where they came from.
    const links = [...root.querySelectorAll<HTMLAnchorElement>('.journey-sources a')];
    expect(links.map((link) => link.textContent).join(' ')).toContain('ChEBI');
  });

  it('keeps CYP2D6 as an aside beside the bar, not a branch of it', async () => {
    const root = await atStep(5);
    const aside = root.querySelector('.fork-variation');
    expect(aside?.querySelector('h3')?.textContent).toBe('CYP2D6');
    expect(aside?.textContent).toContain('Poor metaboliser');
    expect(aside?.textContent).toContain('Ultrarapid metaboliser');
    // The commonest group is neither, and the aside says so before naming the extremes.
    expect(aside?.querySelector('.fork-typical')?.textContent).toMatch(/Normal metabolisers are the commonest group/);
    // The warning for children is the label's own, with its ages.
    expect(aside?.textContent).toContain('children under 12');
    // It sits outside the bar, so no band belongs to it.
    expect(aside?.querySelector('.fork-band')).toBeNull();
  });

  it('cites the sources for the shares, the enzymes and the aside, each once', async () => {
    const root = await atStep(5);
    // The step's own row: the journey's point, over it, has a row of its own.
    const links = [...root.querySelectorAll<HTMLAnchorElement>('.journey-body .journey-sources a')];
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const link of links) expect(link.href).toMatch(/^https:\/\//);
    expect(links.map((link) => link.textContent).join(' ')).toMatch(/WikiPathways/i);
    // The step and the fork lean on the same places, and each is linked once.
    expect(new Set(links.map((link) => link.href)).size).toBe(links.length);
    // The fork keeps no source row of its own.
    expect(root.querySelector('.fork .journey-sources')).toBeNull();
  });

  it('dims the other branches while one is read', async () => {
    const root = await atStep(5);
    const row = root.querySelector('.fork-keys li')!;
    row.dispatchEvent(new Event('pointerenter'));
    await vi.waitFor(() =>
      expect(root.querySelector('[data-band="codeine_6_glucuronide"]')?.hasAttribute('data-dim')).toBe(true),
    );
    expect(root.querySelector('[data-band="morphine"]')?.hasAttribute('data-dim')).toBe(false);
    row.dispatchEvent(new Event('pointerleave'));
    await vi.waitFor(() =>
      expect(root.querySelector('[data-band="codeine_6_glucuronide"]')?.hasAttribute('data-dim')).toBe(false),
    );
  });
});

describe('the journey panel', () => {
  /** Mount the app and hand back the journey callback, to say where the journey has got to. */
  async function mountJourney() {
    const { root, options } = await mount();
    const report = (state: Partial<JourneyState> & { step: number }) =>
      options.onJourney?.({ playing: false, arrived: true, ended: false, reducedMotion: false, ...state });
    const spoken = () => root.querySelector('[aria-live]')?.textContent;
    const control = (label: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('.journey-controls button')].find((b) => b.textContent === label);
    /** Whether the phone's sheet is open over the model, and the button that opens and closes it. */
    const sheetOpen = () => root.querySelector('.journey')!.hasAttribute('data-open');
    const toggle = () => root.querySelector<HTMLButtonElement>('.journey-toggle');
    return { root, options, report, spoken, control, sheetOpen, toggle };
  }

  it("fills the bar of the step on show with that step's time, and keeps the steps behind it lit", async () => {
    const { root, options, report } = await mountJourney();
    report({ step: 3, playing: true });
    const rail = root.querySelector<HTMLElement>('.journey-rail')!;
    // Full until the scene says otherwise: a bar that starts empty would look stuck.
    expect(rail.style.getPropertyValue('--spent')).toBe('1');
    options.onStepTime?.(0.4);
    expect(rail.style.getPropertyValue('--spent')).toBe('0.4');
    const passed = () => [...rail.querySelectorAll('[data-passed]')].map((bar) => bar.getAttribute('data-step'));
    expect(passed()).toEqual(['1', '2']);
    report({ step: 1, playing: true });
    expect(passed()).toEqual([]);
  });

  it('puts the journey’s point over the step’s words, with what it leans on, and marks the first screen', async () => {
    const { root, report } = await mountJourney();
    report({ step: 1 });
    const panel = () => root.querySelector('.journey')!;
    const thesis = () => panel().querySelector('.journey-thesis')!;
    // The sentence is the data file's, word for word, and so are its sources: each under its short name, in a tab of its own.
    expect(thesis().querySelector('p')?.textContent).toBe(CODEINE.thesis.headline);
    const links = [...thesis().querySelectorAll<HTMLAnchorElement>('.journey-sources a')];
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['NCBI summary', CODEINE.sources.ncbi_codeine.url],
      ['FDA label', CODEINE.sources.fda_codeine_solution.url],
    ]);
    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toBe('noopener');
    }
    // Under the rail, which stays where it is pressed, and over what the step says.
    expect([...panel().children].slice(0, 3).map((child) => child.className)).toEqual(['journey-rail', 'journey-thesis', 'journey-body']);
    // The step keeps its own row of sources, and the first step's are not the sentence's.
    const own = [...panel().querySelectorAll('.journey-body .journey-sources a')].map((link) => link.textContent);
    expect(own).toEqual(['SEER: oesophagus']);

    // The stylesheet shows the sentence at every step where the panel has the height, and on the first screen
    // where it has not. So the panel says which screen is the first, and holds the sentence at every step.
    expect(panel().hasAttribute('data-start')).toBe(true);
    for (const step of CODEINE.route.slice(1)) {
      report({ step: step.step, ended: step.step === CODEINE.route.length });
      expect(panel().hasAttribute('data-start'), `step ${step.step}`).toBe(false);
      expect(thesis().querySelector('p')?.textContent, `step ${step.step}`).toBe(CODEINE.thesis.headline);
    }
    report({ step: 1 });
    expect(panel().hasAttribute('data-start')).toBe(true);
  });

  it("keeps a step's notes behind a button for the phone sheet, and starts every new step closed", async () => {
    const { root, report, sheetOpen, toggle } = await mountJourney();
    // Step 1 has a caption and sources and nothing else, so there is nothing to open.
    report({ step: 1 });
    expect(toggle()).toBeNull();
    expect(sheetOpen()).toBe(false);

    report({ step: 3 });
    expect(toggle()?.textContent).toBe('Notes');
    expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
    // The button names what it opens, and that holds the note.
    const extra = root.querySelector(`#${toggle()?.getAttribute('aria-controls')}`);
    expect(extra?.querySelector('.journey-note')?.textContent).toBe(CODEINE.route[2].part_note);
    toggle()?.click();
    expect(sheetOpen()).toBe(true);
    expect(toggle()?.textContent).toBe('Hide notes');
    expect(toggle()?.getAttribute('aria-expanded')).toBe('true');

    // Opened on one step, it is closed again on the next: the model is what a new step is for.
    report({ step: 6 });
    expect(sheetOpen()).toBe(false);
    expect(toggle()?.getAttribute('aria-expanded')).toBe('false');
  });

  it("opens the fork's figure by itself once the dose is there, and lets the reader put it away to see the body", async () => {
    const { report, sheetOpen, toggle } = await mountJourney();
    // While the dose is on its way into the liver the model is the thing to watch.
    report({ step: 5, playing: true, arrived: false });
    expect(sheetOpen()).toBe(false);
    expect(toggle()?.textContent).toBe('Figure');
    report({ step: 5 });
    expect(sheetOpen()).toBe(true);
    expect(toggle()?.textContent).toBe('See the body');
    toggle()?.click();
    expect(sheetOpen()).toBe(false);
    expect(toggle()?.textContent).toBe('Figure');
    // Leaving and coming back, the figure is open again.
    report({ step: 6 });
    report({ step: 5 });
    expect(sheetOpen()).toBe(true);
  });

  it('says on the stage whether the dose is still travelling or has arrived', async () => {
    const { root, report } = await mountJourney();
    const stage = root.querySelector<HTMLElement>('.stage')!;
    // Before the journey has said anything there is no dose to speak of.
    expect(stage.hasAttribute('data-dose')).toBe(false);
    report({ step: 4, arrived: false });
    expect(stage.getAttribute('data-dose')).toBe('travelling');
    report({ step: 4 });
    expect(stage.getAttribute('data-dose')).toBe('arrived');
    report({ step: 5, playing: true, arrived: false });
    expect(stage.getAttribute('data-dose')).toBe('travelling');
  });

  it('lets the reader open the figure before the dose arrives, and keeps a figure they closed closed', async () => {
    const { report, sheetOpen, toggle } = await mountJourney();
    report({ step: 5, arrived: false });
    toggle()?.click();
    expect(sheetOpen()).toBe(true);
    toggle()?.click();
    report({ step: 5 }); // the dose arrives: the reader has already said no
    expect(sheetOpen()).toBe(false);
  });

  it('closes the sheet when a part is selected, since the model is then the thing to look at', async () => {
    const { options, report, sheetOpen, toggle } = await mountJourney();
    report({ step: 5 });
    expect(sheetOpen()).toBe(true);
    options.onSelect?.('liver');
    expect(sheetOpen()).toBe(false);
    // Going back to the whole body does not reopen it: the button is there for that.
    options.onSelect?.(null);
    expect(sheetOpen()).toBe(false);
    expect(toggle()?.textContent).toBe('Figure');
  });

  it('stays quiet while the journey plays by itself, and speaks when it stops', async () => {
    const { report, spoken } = await mountJourney();
    report({ step: 1 });
    report({ step: 1, playing: true });
    expect(spoken()).toBe('The journey is playing.');
    // Steps go by on their own: nothing is read out over whatever the listener is doing.
    report({ step: 2, playing: true });
    report({ step: 3, playing: true });
    expect(spoken()).toBe('The journey is playing.');
    // It stops at the fork, and that step is read out.
    report({ step: 5 });
    expect(spoken()).toMatch(/^Step 5 of 9\. The fork\. In the liver the dose divides/);
  });

  it('reads out a step chosen by hand, and says when the journey is over', async () => {
    const { report, spoken } = await mountJourney();
    report({ step: 4 });
    expect(spoken()).toMatch(/^Step 4 of 9\. To the liver first\./);
    report({ step: 9, ended: true });
    expect(spoken()).toMatch(/^Step 9 of 9\. Excreted\..* End of the journey\.$/);
  });

  it('steps by hand with Back and Next, without going past either end', async () => {
    const { root, report, control } = await mountJourney();
    report({ step: 1, playing: true });
    await vi.waitFor(() => expect(control('Next')).toBeDefined());
    expect(control('Back')?.disabled).toBe(true);
    control('Next')?.click();
    expect(goToStep).toHaveBeenLastCalledWith(2);
    report({ step: 9 });
    await vi.waitFor(() => expect(control('Next')?.disabled).toBe(true));
    control('Back')?.click();
    expect(goToStep).toHaveBeenLastCalledWith(8);
    // The rail goes straight to a step.
    root.querySelector<HTMLButtonElement>('.journey-rail [data-step="5"]')?.click();
    expect(goToStep).toHaveBeenLastCalledWith(5);
  });

  it('offers Pause while it plays, Play while it rests, and Play again at the end', async () => {
    const { report, control } = await mountJourney();
    report({ step: 2, playing: true });
    await vi.waitFor(() => expect(control('Pause')).toBeDefined());
    control('Pause')?.click();
    expect(pauseJourney).toHaveBeenCalledTimes(1);
    report({ step: 5 });
    await vi.waitFor(() => expect(control('Play')).toBeDefined());
    control('Play')?.click();
    expect(playJourney).toHaveBeenCalledTimes(1);
    report({ step: 9, ended: true });
    await vi.waitFor(() => expect(control('Play again')).toBeDefined());
    control('Play again')?.click();
    expect(restartJourney).toHaveBeenCalledTimes(1);
  });

  it('plays and pauses on Space and steps on the arrow keys', async () => {
    const { report } = await mountJourney();
    report({ step: 3, playing: true });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    expect(pauseJourney).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(goToStep).toHaveBeenLastCalledWith(4);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    expect(goToStep).toHaveBeenLastCalledWith(2);
  });

  it('has no Play button under reduced motion, and says why nothing moves', async () => {
    const { root, report, control } = await mountJourney();
    report({ step: 1, reducedMotion: true });
    await vi.waitFor(() => expect(control('Next')).toBeDefined());
    expect(control('Play')).toBeUndefined();
    expect(root.querySelector('.journey-pace')?.textContent).toContain('reduced motion');
  });

  it('writes the step where the drug acts in coral and the one where it is cleared in teal', async () => {
    const { root, report } = await mountJourney();
    const accents = () => [...root.querySelectorAll<HTMLElement>('.journey-count span, .journey h2')].map((el) => el.dataset.accent);
    report({ step: 2 });
    expect(accents()).toEqual([undefined, undefined]);
    report({ step: 8 });
    expect(accents()).toEqual(['coral', 'coral']);
    report({ step: 9 });
    expect(accents()).toEqual(['teal', 'teal']);
  });

  it('says the pace is set for reading and that the journey waits at the fork', async () => {
    const { root, report } = await mountJourney();
    report({ step: 1, playing: true });
    await vi.waitFor(() => expect(root.querySelector('.journey-pace')).not.toBeNull());
    expect(root.querySelector('.journey-pace')?.textContent).toMatch(/stops at the fork until you press Play/);
  });
});
