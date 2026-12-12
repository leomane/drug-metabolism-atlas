/**
 * Checks a drug journey file against the rule it states: every claim the app
 * shows carries a source. Returns one line per problem; an empty list means
 * the file is fit to show. Used by the tests only.
 */

import { shareRange, type Journey } from './journey';

/** Fields whose value is a source key, or a list of them. */
const SOURCE_FIELD = /(^|_)src$/;
/** The one place `basis` may appear: the file's own description of retired fields. */
const README = 'how_to_read_this_file';

function sourceKeys(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [value];
}

/** Every `…src` field must name known sources, and no claim may rest on `basis` alone. */
function checkFields(node: unknown, path: string, sources: Record<string, unknown>, problems: string[]): void {
  if (Array.isArray(node)) {
    node.forEach((item, index) => checkFields(item, `${path}[${index}]`, sources, problems));
    return;
  }
  if (node === null || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node)) {
    const at = path ? `${path}.${key}` : key;
    if (key === README) continue;
    if (key === 'basis') problems.push(`${at}: a claim rests on "basis" instead of a source`);
    if (SOURCE_FIELD.test(key) && value !== null) {
      const keys = sourceKeys(value);
      if (keys.length === 0) problems.push(`${at}: empty source list`);
      for (const source of keys) {
        if (typeof source !== 'string' || !(source in sources)) problems.push(`${at}: unknown source ${JSON.stringify(source)}`);
      }
    }
    if (key !== 'sources') checkFields(value, at, sources, problems);
  }
}

export function validateJourney(journey: Journey, partIds: readonly string[]): string[] {
  const problems: string[] = [];
  const { route, fork, sources } = journey;

  for (const [key, source] of Object.entries(sources)) {
    if (!source.title) problems.push(`sources.${key}: no title`);
    if (!/^https:\/\//.test(source.url ?? '')) problems.push(`sources.${key}: url is not https`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(source.read ?? '')) problems.push(`sources.${key}: no read date`);
  }
  checkFields(journey, '', sources, problems);

  // The route: numbered in order, unique ids, a caption and a source on every step, only real body parts.
  const ids = new Set<string>();
  route.forEach((step, index) => {
    const at = `route[${index}] (${step.id})`;
    if (step.step !== index + 1) problems.push(`${at}: step ${step.step} is out of order`);
    if (ids.has(step.id)) problems.push(`${at}: duplicate id`);
    ids.add(step.id);
    if (!step.title || !step.caption) problems.push(`${at}: no title or caption`);
    if (!Array.isArray(step.src) || step.src.length === 0) problems.push(`${at}: no source`);
    for (const part of step.parts) {
      if (!partIds.includes(part)) problems.push(`${at}: "${part}" is not a hero-body part`);
    }
  });
  const stepsWith = (organ: string) => route.filter((step) => step.parts.includes(organ));

  const forkSteps = route.filter((step) => step.fork);
  if (forkSteps.length !== 1 || !forkSteps[0].parts.includes(fork.organ)) {
    problems.push(`route: needs exactly one fork step, in the ${fork.organ}`);
  }
  const action = journey.site_of_action;
  if (!route.some((step) => step.role === 'site_of_action' && step.parts.includes(action.organ))) {
    problems.push(`route: no site-of-action step in the ${action.organ}`);
  }
  if (action.display_colour !== 'coral') problems.push('site_of_action: must be coral');
  for (const site of journey.site_of_clearance) {
    if (stepsWith(site.organ).length === 0) problems.push(`site_of_clearance: the route never reaches the ${site.organ}`);
    if (site.display_colour !== 'teal') problems.push(`site_of_clearance (${site.organ}): must be teal`);
    // Metabolism and excretion are both clearance, so each site says which it is.
    if (!/ clearance$/.test(site.label)) problems.push(`site_of_clearance (${site.organ}): label must name the kind of clearance`);
  }
  if (new Set(journey.site_of_clearance.map((site) => site.label)).size !== journey.site_of_clearance.length) {
    problems.push('site_of_clearance: two sites share a label');
  }
  if (journey.variation.phenotypes.length < 2) problems.push('variation: needs at least two phenotypes');

  // Optional: a drug with nothing sourced to say about sex gets no entry at all.
  const sex = journey.sex_differences;
  if (sex) {
    if (sex.findings.length === 0) problems.push('sex_differences: an entry with no findings; leave it out instead');
    for (const [index, finding] of sex.findings.entries()) {
      for (const step of finding.bears_on) {
        if (!ids.has(step)) problems.push(`sex_differences.findings[${index}]: "${step}" is not a route step`);
      }
      // Every finding says how strong it is and what it cannot show, so a general
      // result or one about another drug can never read as a fact about this one.
      if (!['measured', 'inferred', 'context'].includes(finding.strength)) {
        problems.push(`sex_differences.findings[${index}]: strength must be measured, inferred or context`);
      }
      if (!finding.limit) problems.push(`sex_differences.findings[${index}]: no limit given`);
    }
  }

  // The fork's two lines of prose are claims like any other: each needs its words and its source.
  for (const line of ['applies_to', 'after'] as const) {
    if (!fork[line] || !fork[`${line}_src`]?.length) problems.push(`fork.${line}: needs its words and a source for them`);
  }

  // The fork: every share sourced, one honest remainder with no number, and the numbers leave room for it.
  const remainders = fork.branches.filter((branch) => branch.display === 'grey_unaccounted');
  if (remainders.length !== 1 || remainders[0].share_pct !== null) {
    problems.push('fork: needs exactly one "not accounted for" branch, with no share');
  }
  if (fork.branches.filter((branch) => branch.display === 'highlight').length !== 1) {
    problems.push('fork: needs exactly one highlighted branch');
  }
  let low = 0;
  let high = 0;
  for (const branch of fork.branches) {
    if (branch.display === 'grey_unaccounted') continue;
    const range = shareRange(branch.share_pct);
    if (range === null || branch.share_src === null) {
      problems.push(`fork.${branch.id}: a shown branch needs a share and its source`);
      continue;
    }
    if (range[0] < 0 || range[0] > range[1]) problems.push(`fork.${branch.id}: bad share range`);
    low += range[0];
    high += range[1];
  }
  if (high > 100) problems.push(`fork: sourced shares reach ${high}%, over 100%`);
  if (low >= 100) problems.push('fork: sourced shares leave nothing unaccounted, so drop the grey branch');

  return problems;
}
