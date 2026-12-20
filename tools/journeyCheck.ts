/**
 * Stops the build when a journey file breaks its own rules.
 *
 * The rule in data/codeine.json is that the app shows a claim only if the
 * file holds it with a source. validateJourney() holds a file to that and to
 * the rest of its rules. The tests run it, but a deploy is made from a build,
 * and nothing makes a person run the tests first. So the build runs it too,
 * and builds nothing from a file that fails.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import type { Journey } from '../src/journey/journey';
import { validateJourney } from '../src/journey/validate';

/**
 * Every journey file the app shows. A second drug's file is listed here, and read by a module of its own beside
 * src/journey/codeine.ts. src/journey/codeine.test.ts fails while a file in data/ is not in this list.
 */
export const JOURNEY_FILES: readonly string[] = ['data/codeine.json'];
/** The body's parts, which are the only organs a journey may name. */
const PARTS_FILE = 'pipeline/anatomy_parts.json';

/** What is wrong with one journey file as it stands on disk, a line for each problem. An empty list means it is fit to build from. */
export function journeyProblems(root: string, file: string): string[] {
  try {
    const read = (path: string): unknown => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
    const parts = (read(PARTS_FILE) as { groups: { id: string }[] }).groups.map((group) => group.id);
    return validateJourney(read(file) as Journey, parts);
  } catch (error) {
    // Not there, not JSON, or so far from a journey that the rules cannot be read against it.
    return [`could not be checked: ${error instanceof Error ? error.message : String(error)}`];
  }
}

export default function journeyCheck(files: readonly string[] = JOURNEY_FILES): Plugin {
  let root = process.cwd();
  return {
    name: 'atlas:journey-check',
    apply: 'build',
    configResolved(config) {
      root = config.root;
    },
    buildStart() {
      for (const file of files) {
        const problems = journeyProblems(root, file);
        if (problems.length === 0) continue;
        this.error(`${file} breaks its own rules, so nothing is built from it:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
      }
    },
  };
}
