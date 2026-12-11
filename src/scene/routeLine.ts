/**
 * The route line: the path the dose travels, drawn through the hero body,
 * and the dose itself moving along it.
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
 * A path's `progress` is how far along it the dose has gone, from 0 to 1 of
 * its length. The line ahead of the dose is faint and the line behind it is
 * lit, so the journey leaves a trail. That is measured in real length, not
 * in points, so the lit end stays under the dose where the points bunch up.
 *
 * The line draws after every organ, so it reads through the glass.
 */

import {
  CatmullRomCurve3,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  type Object3D,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
import { float, fract, step, uniform, uv } from 'three/tsl';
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
/** How visible the line is before the dose reaches it, and after. */
const AHEAD_OPACITY = 0.16;
const BEHIND_OPACITY = 0.95;
/** A bridge stays fainter than the real thing, lit or not. */
const GHOST_SCALE = 0.55;
/** The line glows for this share of a path's length around the dose. */
const HEAD_SPAN = 0.05;
const HEAD_LIFT = 0.5;
/** The moving dose. */
const DOSE_RADIUS_M = 0.006;
const HALO_SCALE = 2.1;
const HALO_OPACITY = 0.2;
/** Steps per gap between two points when measuring a curve's length. */
const LENGTH_SAMPLES = 8;

/** The uniform each path's materials read to know how far the dose has gone. */
const newProgress = () => uniform(0);
type Progress = ReturnType<typeof newProgress>;

/** One path, ready to draw and to move the dose along. */
export interface DrawnPath {
  id: string;
  /** How far along the path each of its points lies, 0 to 1 of its length. */
  fractions: number[];
  /** Its length in metres. */
  length: number;
  /** How far the dose has gone, 0 to 1. The scene sets it; the materials read it. */
  progress: { value: number };
  runs: { curve: CatmullRomCurve3; from: number; to: number }[];
}

export interface RouteLine {
  object: Object3D;
  /** Every tube drawn, in path order, for tests. */
  meshes: Mesh[];
  paths: Map<string, DrawnPath>;
  /** Where a fraction of a path's length falls, in the body's coordinates. */
  pointAt(pathId: string, fraction: number): Vector3;
  /** Move the dose to a fraction of a path, or take it off (null). */
  showDose(pathId: string | null, fraction?: number): void;
  dispose(): void;
}

/**
 * A centripetal Catmull-Rom curve through a run's points: it does not
 * overshoot where points bunch up.
 *
 * Its length is measured in a fixed number of steps per point, so that
 * measure() below and the curve's own getPointAt() work off the same
 * arithmetic and agree at every point.
 */
export function curveOf(run: Run): CatmullRomCurve3 {
  const curve = new CatmullRomCurve3(
    run.points.map((point) => new Vector3().fromArray(point)),
    false,
    'centripetal',
  );
  curve.arcLengthDivisions = Math.max(1, (run.points.length - 1) * LENGTH_SAMPLES);
  return curve;
}

function tube(curve: CatmullRomCurve3): TubeGeometry {
  const length = curve.getLength();
  const segments = Math.min(MAX_SEGMENTS, Math.max(MIN_SEGMENTS, Math.round(length / SEGMENT_M)));
  return new TubeGeometry(curve, segments, RADIUS_M, RADIAL_SEGMENTS, false);
}

/**
 * Where each point of a path falls along its length, 0 to 1, with the
 * length of the path and of each of its runs.
 *
 * A Catmull-Rom curve's parameter is not its length, so this measures each
 * run's curve and reads the length off at each of its points.
 */
export function measure(pieces: Run[]): { fractions: number[]; length: number; lengths: number[] } {
  const along = pieces.map(curveOf).map((curve) => curve.getLengths());
  const lengths = along.map((run) => run[run.length - 1]);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const fractions: number[] = [];
  let before = 0;
  for (const [index, run] of pieces.entries()) {
    // Runs share their end point with the next run, which takes it over.
    const last = index === pieces.length - 1 ? run.points.length : run.points.length - 1;
    for (let point = 0; point < last; point += 1) {
      fractions.push(total === 0 ? 0 : (before + along[index][point * LENGTH_SAMPLES]) / total);
    }
    before += lengths[index];
  }
  return { fractions, length: total, lengths };
}

/** A tube's material: faint ahead of the dose, lit behind it, glowing where it is. */
function lineMaterial(
  from: number,
  to: number,
  gone: Progress,
  ghost: boolean,
  length: number,
): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ color: DOSE, transparent: true, depthWrite: false });
  material.name = ghost ? 'route-bridge' : 'route';
  // TubeGeometry's u runs 0 to 1 along the tube, so this is where a fragment
  // of it sits along the whole path.
  const here = float(from).add(uv().x.mul(to - from));
  const behind = step(here, gone).mul(BEHIND_OPACITY - AHEAD_OPACITY);
  const head = float(1).sub(gone.sub(here).abs().div(HEAD_SPAN)).clamp(0, 1).mul(HEAD_LIFT);
  const lit = float(AHEAD_OPACITY).add(behind).add(head).clamp(0, 1);
  if (!ghost) {
    material.opacityNode = lit;
    return material;
  }
  const dashes = Math.max(2, Math.round(length / DASH_PERIOD_M));
  const dash = float(1).sub(step(float(0.5), fract(uv().x.mul(dashes))));
  material.opacityNode = lit.mul(dash).mul(GHOST_SCALE);
  return material;
}

