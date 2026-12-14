import { CLOSEUP } from './closeup';

/** The credit for the crystal structure and the viewer that draws it, shown wherever the structure is. */
export default function StructureCredit() {
  return (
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
  );
}
