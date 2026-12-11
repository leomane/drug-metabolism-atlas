import { For } from 'solid-js';
import SceneView from './scene/SceneView';

const ACCENTS = ['--teal', '--gold', '--coral', '--lavender'] as const;

export default function App() {
  return (
    <main class="shell">
      <header class="masthead">
        <h1>Drug Metabolism Atlas</h1>
        <p>Where drugs go, and what happens when they get there.</p>
        <div class="swatches" aria-hidden="true">
          <For each={ACCENTS}>{(token) => <span style={{ background: `var(${token})` }} />}</For>
        </div>
      </header>
      <SceneView />
    </main>
  );
}