/** The moving dose: a bright bead with a soft halo. */
function doseMarker(order: number): Group {
  const group = new Group();
  group.name = 'dose';
  const bead = new Mesh(
    new SphereGeometry(DOSE_RADIUS_M, 16, 12),
    new MeshBasicNodeMaterial({ color: DOSE, transparent: true, depthWrite: false }),
  );
  const halo = new Mesh(
    new SphereGeometry(DOSE_RADIUS_M * HALO_SCALE, 16, 12),
    new MeshBasicNodeMaterial({ color: DOSE, transparent: true, opacity: HALO_OPACITY, depthWrite: false }),
  );
  halo.renderOrder = order;
  bead.renderOrder = order + 1;
  group.add(halo, bead);
  group.visible = false;
  return group;
}

/** Build the route line for a journey. `journey` is the codeine path unless a test passes another. */
export function buildRouteLine(journey: JourneyPath = CODEINE_PATH): RouteLine {
  const object = new Group();
  object.name = 'route';
  const meshes: Mesh[] = [];
  const paths = new Map<string, DrawnPath>();
  const order = DRAW_ORDER.length + 1; // after every part, including the skin
  const dose = doseMarker(order + 1);

  for (const path of journey.paths) {
    const pieces = runs(path, 0);
    const { fractions, length, lengths } = measure(pieces);
    const progress = newProgress();
    const drawn: DrawnPath = { id: path.id, fractions, length, progress, runs: [] };
    const start = drawFrom(path);
    let before = 0;
    for (const [index, run] of pieces.entries()) {
      const from = before / length;
      before += lengths[index];
      const to = before / length;
      const curve = curveOf(run);
      drawn.runs.push({ curve, from, to });
      if (run.last <= start) continue; // an earlier path draws this stretch
      const mesh = new Mesh(tube(curve), lineMaterial(from, to, progress, run.ghost, lengths[index]));
      mesh.name = `route:${path.id}`;
      mesh.renderOrder = order;
      object.add(mesh);
      meshes.push(mesh);
    }
    paths.set(path.id, drawn);
  }
  object.add(dose);

  function pointAt(pathId: string, fraction: number): Vector3 {
    const path = paths.get(pathId);
    if (!path) throw new Error(`no path "${pathId}" in the route`);
    const want = Math.min(1, Math.max(0, fraction));
    const run = path.runs.find((candidate) => want <= candidate.to) ?? path.runs[path.runs.length - 1];
    const span = run.to - run.from;
    const along = span === 0 ? 0 : (want - run.from) / span;
    return run.curve.getPointAt(Math.min(1, Math.max(0, along)));
  }

  return {
    object,
    meshes,
    paths,
    pointAt,
    showDose(pathId, fraction = 0) {
      dose.visible = pathId !== null;
      if (pathId !== null) dose.position.copy(pointAt(pathId, fraction));
    },
    dispose() {
      const free = (mesh: Mesh) => {
        mesh.geometry.dispose();
        (mesh.material as MeshBasicNodeMaterial).dispose();
      };
      for (const mesh of meshes) free(mesh);
      dose.traverse((child) => {
        if (child instanceof Mesh) free(child);
      });
      object.clear();
    },
  };
}
