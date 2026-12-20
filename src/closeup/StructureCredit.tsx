import type { Closeup } from './closeup';

/** The credit for a crystal structure and the viewer that draws it, shown wherever the structure is. */
export default function StructureCredit(props: { of: Closeup['credit'] }) {
  return (
    <p class="stage-credit">
      Structure:{' '}
      <a href={props.of.entryUrl} target="_blank" rel="noopener">
        {props.of.entry}
      </a>
      ,{' '}
      <a href={props.of.licenceUrl} target="_blank" rel="noopener">
        CC0 1.0
      </a>{' '}
      ·{' '}
      <a href={props.of.changesUrl} target="_blank" rel="noopener">
        cut down
      </a>{' '}
      ·{' '}
      <a href="https://molstar.org" target="_blank" rel="noopener">
        Mol*
      </a>
    </p>
  );
}
