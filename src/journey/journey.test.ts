import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CODEINE } from './codeine';
import { shareRange, thesisOf, type Journey } from './journey';
import { validateJourney } from './validate';

const repoRoot = resolve(__dirname, '../..');
const partIds = (
  JSON.parse(readFileSync(resolve(repoRoot, 'pipeline/anatomy_parts.json'), 'utf8')) as { groups: { id: string }[] }
).groups.map((group) => group.id);

/** A deep copy of the codeine journey to break in one place. */
const copy = (): Journey => structuredClone(CODEINE);

describe('codeine journey data', () => {
  it('sources every claim and uses only hero-body parts', () => {
    expect(validateJourney(CODEINE, partIds)).toEqual([]);
  });

  it('follows the oral route from stomach to liver to brain and kidneys', () => {
    const organs = CODEINE.route.flatMap((step) => step.parts);
    const order = ['stomach', 'small_intestine', 'hepatic_portal_vein', 'liver', 'inferior_vena_cava', 'heart', 'brain', 'kidney'];
    const positions = order.map((part) => organs.indexOf(part));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(organs).not.toContain('splenic_vein'); // a tributary of the portal vein, not on the drug's path
  });

  it('gives the drug a vessel to travel in on every leg after the liver', () => {
    // Before Step 2 task 2 the body had no arteries, so morphine left the liver and
    // arrived at the brain and kidneys through nothing.
    const after = CODEINE.route.filter((step) => step.step >= 6);
    for (const step of after) {
      expect(step.parts.some((part) => /vein|cava|aorta|artery|heart|lung/.test(part)), step.id).toBe(true);
    }
    const toBrain = CODEINE.route.find((step) => step.role === 'site_of_action')!;
    expect(toBrain.parts).toContain('carotid_artery');
    expect(toBrain.parts.indexOf('aorta')).toBeLessThan(toBrain.parts.indexOf('brain'));
  });

  it('keeps the fork honest: morphine is 5 to 10%, and the rest has no invented number', () => {
    const morphine = CODEINE.fork.branches.find((branch) => branch.id === 'morphine');
    expect(morphine && shareRange(morphine.share_pct)).toEqual([5, 10]);
    const rest = CODEINE.fork.branches.find((branch) => branch.display === 'grey_unaccounted');
    expect(rest?.share_pct).toBeNull();
  });

  it('holds the journey’s point in the file: one sentence, as hedged as its sources, with what it leans on', () => {
    // Both sources give the share as approximate, so the sentence does: "about", and the fork's own range.
    expect(CODEINE.thesis.headline).toBe('Only about 5 to 10% of a codeine dose becomes morphine, and the pain relief depends on that thin branch.');
    const [low, high] = shareRange(CODEINE.fork.branches.find((branch) => branch.display === 'highlight')!.share_pct)!;
    expect(CODEINE.thesis.headline).toContain(`about ${low} to ${high}%`);
    // As the panel shows it: the sentence, and each source under its short name.
    expect(thesisOf(CODEINE)).toEqual({
      headline: CODEINE.thesis.headline,
      sources: [
        { title: 'NCBI summary', url: CODEINE.sources.ncbi_codeine.url },
        { title: 'FDA label', url: CODEINE.sources.fda_codeine_solution.url },
      ],
    });
    // A source named twice is linked once, and one the file does not hold is no source.
    const twice = copy();
    twice.thesis.src = ['fda_codeine_solution', 'ncbi_codeine', 'fda_codeine_solution'];
    expect(thesisOf(twice).sources.map((source) => source.title)).toEqual(['FDA label', 'NCBI summary']);
    const unknown = copy();
    unknown.thesis.src = ['no_such_source'];
    expect(() => thesisOf(unknown)).toThrow('the thesis cites "no_such_source", which is not in the sources');
    expect(validateJourney(unknown, partIds)).toEqual(['thesis.src: unknown source "no_such_source"']);

    // It heads the panel, so a journey without the sentence, or without a source for it, is not fit to show.
    const silent = copy();
    silent.thesis.headline = '';
    expect(validateJourney(silent, partIds)).toEqual(['thesis: needs its sentence and a source for it']);
    const unsourced = copy();
    unsourced.thesis.src = [];
    expect(validateJourney(unsourced, partIds)).toEqual(['thesis.src: empty source list', 'thesis: needs its sentence and a source for it']);
    const bare = copy();
    delete (bare.thesis as Partial<Journey['thesis']>).src;
    expect(validateJourney(bare, partIds)).toEqual(['thesis: needs its sentence and a source for it']);
    const pointless = copy();
    delete (pointless as Partial<Journey>).thesis;
    expect(validateJourney(pointless, partIds)).toEqual(['thesis: needs its sentence and a source for it']);
  });

  it('flags a claim that rests on "basis"', () => {
    const journey = copy();
    (journey.route[1] as unknown as Record<string, unknown>).basis = 'general pharmacology';
    expect(validateJourney(journey, partIds)).toContain('route[1].basis: a claim rests on "basis" instead of a source');
  });

  it('flags an unknown source and a step with none', () => {
    const journey = copy();
    journey.route[0].src = ['no_such_source'];
    journey.route[2].src = [];
    const problems = validateJourney(journey, partIds);
    expect(problems).toContain('route[0].src: unknown source "no_such_source"');
    expect(problems).toContain('route[2] (absorb): no source');
  });

  it('tells hepatic clearance from renal clearance', () => {
    expect(CODEINE.site_of_clearance.map((site) => [site.organ, site.label])).toEqual([
      ['liver', 'Hepatic clearance'],
      ['kidney', 'Renal clearance'],
    ]);
    const journey = copy();
    journey.site_of_clearance[1].label = 'Hepatic clearance';
    expect(validateJourney(journey, partIds)).toContain('site_of_clearance: two sites share a label');
  });

  it('keeps the sex-differences draft tied to real route steps and out of the app for now', () => {
    const sex = CODEINE.sex_differences!;
    expect(sex.status).toMatch(/not shown/i);
    expect(sex.findings.length).toBeGreaterThan(0);
    // A finding about another drug, or a general one, must say so.
    for (const finding of sex.findings) expect(finding.limit).not.toBe('');
    expect(sex.findings.filter((finding) => finding.strength === 'measured').length).toBeGreaterThan(0);

    const journey = copy();
    journey.sex_differences!.findings[0].bears_on = ['no_such_step'];
    journey.sex_differences!.findings[1].limit = '';
    const problems = validateJourney(journey, partIds);
    expect(problems).toContain('sex_differences.findings[0]: "no_such_step" is not a route step');
    expect(problems).toContain('sex_differences.findings[1]: no limit given');
  });

  it('names what travels in the file, and flags a step whose agent has no name', () => {
    expect(CODEINE.agents).toEqual({
      codeine: 'Codeine',
      morphine: 'Morphine',
      codeine_and_metabolites: 'Codeine and its metabolites',
    });
    const journey = copy();
    journey.route[5].agent = 'something_else';
    expect(validateJourney(journey, partIds)).toEqual(['route[5] (outflow): "something_else" has no name in agents']);
    const unnamed = copy();
    unnamed.agents.morphine = '';
    expect(validateJourney(unnamed, partIds).filter((problem) => problem.includes('agents'))).toHaveLength(
      CODEINE.route.filter((step) => step.agent === 'morphine').length,
    );
  });

  it('holds the bar’s sentence and the aside’s name in the file, each with words, and the sentence with a source', () => {
    expect(CODEINE.fork.bar_label).toBe('What one oral dose of codeine becomes in the liver');
    expect(CODEINE.variation.label).toBe('CYP2D6 and how much morphine a person makes');
    const silent = copy();
    silent.fork.bar_label = '';
    expect(validateJourney(silent, partIds)).toEqual(['fork.bar_label: needs its words and a source for them']);
    const unsourced = copy();
    unsourced.fork.bar_label_src = [];
    expect(validateJourney(unsourced, partIds)).toEqual([
      'fork.bar_label_src: empty source list',
      'fork.bar_label: needs its words and a source for them',
    ]);
    const nameless = copy();
    nameless.variation.label = '';
    expect(validateJourney(nameless, partIds)).toEqual(['variation: needs a label, the name of the aside for a reader who cannot see it']);
  });

  it('flags a line under the fork that has lost its source', () => {
    const journey = copy();
    delete (journey.fork as Partial<Journey['fork']>).applies_to_src;
    expect(validateJourney(journey, partIds)).toContain('fork.applies_to: needs its words and a source for them');
  });

  it('holds the enzyme close-up to its label: sourced, required, and naming both drugs', () => {
    const closeup = CODEINE.enzyme_closeup;
    expect(closeup.ligand_is_the_drug_in_this_journey).toBe(false);
    expect(closeup.honesty_label_required_in_ui).toBe(true);

    const unsourced = copy();
    unsourced.enzyme_closeup.honesty_label_src = [];
    delete (unsourced.enzyme_closeup as Partial<Journey['enzyme_closeup']>).caption_src;
    expect(validateJourney(unsourced, partIds)).toEqual(
      expect.arrayContaining([
        'enzyme_closeup.honesty_label: needs its words and a source for them',
        'enzyme_closeup.caption: needs its words and a source for them',
      ]),
    );

    const optional = copy();
    optional.enzyme_closeup.honesty_label_required_in_ui = false;
    expect(validateJourney(optional, partIds)).toEqual(['enzyme_closeup: the pocket holds another drug, so its label must be required on screen']);

    // A label that names only one of the two drugs does not say the thing it is there to say.
    for (const label of ['The drug in this pocket is thioridazine.', 'No structure holds codeine.']) {
      const vague = copy();
      vague.enzyme_closeup.honesty_label = label;
      expect(validateJourney(vague, partIds)).toEqual(['enzyme_closeup.honesty_label: must name the drug in the pocket and the drug of the journey']);
    }

    // Were the crystal to hold the journey's own drug, there would be nothing to disown.
    const same = copy();
    same.enzyme_closeup.ligand_is_the_drug_in_this_journey = true;
    same.enzyme_closeup.honesty_label_required_in_ui = false;
    same.enzyme_closeup.honesty_label = 'The drug in this pocket is codeine.';
    expect(validateJourney(same, partIds)).toEqual([]);
  });

  it('flags a close-up whose picture is not the atlas’s own file, or whose molecules lack names', () => {
    const elsewhere = copy();
    elsewhere.enzyme_closeup.scene.url = 'https://example.org/scene.mvsj';
    elsewhere.enzyme_closeup.structure.url = '/structures/../secret.cif';
    expect(validateJourney(elsewhere, partIds)).toEqual([
      'enzyme_closeup.structure.url: not a file in /structures/',
      'enzyme_closeup.scene.url: not a file in /structures/',
    ]);

    const unnamed = copy();
    unnamed.enzyme_closeup.ligands[1].label = '';
    expect(validateJourney(unnamed, partIds)).toEqual(['enzyme_closeup: every molecule drawn needs a label']);
    const noHeme = copy();
    noHeme.enzyme_closeup.scene.heme_label = '';
    expect(validateJourney(noHeme, partIds)).toEqual(['enzyme_closeup: every molecule drawn needs a label']);

    const twins = copy();
    twins.enzyme_closeup.ligands[1].label = twins.enzyme_closeup.ligands[0].label;
    expect(validateJourney(twins, partIds)).toEqual(['enzyme_closeup.ligands: two molecules share a label']);
  });

  it('holds the way down to the fork, the branch that matters and the enzyme the close-up shows', () => {
    const way = CODEINE.way_down;
    expect(way.stops.map((stop) => [stop.id, stop.picture])).toEqual([
      ['liver', 'body_model'],
      ['cell', 'drawing'],
      ['membrane', 'drawing'],
      ['pocket', 'crystal_structure'],
    ]);

    const elsewhere = copy();
    elsewhere.way_down.from_step = 'stomach';
    expect(validateJourney(elsewhere, partIds)).toEqual(['way_down: must leave from the fork step, looking at the liver']);
    const wrongOrgan = copy();
    wrongOrgan.way_down.stops[0].part = 'kidney';
    expect(validateJourney(wrongOrgan, partIds)).toEqual(['way_down: must leave from the fork step, looking at the liver']);
    const noSuchPart = copy();
    noSuchPart.way_down.stops[0].part = 'hepatocyte';
    expect(validateJourney(noSuchPart, partIds)).toContain('way_down.liver: "hepatocyte" is not a hero-body part');

    // The glucuronide branch is the big one, but it is not the one whose enzyme the close-up shows.
    for (const branch of ['codeine_6_glucuronide', 'norcodeine', 'no_such_branch']) {
      const other = copy();
      other.way_down.from_branch = branch;
      expect(validateJourney(other, partIds)).toEqual(['way_down: must follow the highlighted branch, down to the enzyme the close-up shows']);
    }
    const otherEnzyme = copy();
    otherEnzyme.enzyme_closeup.enzyme = 'CYP3A4';
    expect(validateJourney(otherEnzyme, partIds)).toEqual(['way_down: must follow the highlighted branch, down to the enzyme the close-up shows']);

    const reordered = copy();
    const stops = reordered.way_down.stops as unknown[];
    [stops[1], stops[2]] = [stops[2], stops[1]];
    expect(validateJourney(reordered, partIds)).toContain('way_down: needs its four stops in order: liver, cell, membrane, pocket');

    const ownWords = copy();
    (ownWords.way_down.stops[3] as { title_from: string }).title_from = 'way_down';
    expect(validateJourney(ownWords, partIds)).toEqual(['way_down.pocket: the last stop is the enzyme close-up and takes its words from it']);
  });

  it('flags a stop with no source for its words, and a picture that does not say what kind it is', () => {
    const unsourced = copy();
    unsourced.way_down.stops[0].caption_src = [];
    unsourced.way_down.stops[2].caption = '';
    unsourced.way_down.stops[3].picture_label = '';
    expect(validateJourney(unsourced, partIds)).toEqual(
      expect.arrayContaining([
        'way_down.liver: needs a title, a caption and a source for it',
        'way_down.membrane: needs a title, a caption and a source for it',
        'way_down.pocket: must say what kind of picture it is',
      ]),
    );
  });

  it('makes each drawing say what in it is to scale, and name what it draws', () => {
    for (const index of [1, 2] as const) {
      const id = CODEINE.way_down.stops[index].id;
      const silent = copy();
      silent.way_down.stops[index].to_scale = '';
      expect(validateJourney(silent, partIds)).toContain(`way_down.${id}: a drawing must say what in it is to scale, with a source`);
      const unsourced = copy();
      unsourced.way_down.stops[index].to_scale_src = [];
      expect(validateJourney(unsourced, partIds)).toContain(`way_down.${id}: a drawing must say what in it is to scale, with a source`);
      const passedOff = copy();
      (passedOff.way_down.stops[index] as { picture: string }).picture = 'micrograph';
      expect(validateJourney(passedOff, partIds)).toEqual([`way_down.${id}: a drawing must say what in it is to scale, with a source`]);
    }
    const unnamed = copy();
    unnamed.way_down.stops[1].labels.nucleus = '';
    unnamed.way_down.stops[2].labels_src = [];
    expect(validateJourney(unnamed, partIds)).toEqual(
      expect.arrayContaining(['way_down.cell: every name in the drawing needs its words and a source', 'way_down.membrane: every name in the drawing needs its words and a source']),
    );
  });

  it('holds the figures in the way down’s words to the figures its drawings are made to', () => {
    const [, cell, membrane] = CODEINE.way_down.stops;
    expect(cell.width_um).toEqual([20, 30]);
    expect(membrane.bilayer_nm).toBe(3.75);
    expect(membrane.enzyme_widest_nm).toBe(7);

    for (const width of [19, 31, 0]) {
      const outside = copy();
      outside.way_down.stops[1].drawn_width_um = width;
      expect(validateJourney(outside, partIds)).toContain('way_down.cell: the width it is drawn to must lie in the range its source gives');
    }
    const redrawn = copy();
    redrawn.way_down.stops[1].drawn_width_um = 28;
    expect(validateJourney(redrawn, partIds)).toEqual(['way_down.cell.to_scale: must give the width the drawing uses']);
    const remeasured = copy();
    remeasured.way_down.stops[1].width_um = [20, 28];
    expect(validateJourney(remeasured, partIds)).toEqual(['way_down.cell.caption: must give the range of widths the file holds']);

    const thicker = copy();
    thicker.way_down.stops[2].bilayer_nm = 4.6;
    expect(validateJourney(thicker, partIds)).toEqual(['way_down.membrane.caption: must give 4.6 nm, rounded, as the file holds it']);
    const wider = copy();
    wider.way_down.stops[2].enzyme_widest_nm = 7.6;
    wider.way_down.stops[2].enzyme_widest_angstrom = 76;
    expect(validateJourney(wider, partIds)).toEqual(['way_down.membrane.caption: must give 7.6 nm, rounded, as the file holds it']);
    const mistyped = copy();
    mistyped.way_down.stops[2].enzyme_widest_angstrom = 6.95;
    expect(validateJourney(mistyped, partIds)).toEqual(['way_down.membrane: the enzyme\'s width in nanometres is not its width in ångströms']);

    // A membrane drawn thicker than the enzyme is wide would not be a step down in size.
    const upsideDown = copy();
    upsideDown.way_down.stops[2].bilayer_nm = 7.2;
    upsideDown.way_down.stops[2].caption = upsideDown.way_down.stops[2].caption.replace('about 4 nm', 'about 7 nm');
    expect(validateJourney(upsideDown, partIds)).toEqual(['way_down: each stop must be smaller than the last']);
  });

  it('flags a part the hero body does not have', () => {
    const journey = copy();
    journey.route[0].parts = ['mouth'];
    expect(validateJourney(journey, partIds)).toContain('route[0] (swallow): "mouth" is not a hero-body part');
  });

  it('flags shares over 100% and a remainder given a number', () => {
    const journey = copy();
    journey.fork.branches[1].share_pct = 95;
    const rest = journey.fork.branches.find((branch) => branch.display === 'grey_unaccounted')!;
    rest.share_pct = 10;
    const problems = validateJourney(journey, partIds);
    expect(problems).toContain('fork: sourced shares reach 115%, over 100%');
    expect(problems).toContain('fork: needs exactly one "not accounted for" branch, with no share');
  });
});
