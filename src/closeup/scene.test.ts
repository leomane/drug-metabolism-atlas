import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MVSData } from 'molstar/lib/commonjs/extensions/mvs/mvs-data';
import { Camera } from 'molstar/lib/commonjs/mol-canvas3d/camera';
import molstar from 'molstar/package.json';
import { describe, expect, it } from 'vitest';
import { CODEINE } from '../journey/journey';

/**
 * The scene is written by the pipeline (pipeline/enzyme_closeup.py, whose own
 * tests hold what it draws) and read by Mol*. These two checks stand between
 * them: Mol* takes the file for a MolViewSpec scene, and the file asks for
 * the atoms at the address the data file gives.
 */
const closeup = CODEINE.enzyme_closeup;
const text = readFileSync(resolve(__dirname, '../../public', `.${closeup.scene.url}`), 'utf8');

describe('the close-up’s scene file', () => {
  it('is a MolViewSpec scene by Mol*’s own reading', () => {
    const scene = MVSData.fromMVSJ(text);
    expect(MVSData.validationIssues(scene)).toBeUndefined();
    expect(MVSData.isValid(scene)).toBe(true);
    // The validator is not a rubber stamp: a node it does not know is refused.
    const broken = MVSData.fromMVSJ(text.replace('"kind": "camera"', '"kind": "lens"'));
    expect(MVSData.isValid(broken, { noExtra: true })).toBe(false);
  });

  it('was laid out for the lens and the lettering of the Mol* that draws it', () => {
    // The pipeline places each name by working out where Mol* will draw it. That
    // rests on two things about Mol* which the pipeline cannot see for itself.
    const script = readFileSync(resolve(__dirname, '../../pipeline/enzyme_closeup.py'), 'utf8');
    const degrees = Number(/^LENS = math\.radians\((\d+)\)$/m.exec(script)?.[1]);
    expect(Camera.createDefaultSnapshot().fov).toBeCloseTo((degrees * Math.PI) / 180, 12);
    // TALL, LETTER and AIR were read from this version's text builder and checked by eye.
    // When Mol* is updated, look at the picture again before changing this line.
    expect(molstar.version).toBe('5.14.0');
    expect(script).toMatch(/mol-geo\/geometry\/text, in\n# 5\.14\)/);
  });

  it('asks for the atoms beside itself, at the address the data file gives', () => {
    const downloads = [...text.matchAll(/"kind": "download",\s*"params": \{\s*"url": "([^"]+)"/g)].map((match) => match[1]);
    expect(downloads).toHaveLength(1);
    // PocketScene gives Mol* the scene's own address to work the relative one out from.
    expect(new URL(downloads[0], new URL(closeup.scene.url, 'https://atlas.invalid')).pathname).toBe(closeup.structure.url);
  });
});
