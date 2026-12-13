/** Where the credit links: CC BY 4.0 asks for the source, the licence and a note of changes. */
const LINKS = {
  source: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html',
  licence: 'https://creativecommons.org/licenses/by/4.0/',
  changes: '/anatomy/LICENSE',
} as const;

/** The credit for the body model, shown wherever the model is. */
export default function AnatomyCredit() {
  return (
    <p class="stage-credit">
      Anatomy:{' '}
      <a href={LINKS.source} target="_blank" rel="noopener">
        BodyParts3D
      </a>
      , © <abbr title="The Database Center for Life Science">DBCLS</abbr>,{' '}
      <a href={LINKS.licence} target="_blank" rel="noopener">
        CC BY 4.0
      </a>{' '}
      ·{' '}
      <a href={LINKS.changes} target="_blank" rel="noopener">
        adapted
      </a>
    </p>
  );
}
