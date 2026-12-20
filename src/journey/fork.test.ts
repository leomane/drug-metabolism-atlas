import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CODEINE } from './codeine';
import type { ForkBranch, Journey } from './journey';
import { barLabel, forkBands, forkCitations, heroChange, shareWords, structureUrl } from './fork';

/** A copy of the journey with its fork branches swapped, for the error cases. */
function withBranches(branches: ForkBranch[]): Journey {
  return { ...CODEINE, fork: { ...CODEINE.fork, branches } };
}

describe('the fork, drawn to scale', () => {
  const bands = forkBands(CODEINE);

  it('keeps every branch in the file, in file order', () => {
    expect(bands.map((band) => band.id)).toEqual(CODEINE.fork.branches.map((branch) => branch.id));
  });

  it('tiles the bar from 0 to exactly 100 with no gap and no overlap', () => {
    expect(bands[0].from).toBe(0);
    expect(bands.at(-1)?.to).toBe(100);
    for (const [i, band] of bands.entries()) {
      expect(band.to, band.id).toBeGreaterThan(band.from);
      if (i > 0) expect(band.from, band.id).toBe(bands[i - 1].to);
    }
  });

  it('draws a sourced range to its larger figure and marks the tail uncertain', () => {
    const morphine = bands.find((band) => band.id === 'morphine');
    // The source says 5 to 10%: the band is 10 wide and uncertain above 5.
    expect(morphine?.from).toBe(0);
    expect(morphine?.to).toBe(10);
    expect(morphine?.uncertainFrom).toBe(5);
    expect(morphine?.share).toBe('5 to 10%');
  });

  it('leaves a single figure with nothing marked uncertain', () => {
    const c6g = bands.find((band) => band.id === 'codeine_6_glucuronide');
    expect(c6g?.to).toBe((c6g?.from ?? 0) + 60);
    expect(c6g?.uncertainFrom).toBe(c6g?.to);
    expect(c6g?.share).toBe('about 60%');
  });

  it('gives the unassigned share a band with no number on it', () => {
    const rest = bands.find((band) => band.display === 'grey_unaccounted');
    expect(rest?.id).toBe('remainder');
    // 10 + 60 + 10 of the dose is sourced, so 20 is not.
    expect(rest?.to).toBe(100);
    expect(rest?.from).toBe(80);
    expect(rest?.uncertainFrom).toBe(rest?.from);
    expect(rest?.share).not.toMatch(/\d/);
    expect(rest?.enzyme).toBeNull();
  });

  it('lights the branch that does the work and no other', () => {
    const lit = bands.filter((band) => band.display === 'highlight');
    expect(lit.map((band) => band.id)).toEqual(['morphine']);
    // And it is not the widest band, which is the whole point.
    const widest = [...bands].sort((a, b) => b.to - b.from - (a.to - a.from))[0];
    expect(widest.id).not.toBe('morphine');
  });

  it('names the enzyme and the reaction for every sourced branch', () => {
    for (const band of bands.filter((candidate) => candidate.display !== 'grey_unaccounted')) {
      expect(band.enzyme, band.id).toMatch(/\S/);
      expect(band.reaction, band.id).toMatch(/\S/);
      expect(band.why, band.id).toMatch(/\S/);
    }
  });

  it('refuses a fork without exactly one unassigned branch', () => {
    const branches = CODEINE.fork.branches;
    const twice = [...branches, { ...branches[3], id: 'remainder_2' }];
    expect(() => forkBands(withBranches(twice))).toThrow(/exactly one branch with no figure/);
    const none = branches.filter((branch) => branch.share_pct !== null);
    expect(() => forkBands(withBranches(none))).toThrow(/exactly one branch with no figure/);
  });

  it('refuses sourced branches that claim more than the whole dose', () => {
    const greedy = CODEINE.fork.branches.map((branch) =>
      branch.id === 'codeine_6_glucuronide' ? { ...branch, share_pct: 95 } : branch,
    );
    expect(() => forkBands(withBranches(greedy))).toThrow(/claim 115%/);
  });
});

