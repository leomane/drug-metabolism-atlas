import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from '../App';
import { CODEINE } from '../journey/codeine';
import PocketView from './PocketView';
import { type PocketScene, mountPocket } from './PocketScene';

// jsdom has no WebGL, and Mol* is 3 MB: the module that draws is replaced.
// Each test says what mounting does.
vi.mock('./PocketScene', () => ({ mountPocket: vi.fn() }));
vi.mock('../scene/GlassScene', () => ({ GlassScene: { create: vi.fn(() => new Promise(() => {})) } }));

const closeup = CODEINE.enzyme_closeup;
const dispose = vi.fn();
/** A scene that draws nothing. All the close-up asks of one is that it can be given back. */
const scene = (): PocketScene => ({ dispose, lookAt: vi.fn(), span: () => closeup.scene.span_angstrom, onDraw: () => () => {}, turn: vi.fn(), stand: vi.fn() });
let unmount: (() => void) | undefined;

afterEach(() => {
  unmount?.();
  unmount = undefined;
  document.body.innerHTML = '';
  vi.mocked(mountPocket).mockReset();
  dispose.mockClear();
  vi.restoreAllMocks();
  window.history.replaceState({}, '', '/');
});

function show(view = () => <PocketView journey={CODEINE} />): HTMLElement {
  const root = document.createElement('div');
  document.body.append(root);
  unmount = render(view, root);
  return root;
}

const state = (root: HTMLElement) => root.querySelector('.pocket')?.getAttribute('data-pocket');
const text = (root: HTMLElement, selector: string) => root.querySelector(selector)?.textContent?.trim();

/** The label and the caption are on the page, the label first, whatever the picture is doing. */
function expectTheWords(root: HTMLElement) {
  expect(text(root, '.pocket-label')).toBe(closeup.honesty_label);
  expect(text(root, '.journey-caption')).toBe(closeup.caption);
  const label = root.querySelector('.pocket-label')!;
  const caption = root.querySelector('.journey-caption')!;
  expect(label.compareDocumentPosition(caption) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
}

describe('the enzyme close-up', () => {
  it('says which drug is in the pocket before the viewer has loaded', () => {
    vi.mocked(mountPocket).mockReturnValue(new Promise(() => {}));
    const root = show();
    expect(state(root)).toBe('loading');
    expect(text(root, '.stage-note')).toBe('Loading the molecule viewer…');
    expect(root.querySelector('.stage-note')?.getAttribute('role')).toBe('status');
    expectTheWords(root);
    expect(text(root, 'h2')).toBe('Inside CYP2D6');
    expect(text(root, '.journey-count')).toBe('Close-upPDB 3TBG · 2.1 Å');
  });

  it('gives the viewer its own box and the scene’s address, and says when the picture is there', async () => {
    vi.mocked(mountPocket).mockResolvedValue(scene());
    const root = show();
    await vi.waitFor(() => expect(state(root)).toBe('ready'));
    const host = root.querySelector('.pocket-canvas')!;
    // No view is asked for but the scene's own.
    expect(vi.mocked(mountPocket).mock.calls).toEqual([[host, closeup.scene.url, undefined]]);
    expect(root.querySelector('.stage-note')).toBeNull();
    expectTheWords(root);
    // The picture is one image to a screen reader, described in words.
    expect(host.getAttribute('role')).toBe('img');
    expect(host.getAttribute('aria-label')).toBe('CYP2D6 drawn as a ribbon, with its heme and 2 molecules of thioridazine bound.');
    expect(dispose).not.toHaveBeenCalled();
    unmount!();
    unmount = undefined;
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('keeps its words and says so when the picture cannot be drawn', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(mountPocket).mockRejectedValue(new Error('WebGL is not available'));
    const root = show();
    await vi.waitFor(() => expect(state(root)).toBe('unavailable'));
    expect(text(root, '.stage-note')).toBe('The 3D picture could not be drawn in this browser. The words beside it still hold.');
    expectTheWords(root);
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it('gives the picture back if the reader has left before it arrives', async () => {
    let arrive!: (scene: PocketScene) => void;
    vi.mocked(mountPocket).mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    show();
    await vi.waitFor(() => expect(mountPocket).toHaveBeenCalled());
    unmount!();
    unmount = undefined;
    arrive(scene());
    await vi.waitFor(() => expect(dispose).toHaveBeenCalledTimes(1));
  });

  it('cites its sources and credits the structure, its licence, what was cut and the viewer', () => {
    vi.mocked(mountPocket).mockReturnValue(new Promise(() => {}));
    const root = show();
    const cited = [...root.querySelectorAll<HTMLAnchorElement>('.journey-sources a')];
    const keys = [...new Set([...closeup.honesty_label_src, ...closeup.caption_src])];
    expect(cited.map((link) => link.href)).toEqual(keys.map((key) => new URL(CODEINE.sources[key].url).href));
    const credit = root.querySelector('.stage-credit')!;
    expect(credit.textContent).toBe('Structure: PDB 3TBG, CC0 1.0 · cut down · Mol*');
    expect([...credit.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([
      'https://doi.org/10.2210/pdb3tbg/pdb',
      'https://creativecommons.org/publicdomain/zero/1.0/',
      '/structures/LICENSE',
      'https://molstar.org',
    ]);
    for (const link of root.querySelectorAll('a')) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener');
    }
  });

  it('is what the app shows at ?pocket, and only there', () => {
    vi.mocked(mountPocket).mockReturnValue(new Promise(() => {}));
    const body = show(() => <App />);
    expect(body.querySelector('.pocket')).toBeNull();
    expect(mountPocket).not.toHaveBeenCalled();
    unmount!();
    window.history.replaceState({}, '', '/?pocket');
    const pocket = show(() => <App />);
    expect(pocket.querySelector('.pocket')).not.toBeNull();
    expect(pocket.querySelector('.parts')).toBeNull();
    expect(text(pocket, 'h1')).toBe('Drug Metabolism Atlas');
  });
});
