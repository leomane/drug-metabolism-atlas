import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

// jsdom has no GPU, so the three.js scene is replaced with a stub whose
// create() never settles: the shell stays in its loading state.
const dispose = vi.fn();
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
    dispose.mockClear();
  });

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
    vi.mocked(GlassScene.create).mockResolvedValueOnce({ backend: 'webgl2', bodyLoaded: Promise.resolve(), dispose } as never);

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
});
