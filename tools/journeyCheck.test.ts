// @vitest-environment node
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Plugin, UserConfig } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import type { Journey } from '../src/journey/journey';
import config from '../vite.config';
import journeyCheck, { JOURNEY_FILES, journeyProblems } from './journeyCheck';

const repoRoot = resolve(__dirname, '..');
const CODEINE = 'data/codeine.json';
const made: string[] = [];

/** A folder laid out as the repository is, holding the body's parts and a codeine file changed by `change`. */
function rootWith(change: (journey: Journey) => void): string {
  const root = mkdtempSync(join(tmpdir(), 'journey-check-'));
  made.push(root);
  for (const folder of ['data', 'pipeline']) mkdirSync(join(root, folder));
  cpSync(resolve(repoRoot, 'pipeline/anatomy_parts.json'), join(root, 'pipeline/anatomy_parts.json'));
  const journey = JSON.parse(readFileSync(resolve(repoRoot, CODEINE), 'utf8')) as Journey;
  change(journey);
  writeFileSync(join(root, CODEINE), JSON.stringify(journey));
  return root;
}

/** Runs the build's first hook on `root` and gives back what it stopped the build with, if it did. */
function buildStartIn(root: string, plugin: Plugin = journeyCheck()): string | undefined {
  const hooks = plugin as unknown as { configResolved(config: { root: string }): void; buildStart(this: { error(message: string): never }): void };
  hooks.configResolved({ root });
  try {
    hooks.buildStart.call({
      error(message: string): never {
        throw new Error(message);
      },
    });
  } catch (error) {
    return (error as Error).message;
  }
  return undefined;
}

afterEach(() => {
  for (const root of made.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe('the check the build makes of the journey files', () => {
  it('finds nothing wrong with the files as they stand, so the build goes on', () => {
    expect(JOURNEY_FILES).toContain(CODEINE);
    for (const file of JOURNEY_FILES) expect(journeyProblems(repoRoot, file)).toEqual([]);
    expect(buildStartIn(repoRoot)).toBeUndefined();
    // The copy the other tests break is sound until they break it, so what they find is what they did.
    expect(buildStartIn(rootWith(() => {}))).toBeUndefined();
  });

  it('stops the build on a file that breaks a rule, naming the file and every problem', () => {
    const root = rootWith((journey) => {
      journey.route[0].src = ['no_such_source'];
      journey.fork.applies_to_src = [];
    });
    const said = buildStartIn(root);
    expect(said).toMatch(/^data\/codeine\.json breaks its own rules, so nothing is built from it:\n/);
    expect(said).toContain('\n  - route[0].src: unknown source "no_such_source"');
    expect(said).toContain('\n  - fork.applies_to: needs its words and a source for them');
  });

  it('reads the files under the root the build was given, not under the folder it was started from', () => {
    const root = rootWith((journey) => {
      (journey.route[1] as unknown as Record<string, unknown>).basis = 'general pharmacology';
    });
    expect(journeyProblems(root, CODEINE)).toEqual(['route[1].basis: a claim rests on "basis" instead of a source']);
    expect(journeyProblems(repoRoot, CODEINE)).toEqual([]);
  });

  it('stops the build on a file it cannot read as a journey at all', () => {
    const noRoute = rootWith((journey) => {
      delete (journey as Partial<Journey>).route;
    });
    expect(buildStartIn(noRoute)).toMatch(/data\/codeine\.json breaks its own rules[^]*\n {2}- could not be checked: /);

    const notJson = rootWith(() => {});
    writeFileSync(join(notJson, CODEINE), '{ "drug": ');
    expect(buildStartIn(notJson)).toContain('could not be checked: ');

    const gone = rootWith(() => {});
    rmSync(join(gone, CODEINE));
    expect(buildStartIn(gone)).toContain('could not be checked: ');
  });

  it('checks every file it is given', () => {
    const root = rootWith((journey) => {
      (journey.site_of_action as { display_colour: string }).display_colour = 'teal';
    });
    cpSync(resolve(repoRoot, CODEINE), join(root, 'data/sound.json'));
    expect(buildStartIn(root, journeyCheck(['data/sound.json']))).toBeUndefined();
    expect(buildStartIn(root, journeyCheck(['data/sound.json', CODEINE]))).toContain('site_of_action: must be coral');
  });

  it('is part of the build, and only of the build', () => {
    const plugins = ((config as UserConfig).plugins ?? []).flat() as Plugin[];
    const check = plugins.find((plugin) => plugin?.name === 'atlas:journey-check');
    expect(check?.apply).toBe('build');
  });
});
