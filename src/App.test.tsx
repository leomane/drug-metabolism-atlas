import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
import type { GlassSceneOptions, PartSummary } from './scene/GlassScene';

// jsdom has no GPU, so the three.js scene is replaced with a stub whose
// create() never settles: the shell stays in its loading state.
const dispose = vi.fn();
const select = vi.fn();
const highlight = vi.fn();
const pauseJourney = vi.fn();
const goToStep = vi.fn();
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

describe('app shell', () => {
  let unmount: (() => void) | undefined;

  afterEach(() => {
    unmount?.();
    unmount = undefined;
    document.body.innerHTML = '';
    for (const mock of [dispose, select, highlight, pauseJourney, goToStep]) mock.mockClear();
  });

  /** Mount the app over a scene stub whose body has loaded; returns the root and the scene's callbacks. */
  async function mountLoaded() {
    const { GlassScene } = await import('./scene/GlassScene');
    let options!: GlassSceneOptions;
    vi.mocked(GlassScene.create).mockImplementationOnce(async (_host, given) => {
      options = given ?? {};
      return {
        backend: 'webgl2',
        bodyLoaded: Promise.resolve(PARTS),
        dispose,
        select,
        highlight,
        pauseJourney,
        goToStep,
      } as never;
    });
    const root = document.createElement('div');
    document.body.append(root);
    unmount = render(() => <App />, root);
    await vi.waitFor(() => expect(root.querySelector('.parts')).not.toBeNull());
    return { root, options };
  }

  const button = (root: HTMLElement, label: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('.parts button')].find((b) => b.textContent === label)!;

  it('renders the title, tagline and 3D stage', () => {
    const root = document.createElement('div');
    document.body.append(root);
    unmount = render(() => <App />, root);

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

    const root = document.createElement('div');
    document.body.append(root);
    unmount = render(() => <App />, root);

    await vi.waitFor(() => expect(root.querySelector('.stage-note')?.textContent).toBe('Loading anatomy… 42%'));
    fail(new Error('404'));
    await vi.waitFor(() => expect(root.querySelector('.stage')?.getAttribute('data-body')).toBe('failed'));
    expect(root.querySelector('[role="alert"]')?.textContent).toContain("didn't load");
    consoleError.mockRestore();
  });

  it('disposes the 3D scene when the app unmounts', async () => {
    const { GlassScene } = await import('./scene/GlassScene');
    vi.mocked(GlassScene.create).mockResolvedValueOnce({ backend: 'webgl2', bodyLoaded: Promise.resolve(PARTS), dispose } as never);

    const root = document.createElement('div');
    document.body.append(root);
    unmount = render(() => <App />, root);

    await vi.waitFor(() => expect(root.querySelector('.stage')?.getAttribute('data-renderer')).toBe('webgl2'));
    expect(root.querySelector('.stage-tag')?.textContent).toBe('WebGL 2');
    await vi.waitFor(() => expect(root.querySelector('.stage')?.getAttribute('data-body')).toBe('ready'));
    expect(root.querySelector('.stage-note')).toBeNull();

    unmount();
    unmount = undefined;
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('lists the organs, then the vessels, once the body is in', async () => {
    const { root } = await mountLoaded();
    const headings = [...root.querySelectorAll('.parts h2')].map((h) => h.textContent);
    expect(headings).toEqual(['Organs', 'Vessels']);
    const labels = [...root.querySelectorAll('.parts li button')].map((b) => b.textContent);
    expect(labels).toEqual(['Brain', 'Liver', 'Hepatic portal vein']);
    expect(root.querySelector('.stage-canvas')?.getAttribute('role')).toBe('img');
  });

  it('selects from the list and mirrors a selection made on the canvas', async () => {
    const { root, options } = await mountLoaded();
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
    const { root } = await mountLoaded();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(select).toHaveBeenLastCalledWith(null);
    select.mockClear();
    button(root, 'Reset view').click();
    expect(select).toHaveBeenCalledWith(null);
  });

  it('lights a part while its list entry is hovered or focused', async () => {
    const { root } = await mountLoaded();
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
    const { root, options } = await mountLoaded();
    expect(root.querySelector('.stage-tip')).toBeNull();
    options.onHover?.('hepatic_portal_vein');
    await vi.waitFor(() => expect(root.querySelector('.stage-tip')?.textContent).toBe('Hepatic portal vein'));
    expect(root.querySelector('.parts button.is-hovered')?.textContent).toBe('Hepatic portal vein');
    options.onHover?.(null);
    await vi.waitFor(() => expect(root.querySelector('.stage-tip')).toBeNull());
  });

  it('shows frame stats only when the URL asks for them', async () => {
    const plain = await mountLoaded();
    expect(plain.options.onStats).toBeUndefined();
    unmount?.();
    document.body.innerHTML = '';

    window.history.replaceState(null, '', '/?stats');
    try {
      const { root, options } = await mountLoaded();
      expect(root.querySelector('.stage-stats')).toBeNull();
      options.onStats?.({ fps: 59.6, frameMs: 16.78, worstMs: 21.04, drawCalls: 19, triangles: 560_424, firstBodyFrameMs: 1423 });
      await vi.waitFor(() =>
        expect(root.querySelector('.stage-stats')?.textContent).toBe(
          '60 fps  16.8 ms (worst 21.0)\n19 draw calls  560k triangles\nfirst body frame 1.42 s',
        ),
      );
      expect(root.querySelector('.parts [data-part="liver"]')?.textContent).toBe('Liver');
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('credits the anatomy under CC BY 4.0, with links to the source, licence and changes', async () => {
    const { root } = await mountLoaded();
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
  let unmount: (() => void) | undefined;

  afterEach(() => {
    unmount?.();
    unmount = undefined;
    document.body.innerHTML = '';
  });

  /** Mount the app and tell it the journey has reached a step. */
  async function atStep(step: number) {
    const { GlassScene } = await import('./scene/GlassScene');
    let options!: GlassSceneOptions;
    vi.mocked(GlassScene.create).mockImplementationOnce(async (_host, given) => {
      options = given ?? {};
      return { backend: 'webgl2', bodyLoaded: Promise.resolve(PARTS), dispose, pauseJourney, goToStep } as never;
    });
    const root = document.createElement('div');
    document.body.append(root);
    unmount = render(() => <App />, root);
    await vi.waitFor(() => expect(options.onJourney).toBeTypeOf('function'));
    options.onJourney?.({ step, playing: true, ended: false, reducedMotion: false });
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
    expect(morphine.dataset.display).toBe('highlight');
    expect(morphine.style.getPropertyValue('--band')).toBe('#ff7a6b');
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
    expect(rest.querySelector('.fork-product')?.textContent).toBe('Other routes, not accounted for');
    expect(rest.querySelector('.fork-share')?.textContent).not.toMatch(/\d/);
    expect(rest.querySelector('.fork-enzyme')).toBeNull();
    expect(root.querySelector('.fork-figure > figcaption')?.textContent).toContain('do not sum to 100%');
    // And it says what it is not, so it cannot be read as codeine that was never touched.
    expect(rest.textContent).toContain('not unchanged codeine');
    // The hatching means one thing, and the panel says what.
    expect(root.querySelector('.fork-legend')?.textContent).toContain('do not pin down');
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
    // The N-demethylation branch is the one drug interactions act on, and says so.
    const norcodeine = [...root.querySelectorAll('.fork-keys li')][2];
    expect(norcodeine.querySelector('.fork-why')?.textContent).toContain('blocking CYP3A4');
  });

  it('says the branches are metabolised further, so the fork is not the end', async () => {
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
    // Most people are neither, and the aside says so before naming the outliers.
    expect(aside?.querySelector('.fork-typical')?.textContent).toContain('normal metabolisers');
    // It sits outside the bar, so no band belongs to it.
    expect(aside?.querySelector('.fork-band')).toBeNull();
  });

  it('cites the sources for the shares, the enzymes and the aside, each once', async () => {
    const root = await atStep(5);
    const links = [...root.querySelectorAll<HTMLAnchorElement>('.journey-sources a')];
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
