import { For } from 'solid-js';
import type { Citation } from '../journey/journey';

/** What a panel's words lean on: each source by its short name, opening in a tab of its own. */
export default function Sources(props: { of: readonly Citation[] }) {
  return (
    <p class="journey-sources">
      <For each={props.of}>
        {(source) => (
          <a href={source.url} target="_blank" rel="noopener">
            {source.title}
          </a>
        )}
      </For>
    </p>
  );
}