describe('the words and sources on the fork', () => {
  it('reads a share off the file without doing arithmetic', () => {
    const branch = (share: ForkBranch['share_pct'], qualifier?: string) =>
      ({ ...CODEINE.fork.branches[0], share_pct: share, share_qualifier: qualifier }) as ForkBranch;
    expect(shareWords(branch(60))).toBe('60%');
    expect(shareWords(branch(60, 'approximately'))).toBe('about 60%');
    expect(shareWords(branch([5, 10]))).toBe('5 to 10%');
    expect(shareWords(branch(null))).toBe('no figure in the sources');
  });

  it('cites every source the fork leans on, once each', () => {
    const sources = forkCitations(CODEINE);
    expect(sources.length).toBeGreaterThan(0);
    const urls = sources.map((source) => source.url);
    expect(new Set(urls).size).toBe(sources.length);
    for (const source of sources) {
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.title).toMatch(/\S/);
      // A journal and volume is no name for a link, so those sources carry a short one.
      expect(source.title.length, source.url).toBeLessThan(30);
    }
    // The shares, the enzymes, whose dose it is and the CYP2D6 aside are all accounted for.
    const leanedOn = ['ncbi_codeine', 'wikipathways_wp1604', ...CODEINE.fork.applies_to_src, ...CODEINE.variation.src];
    for (const key of leanedOn) expect(urls, key).toContain(CODEINE.sources[key].url);
  });

  it('says the bar in one sentence: the file’s words for it, then each band and its share', () => {
    expect(barLabel(CODEINE)).toBe(
      'What one oral dose of codeine becomes in the liver, drawn to scale: Morphine, 5 to 10%; Codeine-6-glucuronide, about 60%; Norcodeine, 5 to 10%; The rest of the dose, no figure in the sources.',
    );
    const other = { ...CODEINE, fork: { ...CODEINE.fork, bar_label: 'What a dose of something else becomes' } };
    expect(barLabel(other)).toMatch(/^What a dose of something else becomes, drawn to scale: Morphine, 5 to 10%; /);
  });

  it('cites the source of the bar’s sentence with the rest', () => {
    const elsewhere = {
      ...CODEINE,
      fork: { ...CODEINE.fork, bar_label_src: ['pdb_3tbg'] },
    };
    expect(forkCitations(CODEINE).map((source) => source.url)).not.toContain(CODEINE.sources.pdb_3tbg.url);
    expect(forkCitations(elsewhere).map((source) => source.url)).toContain(CODEINE.sources.pdb_3tbg.url);
  });

  it('refuses a source key the file does not define', () => {
    const branches = CODEINE.fork.branches.map((branch) =>
      branch.id === 'morphine' ? { ...branch, share_src: 'nowhere' } : branch,
    );
    expect(() => forkCitations(withBranches(branches))).toThrow(/not in the sources/);
  });

  it('says out loud that the sourced shares do not reach 100%', () => {
    expect(CODEINE.fork.note).toMatch(/do not sum to 100/);
    const claimed = forkBands(CODEINE)
      .filter((band) => band.display !== 'grey_unaccounted')
      .reduce((sum, band) => sum + (band.to - band.from), 0);
    expect(claimed).toBeLessThan(100);
  });
});

describe('the before and after of the fork', () => {
  const change = heroChange(CODEINE);

  it('turns the drug into the branch that matters', () => {
    expect(change.before.id).toBe(CODEINE.drug.id);
    expect(change.after.id).toBe('morphine');
    expect(forkBands(CODEINE).find((band) => band.display === 'highlight')?.id).toBe(change.after.id);
    expect(change.reaction.enzyme).toBe('CYP2D6');
  });

  it('has a drawing on disk for each side, made by the pipeline', () => {
    for (const molecule of [change.before, change.after]) {
      const path = `public${structureUrl(molecule)}`;
      expect(existsSync(path), path).toBe(true);
      const svg = readFileSync(path, 'utf8');
      // The drawing says which ChEBI entry it came from, and marks the group that changes.
      expect(svg, path).toContain(molecule.chebi);
      expect(svg, path).toContain('#FF7A6B');
      expect(svg, path).toContain(`<title>${molecule.name}</title>`);
    }
  });

  it('refuses a reaction whose molecules have no structure', () => {
    const journey = { ...CODEINE, molecules: CODEINE.molecules.filter((m) => m.id !== 'morphine') };
    expect(() => heroChange(journey)).toThrow(/no structure/);
    const two = { ...CODEINE, reactions: [...CODEINE.reactions, CODEINE.reactions[0]] };
    expect(() => heroChange(two)).toThrow(/2 hero reactions/);
  });
});
