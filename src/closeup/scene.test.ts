import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MVSData } from 'molstar/lib/commonjs/extensions/mvs/mvs-data';
import { Camera } from 'molstar/lib/commonjs/mol-canvas3d/camera';
import { Viewport } from 'molstar/lib/commonjs/mol-canvas3d/camera/util';
import { Vec3 } from 'molstar/lib/commonjs/mol-math/linear-algebra/3d/vec3';
import { Vec4 } from 'molstar/lib/commonjs/mol-math/linear-algebra/3d/vec4';
import molstar from 'molstar/package.json';
import { describe, expect, it } from 'vitest';
import { CODEINE } from '../journey/journey';
import { distanceForSpan, furtherBack, spanAtDistance } from './pocketCamera';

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

  it('opens on a view as wide as the data file says, which the way down arrives at', () => {
    const scene = JSON.parse(text) as { root: { children: { kind: string; params: { target: number[]; position: number[] } }[] } };
    const { target, position } = scene.root.children.find((node) => node.kind === 'camera')!.params;
    // MolViewSpec's camera stands twice the view's radius from its target, and Mol* then stands where a ball of that radius fits its lens.
    const radius = Math.hypot(...position.map((value, axis) => value - target[axis])) / 2;
    const lens = Camera.createDefaultSnapshot().fov;
    const span = spanAtDistance(radius / Math.sin(lens / 2), lens, 900, 600);
    expect(Math.abs(span - closeup.scene.span_angstrom)).toBeLessThan(0.05);
  });

  it('puts a span across the shorter side of the picture, by Mol*’s own camera', () => {
    const span = closeup.scene.span_angstrom;
    for (const [width, height] of [
      [900, 600],
      [390, 424],
      [600, 900],
    ]) {
      const camera = new Camera();
      Viewport.set(camera.viewport, 0, 0, width, height);
      const distance = distanceForSpan(span, camera.state.fov, width, height);
      camera.setState({ target: Vec3.create(1, 2, 3), position: Vec3.create(1, 2, 3 + distance), up: Vec3.create(0, 1, 0), radius: 20, radiusMax: 60 }, 0);
      camera.update();
      // Half a span to the side of what the camera looks at, and half a span above it, at the same depth.
      const middle = camera.project(Vec4(), Vec3.create(1, 2, 3));
      const beside = camera.project(Vec4(), Vec3.create(1 + span / 2, 2, 3));
      const above = camera.project(Vec4(), Vec3.create(1, 2 + span / 2, 3));
      expect(middle[0]).toBeCloseTo(width / 2, 6);
      expect(middle[1]).toBeCloseTo(height / 2, 6);
      // Both are half the picture's shorter side from the middle: the span is that side.
      expect(beside[0] - middle[0]).toBeCloseTo(Math.min(width, height) / 2, 6);
      expect(above[1] - middle[1]).toBeCloseTo(Math.min(width, height) / 2, 6);
      expect(spanAtDistance(distance, camera.state.fov, width, height)).toBeCloseTo(span, 9);
    }
    // Only a picture taller than it is wide makes the camera stand further back.
    expect(furtherBack(900, 600)).toBe(1);
    expect(furtherBack(600, 600)).toBe(1);
    expect(furtherBack(600, 900)).toBe(1.5);
  });

  it('asks for the atoms beside itself, at the address the data file gives', () => {
    const downloads = [...text.matchAll(/"kind": "download",\s*"params": \{\s*"url": "([^"]+)"/g)].map((match) => match[1]);
    expect(downloads).toHaveLength(1);
    // PocketScene gives Mol* the scene's own address to work the relative one out from.
    expect(new URL(downloads[0], new URL(closeup.scene.url, 'https://atlas.invalid')).pathname).toBe(closeup.structure.url);
  });
});
