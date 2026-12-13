import { For, Show, createSignal, onCleanup, onMount } from 'solid-js';
import { CLOSEUP } from './closeup';
import type { PocketScene } from './PocketScene';

type Status = 'loading' | 'ready' | 'unavailable';

/**
 * The enzyme close-up on its own: the pocket of the enzyme at the fork,
 * drawn by Mol*, beside the words that say what it is.
 *
 * Mol* is loaded here and nowhere else, after this view is on screen, so the
 * label and the caption are readable while the viewer downloads and stay
 * readable if it cannot start. The label is not optional: the molecule in
 * the pocket is not the journey's drug, and the picture is never shown
 * without the sentence that says so.
 *
 * The stage says what state the picture is in (data-pocket), for a
 * stylesheet or a check to read. The layout is the journey's own: the same
 * panel beside the model in a wide window, under it on a phone, beside it
 * on a phone on its side.
 *
 * For now this view is reached by adding ?pocket to the address. Step 3's
 * later tasks bring the reader to it from the fork.
 */
export default function PocketView() {
  let host!: HTMLDivElement;
  let scene: PocketScene | undefined;
  let unmounted = false;
  const [status, setStatus] = createSignal<Status>('loading');

  onMount(() => {
    void (async () => {
      try {
        const { mountPocket } = await import('./PocketScene');
        if (unmounted) return;
        const mounted = await mountPocket(host, CLOSEUP.sceneUrl);
        if (unmounted) {
          mounted.dispose();
          return;
        }
        scene = mounted;
        setStatus('ready');
      } catch (error) {
        console.error('The enzyme close-up is unavailable:', error);
        if (!unmounted) setStatus('unavailable');
      }
    })();
  });
  onCleanup(() => {
    unmounted = true;
    scene?.dispose();
  });

  return (
    <div class="stage pocket" data-pocket={status()}>
      <div class="stage-canvas pocket-canvas" ref={host} role="img" aria-label={CLOSEUP.picture} />
      <Show when={status() === 'loading'}>
        <p class="stage-note" role="status">
          Loading the molecule viewer…
        </p>
      </Show>
      <Show when={status() === 'unavailable'}>
        <p class="stage-note" role="status">
          The 3D picture could not be drawn in this browser. The words beside it still hold.
        </p>
      </Show>
      <aside class="journey" aria-label="Enzyme close-up">
        <div class="journey-body">
          <p class="journey-count">
            Close-up
            <span>{CLOSEUP.entry}</span>
          </p>
          <div class="journey-head">
            <h2>{CLOSEUP.title}</h2>
          </div>
          <p class="pocket-label">{CLOSEUP.label}</p>
          <p class="journey-caption">{CLOSEUP.caption}</p>
          <p class="journey-sources">
            <For each={CLOSEUP.sources}>
              {(source) => (
                <a href={source.url} target="_blank" rel="noopener">
                  {source.title}
                </a>
              )}
            </For>
          </p>
        </div>
      </aside>
      <p class="stage-credit">
        Structure:{' '}
        <a href={CLOSEUP.credit.entryUrl} target="_blank" rel="noopener">
          {CLOSEUP.credit.entry}
        </a>
        ,{' '}
        <a href={CLOSEUP.credit.licenceUrl} target="_blank" rel="noopener">
          CC0 1.0
        </a>{' '}
        ·{' '}
        <a href={CLOSEUP.credit.changesUrl} target="_blank" rel="noopener">
          cut down
        </a>{' '}
        ·{' '}
        <a href="https://molstar.org" target="_blank" rel="noopener">
          Mol*
        </a>
      </p>
    </div>
  );
}
