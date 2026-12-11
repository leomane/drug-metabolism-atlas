import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
import type { GlassSceneOptions, PartSummary } from './scene/GlassScene';

// jsdom has no GPU, so the three.js scene is replaced with a stub whose
// create() never settles: the shell stays in its loading state.
const dispose = vi.fn();
const select = vi.fn();
const highlight = vi.fn();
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
    for (const mock of [dispose, select, highlight]) mock.mockClear();
  });

  /** Mount the app over a scene stub whose body has loaded; returns the root and the scene's callbacks. */
  async function mountLoaded() {
    const { GlassScene } = await import('./scene/GlassScene');
    let options!: GlassSceneOptions;
    vi.mocked(GlassScene.create).mockImplementationOnce(async (_host, given) => {
      options = given ?? {};
      return { backend: 'webgl2', bodyLoaded: Promise.resolve(PARTS), dispose, select, highlight } as never;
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
