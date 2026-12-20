/**
 * The fork: what the body turns a dose into, and in what share. For codeine
 * it is the liver, and morphine is the small branch.
 *
 * The point of the whole piece is that the branch that does the work can be
 * the small one, so the shares have to be drawn to scale and the arithmetic
 * has to be honest. Three rules follow from the journey's data file:
 *
 * - A share that a source gives as a range is drawn to its larger figure,
 *   with the part between the two marked as uncertain rather than hidden.
 * - What the sources leave unassigned gets a band of its own with no
 *   number on it. It is there because the sourced shares do not reach
 *   100%, and saying so is better than inventing the difference.
 * - Nothing here computes a share. Every figure is read from the file, and
 *   the only arithmetic is the width of the band nobody has accounted for.
 */

import {
  type Citation,
  type ForkBranch,
  type Journey,
  type Molecule,
  type Reaction,
  citationOf,
  shareRange,
  sourceOf,
} from './journey';

/** One band of the fork bar, as a share of the dose in percent. */
export interface ForkBand {
  id: string;
  product: string;
  enzyme: string | null;
  reaction?: string;
  /** The share in words, e.g. "5 to 10%" or "about 60%". */
  share: string;
  /** Where the band starts and ends across the bar, 0 to 100. */
  from: number;
  to: number;
  /**
   * The part of the band the sources are not sure about: a range's tail.
   * Drawn marked off, so a range never passes for a figure.
   */
  uncertainFrom: number;
  display: ForkBranch['display'];
  why: string;
}

/**
 * Said under the bar. Hatching does two jobs — a range on a named branch, no
 * figure at all on the last one — and both mean the same thing: the sources
 * do not pin it down. Saying so is what keeps the second from reading as the
 * first.
 */
export const HATCH_NOTE =
  'Hatched: what the sources do not pin down. Each named branch is drawn at the top of its range, and the last band is whatever that leaves.';

/** A share in words, from the file's figures alone. */
export function shareWords(branch: ForkBranch): string {
  const range = shareRange(branch.share_pct);
  if (range === null) return 'no figure in the sources';
  const [low, high] = range;
  const qualifier = branch.share_qualifier === 'approximately' ? 'about ' : '';
  return low === high ? `${qualifier}${low}%` : `${low} to ${high}%`;
}

/**
 * The bands of the fork bar, in file order, each laid out across a bar of
 * 100. A sourced branch takes the width of its largest figure; the branch
 * with no figure takes whatever the others leave.
 */
export function forkBands(journey: Journey): ForkBand[] {
  const branches = journey.fork.branches;
  const sourced = branches.filter((branch) => branch.share_pct !== null);
  const unassigned = branches.filter((branch) => branch.share_pct === null);
  if (unassigned.length !== 1) {
    throw new Error(`the fork needs exactly one branch with no figure, not ${unassigned.length}`);
  }
  const claimed = sourced.reduce((sum, branch) => sum + (shareRange(branch.share_pct)?.[1] ?? 0), 0);
  if (claimed > 100) throw new Error(`the sourced branches claim ${claimed}% of the dose`);

  let at = 0;
  return branches.map((branch) => {
    const range = shareRange(branch.share_pct);
    const width = range === null ? 100 - claimed : range[1];
    const from = at;
    at += width;
    return {
      id: branch.id,
      product: branch.product,
      enzyme: branch.enzyme,
      reaction: branch.reaction,
      share: shareWords(branch),
      from,
      to: at,
      // A range is certain up to its lower figure and a guess above it.
      uncertainFrom: range === null ? from : from + range[0],
      display: branch.display,
      why: branch.why,
    };
  });
}

/** Where the build put a molecule's drawing. */
export function structureUrl(molecule: Molecule): string {
  return `/structures/${molecule.id}.svg`;
}

/** The one reaction the app draws, with the molecule on each side of it. */
export interface Change {
  reaction: Reaction;
  before: Molecule;
  after: Molecule;
}

/**
 * The before and after of the fork. The drawings themselves are made at build
 * time by pipeline/structures.py, which checks each structure against ChEBI's
 * own InChIKey first; this only says which two to show.
 */
export function heroChange(journey: Journey): Change {
  const heroes = journey.reactions.filter((reaction) => reaction.is_hero_reaction);
  if (heroes.length !== 1) throw new Error(`the drug has ${heroes.length} hero reactions, and needs one`);
  const [reaction] = heroes;
  const molecule = (id: string): Molecule => {
    const found = journey.molecules.find((candidate) => candidate.id === id);
    if (!found) throw new Error(`the hero reaction names "${id}", which has no structure`);
    return found;
  };
  return { reaction, before: molecule(reaction.from), after: molecule(reaction.to) };
}

/**
 * The bar in one sentence, for anyone who cannot see it: the file's own
 * words for what the bar is, then each band and its share.
 */
export function barLabel(journey: Journey): string {
  const bands = forkBands(journey).map((band) => `${band.product}, ${band.share}`);
  return `${journey.fork.bar_label}, drawn to scale: ${bands.join('; ')}.`;
}

/**
 * Every source the fork leans on, in the order it is first cited: the two
 * structures, the bar and its shares, the enzymes, the reasons, and the
 * aside about the gene beside them. One list, because the panel shows one
 * row of links.
 */
export function forkCitations(journey: Journey): Citation[] {
  const change = heroChange(journey);
  const keys = [
    change.before.src,
    change.after.src,
    change.reaction.src,
    journey.fork.applies_to_src,
    journey.fork.bar_label_src,
    journey.fork.branches.map((branch) => [branch.share_src, branch.enzyme_src, branch.why_src]),
    journey.fork.after_src,
    journey.variation.src,
  ].flat(3);
  const cited = new Set(keys.filter((key) => key !== null && key !== undefined));
  return [...cited].map((key) => citationOf(sourceOf(journey, key, 'the fork')));
}
