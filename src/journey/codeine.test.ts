// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JOURNEY_FILES } from '../../tools/journeyCheck';

const repoRoot = resolve(__dirname, '../..');

/** Every module of the app and its tests, by its path under src/, with what it imports. */
const MODULES = (readdirSync(resolve(repoRoot, 'src'), { recursive: true }) as string[])
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => {
    const source = readFileSync(resolve(repoRoot, 'src', file), 'utf8');
    const imports = [...source.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)'([^']+)'/g)].map((match) => match[1]);
    return { file, imports, test: /\.test\.tsx?$/.test(file) };
  });
/** The modules that import one whose address ends this way. */
const readers = (ending: RegExp) => MODULES.filter((module) => module.imports.some((address) => ending.test(address))).map((module) => module.file);
const app = (files: string[]) => files.filter((file) => !/\.test\.tsx?$/.test(file));

describe('who reads the codeine journey', () => {
  it('finds the imports it is looking through', () => {
    expect(MODULES.length).toBeGreaterThan(40);
    expect(MODULES.find((module) => module.file === 'App.tsx')?.imports).toContain('./scene/SceneView');
    // An import() written across lines, as the views write theirs.
    expect(MODULES.find((module) => module.file === 'scene/SceneView.tsx')?.imports).toContain('../waydown/WayDownView');
  });

  it('is read by the app’s shell alone, so every view shows the journey it is handed', () => {
    // The stand-in is made from it, and only tests read the stand-in: see below.
    expect(app(readers(/\/codeine$/))).toEqual(['App.tsx', 'journey/standIn.ts']);
  });

  it('keeps its two files in one module', () => {
    expect(readers(/data\/[\w-]+\.json$/)).toEqual(['journey/codeine.ts']);
    expect(readers(/-path\.json$/)).toEqual(['journey/codeine.ts']);
  });

  it('leaves the stand-in for a second drug to the tests', () => {
    const reading = readers(/\/standIn$/);
    expect(reading.length).toBeGreaterThan(0);
    expect(app(reading)).toEqual([]);
  });

  it('is in the list of files the build checks, with every other journey file there is', () => {
    const files = readdirSync(resolve(repoRoot, 'data'))
      .filter((file) => file.endsWith('.json'))
      .map((file) => `data/${file}`);
    expect(files).toContain('data/codeine.json');
    expect([...JOURNEY_FILES].sort()).toEqual(files.sort());
  });
});
