import { For, Show } from 'solid-js';
import PocketView from './closeup/PocketView';
import SceneView from './scene/SceneView';

const ACCENTS = ['--teal', '--gold', '--coral', '--lavender'] as const;

export default function App() {
  // ?pocket in the address shows the enzyme close-up on its own, in place of
  // the body. It is how the close-up is looked at and checked until Step 3
  // brings the reader to it from the fork.
  const pocket = new URLSearchParams(window.location.search).has('pocket');
  return (
    <main class="shell">
      <header class="masthead">
        <h1>Drug Metabolism Atlas</h1>
        <p>Where drugs go, and what happens when they get there.</p>
        <div class="swatches" aria-hidden="true">
          <For each={ACCENTS}>{(token) => <span style={{ background: `var(${token})` }} />}</For>
        </div>
      </header>
      <Show when={pocket} fallback={<SceneView />}>
        <PocketView />
      </Show>
    </main>
  );
}
