/**
 * The close-up's picture, asked for. The molecule viewer is fetched here and
 * nowhere else, by import(), after the page that wants it is on screen: so
 * the words beside the picture are readable while the viewer downloads, and
 * stay readable if it cannot start.
 */

import type { PocketScene } from './PocketScene';

/** A picture that has to load: the body model and the crystal structure. The drawings are part of the page. */
export type Loaded = 'loading' | 'ready' | 'unavailable';

/** What the page says in the crystal's place while it is not there. */
export const POCKET_NOTE = {
  loading: 'Loading the molecule viewer…',
  unavailable: 'The 3D picture could not be drawn in this browser. The words beside it still hold.',
} as const;

/**
 * Fetch the molecule viewer and have it draw a close-up's scene, the file at
 * `sceneUrl`, into `host`. Resolves with the scene once its first picture is
 * drawn (`first` is mountPocket()'s: a view to give it before that picture).
 * Resolves with nothing if it could not be drawn, and the console says why,
 * or if the caller has `gone()` by the time it is there, and it is then
 * given back.
 */
export async function openPocket(
  host: HTMLElement,
  sceneUrl: string,
  gone: () => boolean,
  first?: (scene: PocketScene) => void,
): Promise<PocketScene | undefined> {
  try {
    const { mountPocket } = await import('./PocketScene');
    if (gone()) return undefined;
    const scene = await mountPocket(host, sceneUrl, first);
    if (!gone()) return scene;
    scene.dispose();
  } catch (error) {
    console.error('The enzyme close-up is unavailable:', error);
  }
  return undefined;
}
