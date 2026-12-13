/**
 * The enzyme close-up as the page shows it: its words, its sources and the
 * address of its scene, all from data/codeine.json. No Mol* here, so the app
 * can say what the close-up is before, or without, loading the viewer.
 */

import { CODEINE, type Citation, type Journey, citationOf, sourceOf } from '../journey/journey';

export interface Closeup {
  title: string;
  /** The entry and its resolution, for the line above the title. */
  entry: string;
  /** Which drug is in the pocket, and that it is not the journey's. Always on screen with the picture. */
  label: string;
  caption: string;
  /** The picture in words, for a reader who cannot see it. */
  picture: string;
  /** Everything the label and the caption lean on, each source once. */
  sources: Citation[];
  sceneUrl: string;
  /** Where the on-screen credit links: the entry itself, its licence, and what the atlas cut from it. */
  credit: { entry: string; entryUrl: string; licenceUrl: string; changesUrl: string };
}

export function closeupOf(journey: Journey = CODEINE): Closeup {
  const closeup = journey.enzyme_closeup;
  const sources: Citation[] = [];
  for (const key of [...closeup.honesty_label_src, ...closeup.caption_src]) {
    const cited = citationOf(sourceOf(journey, key, 'the enzyme close-up'));
    if (!sources.some((seen) => seen.url === cited.url)) sources.push(cited);
  }
  const molecules = closeup.ligands.length === 1 ? 'one molecule' : `${closeup.ligands.length} molecules`;
  return {
    title: closeup.title,
    entry: `PDB ${closeup.pdb_id} · ${closeup.resolution_angstrom.toFixed(1)} Å`,
    label: closeup.honesty_label,
    caption: closeup.caption,
    picture: `${closeup.enzyme} drawn as a ribbon, with its heme and ${molecules} of ${closeup.ligand.toLowerCase()} bound.`,
    sources,
    sceneUrl: closeup.scene.url,
    credit: {
      entry: `PDB ${closeup.pdb_id}`,
      entryUrl: `https://doi.org/${closeup.pdb_doi}`,
      licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      changesUrl: new URL('LICENSE', new URL(closeup.structure.url, 'https://atlas.invalid')).pathname,
    },
  };
}

export const CLOSEUP = closeupOf();
