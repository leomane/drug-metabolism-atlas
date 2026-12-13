import { For, Match, Switch } from 'solid-js';
import PocketView from './closeup/PocketView';
import SceneView from './scene/SceneView';
import WayDownView from './waydown/WayDownView';

const ACCENTS = ['--teal', '--gold', '--coral', '--lavender'] as const;

export default function App() {
  // Two views are shown on their own, in place of the body, by adding a word
  // to the address: ?pocket is the enzyme close-up, and ?descent is the way
  // down to it from the liver. It is how each is looked at and checked until
  // Step 3 brings the reader to them from the fork.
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
      <Switch fallback={<SceneView />}>
        <Match when={asked.has('descent')}>
          <WayDownView />
        </Match>
        <Match when={asked.has('pocket')}>
          <PocketView />
        </Match>
      </Switch>
    </main>
  );
}
