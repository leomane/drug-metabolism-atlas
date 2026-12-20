import { For, Show } from 'solid-js';
import PocketView from './closeup/PocketView';
import { CODEINE, CODEINE_PATH } from './journey/codeine';
import SceneView from './scene/SceneView';

const ACCENTS = ['--teal', '--gold', '--coral', '--lavender'] as const;

/**
 * The shell: the title, and the one journey the atlas holds so far. This is
 * the only place that names it. The views are handed the journey they show,
 * so a second drug is chosen here and nowhere else.
 */
export default function App() {
  // Adding ?pocket to the address shows the enzyme close-up on its own, in
  // place of the body: it is how the crystal's picture is looked at and
  // checked by itself. The reader comes to it from the fork, at the end of
  // the way down, which is part of the journey's own view (?descent opens
  // the atlas there).
  const asked = new URLSearchParams(window.location.search);
  return (
    <main class="shell">
      <header class="masthead">
        <h1>Drug Metabolism Atlas</h1>
        <p>Where drugs go, and what happens when they get there.</p>
        <div class="swatches" aria-hidden="true">
          <For each={ACCENTS}>{(token) => <span style={{ background: `var(${token})` }} />}</For>
        </div>
      </header>
      <Show when={asked.has('pocket')} fallback={<SceneView journey={CODEINE} path={CODEINE_PATH} />}>
        <PocketView journey={CODEINE} />
      </Show>
    </main>
  );
}
