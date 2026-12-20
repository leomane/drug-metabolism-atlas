import { describe, expect, it } from 'vitest';
import { CODEINE } from '../journey/codeine';
import type { Journey } from '../journey/journey';
import { closeupOf } from './closeup';

const CLOSEUP = closeupOf(CODEINE);

const copy = (): Journey => structuredClone(CODEINE);

describe('the enzyme close-up, as the page words it', () => {
  it('says which drug is in the pocket in the data file’s own words', () => {
    expect(CLOSEUP.label).toBe(CODEINE.enzyme_closeup.honesty_label);
    expect(CLOSEUP.label).toMatch(/thioridazine/);
    expect(CLOSEUP.label).toMatch(/no structure of codeine/);
    expect(CLOSEUP.caption).toBe(CODEINE.enzyme_closeup.caption);
    expect(CLOSEUP.title).toBe('Inside CYP2D6');
    expect(CLOSEUP.entry).toBe('PDB 3TBG · 2.1 Å');
  });

  it('cites what the label and the caption lean on, each source once, the label’s first', () => {
    const { honesty_label_src: label, caption_src: caption } = CODEINE.enzyme_closeup;
    const keys = [...new Set([...label, ...caption])];
    // The two lists share a source, so a plain join would cite it twice.
    expect(keys.length).toBeLessThan(label.length + caption.length);
    expect(CLOSEUP.sources.map((source) => source.url)).toEqual(keys.map((key) => CODEINE.sources[key].url));
    for (const source of CLOSEUP.sources) {
      expect(source.title).not.toBe('');
      expect(source.url).toMatch(/^https:\/\//);
    }
  });

  it('refuses a close-up that cites a source the file does not hold', () => {
    const journey = copy();
    journey.enzyme_closeup.caption_src = ['no_such_source'];
    expect(() => closeupOf(journey)).toThrow(/the enzyme close-up cites "no_such_source"/);
  });

  it('describes the picture for a reader who cannot see it, counting the molecules', () => {
    expect(CLOSEUP.picture).toBe('CYP2D6 drawn as a ribbon, with its heme and 2 molecules of thioridazine bound.');
    const journey = copy();
    journey.enzyme_closeup.ligands.pop();
    expect(closeupOf(journey).picture).toBe('CYP2D6 drawn as a ribbon, with its heme and one molecule of thioridazine bound.');
  });

  it('credits the entry by its DOI, and points at what was cut from it', () => {
    expect(CLOSEUP.credit).toEqual({
      entry: 'PDB 3TBG',
      entryUrl: 'https://doi.org/10.2210/pdb3tbg/pdb',
      licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      changesUrl: '/structures/LICENSE',
    });
    expect(CLOSEUP.sceneUrl).toBe('/structures/cyp2d6-3tbg.mvsj');
  });
});
