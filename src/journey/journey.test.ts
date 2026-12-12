import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CODEINE, shareRange, type Journey } from './journey';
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

  it('flags a line under the fork that has lost its source', () => {
    const journey = copy();
    delete (journey.fork as Partial<Journey['fork']>).applies_to_src;
    expect(validateJourney(journey, partIds)).toContain('fork.applies_to: needs its words and a source for them');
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
