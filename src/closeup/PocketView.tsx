import { Show, createSignal, onCleanup, onMount, untrack } from 'solid-js';
import type { Journey } from '../journey/journey';
import Sources from '../scene/Sources';
import { closeupOf } from './closeup';
import { type Loaded, POCKET_NOTE, openPocket } from './openPocket';
import type { PocketScene } from './PocketScene';
import StructureCredit from './StructureCredit';

/**
 * The enzyme close-up on its own: the pocket of the enzyme at the fork,
 * drawn by Mol*, beside the words that say what it is.
 *
 * Mol* is asked for after this view is on screen (openPocket.ts), so the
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
 * This view is reached by adding ?pocket to the address: it is how the
 * crystal's picture is looked at, and checked, by itself. A reader comes to
 * the same picture from the fork, as the last stop of the way down
 * (src/waydown), which draws it on the journey's own stage.
 *
 * The close-up is the one in the journey the view is handed, read once when
 * the view is made.
 */
export default function PocketView(props: { journey: Journey }) {
  const closeup = closeupOf(untrack(() => props.journey));
  let host!: HTMLDivElement;
  let scene: PocketScene | undefined;
  let unmounted = false;
  const [status, setStatus] = createSignal<Loaded>('loading');

  onMount(() => {
    void openPocket(host, closeup.sceneUrl, () => unmounted).then((opened) => {
      if (unmounted) return;
      scene = opened;
      setStatus(opened ? 'ready' : 'unavailable');
    });
  });
  onCleanup(() => {
    unmounted = true;
    scene?.dispose();
  });

  return (
    <div class="stage pocket" data-pocket={status()}>
      <div class="stage-canvas pocket-canvas" ref={host} role="img" aria-label={closeup.picture} />
      <Show when={status() !== 'ready'}>
        <p class="stage-note" role="status">
          {POCKET_NOTE[status() as keyof typeof POCKET_NOTE]}
        </p>
      </Show>
      <aside class="journey" aria-label="Enzyme close-up">
        <div class="journey-body">
          <p class="journey-count">
            Close-up
            <span>{closeup.entry}</span>
          </p>
          <div class="journey-head">
            <h2>{closeup.title}</h2>
          </div>
          <p class="pocket-label">{closeup.label}</p>
          <p class="journey-caption">{closeup.caption}</p>
          <Sources of={closeup.sources} />
        </div>
      </aside>
      <StructureCredit of={closeup.credit} />
    </div>
  );
}
