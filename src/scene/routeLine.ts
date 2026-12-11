/**
 * The route line: the path the dose travels, drawn through the hero body.
 *
 * The points come from src/journey/codeine-path.json, which is built from
 * the body's own meshes, so the line is added as a child of the body and
 * moves with it.
 *
 * Each path is cut into runs. A solid run follows geometry that is really
 * there. A ghosted run is dashed, because it crosses a gap the model does
 * not have: the missing stretch of carotid in the neck, the step across the
 * heart that stands in for the lap through the lungs. Where two paths travel
 * the same stretch, as the brain and the kidneys do from the heart to the
 * aortic arch, it is drawn once and the line forks where they part.
 *
 * The line draws after every organ, so it reads through the glass.
 */

import {
  CatmullRomCurve3,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  type Object3D,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
import { float, fract, step, uv } from 'three/tsl';
import { CODEINE_PATH, drawFrom, type JourneyPath, type Run, runs } from '../journey/path';
import { DRAW_ORDER } from './bodyLook';

/** A warm white: the dose itself, not one of the parts, so it takes none of their hues. */
const DOSE = 0xfff1d6;
const RADIUS_M = 0.0018;
const RADIAL_SEGMENTS = 6;
/** One length segment per 4 mm of curve, within these limits. */
const SEGMENT_M = 0.004;
const MIN_SEGMENTS = 8;
const MAX_SEGMENTS = 320;
/** A bridged run is dashed, with this much of the body between dashes. */
const DASH_PERIOD_M = 0.014;
const SOLID_OPACITY = 0.95;
const GHOST_OPACITY = 0.4;

export interface RouteLine {
  object: Object3D;
  /** Every mesh drawn, in path order, for tests. */
  meshes: Mesh[];
  dispose(): void;
}

/** A centripetal Catmull-Rom curve through a run's points: it does not overshoot where points bunch up. */
export function curveOf(run: Run): CatmullRomCurve3 {
  return new CatmullRomCurve3(
    run.points.map((point) => new Vector3().fromArray(point)),
    false,
    'centripetal',
  );
}

function tube(curve: CatmullRomCurve3): TubeGeometry {
  const length = curve.getLength();
  const segments = Math.min(MAX_SEGMENTS, Math.max(MIN_SEGMENTS, Math.round(length / SEGMENT_M)));
  return new TubeGeometry(curve, segments, RADIUS_M, RADIAL_SEGMENTS, false);
}

function solidMaterial(): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ color: DOSE, transparent: true, depthWrite: false });
  material.name = 'route';
  material.opacityNode = float(SOLID_OPACITY);
  return material;
}

/** A dashed material for a bridged run: the dashes are the same size whatever the run's length. */
function ghostMaterial(length: number): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ color: DOSE, transparent: true, depthWrite: false });
  material.name = 'route-bridge';
  const dashes = Math.max(2, Math.round(length / DASH_PERIOD_M));
  // TubeGeometry's u runs 0 to 1 along the tube, so this is dashes along its length.
  const along = fract(uv().x.mul(dashes));
  material.opacityNode = float(1).sub(step(float(0.5), along)).mul(GHOST_OPACITY);
  return material;
}

/** Build the route line for a journey. `journey` is the codeine path unless a test passes another. */
export function buildRouteLine(journey: JourneyPath = CODEINE_PATH): RouteLine {
  const object = new Group();
  object.name = 'route';
  const meshes: Mesh[] = [];
  const order = DRAW_ORDER.length + 1; // after every part, including the skin
  let solid: MeshBasicNodeMaterial | null = null;

  for (const path of journey.paths) {
    for (const run of runs(path, drawFrom(path))) {
      const curve = curveOf(run);
      const material = run.ghost ? ghostMaterial(curve.getLength()) : (solid ??= solidMaterial());
      const mesh = new Mesh(tube(curve), material);
      mesh.name = `route:${path.id}`;
      mesh.renderOrder = order;
      object.add(mesh);
      meshes.push(mesh);
    }
  }

  return {
    object,
    meshes,
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as MeshBasicNodeMaterial).dispose();
      }
      object.clear();
    },
  };
}
