/**
 * The path the dose travels through the hero body.
 *
 * pipeline/route_path.py builds codeine-path.json from the BodyParts3D
 * meshes themselves: every point is the centre of real geometry, in the
 * hero body's own coordinates, so the path can hang off the body and move
 * with it. This module types that file and cuts each path into the runs the
 * scene draws.
 *
 * Two runs are not the same thing. A solid run follows geometry that is
 * really there. A ghosted run crosses a gap the body does not have — the
 * missing carotid in the neck, or the lap through the lungs, which this
 * model has no vessels for — and the app says so rather than drawing a
 * confident line through nothing.
 */

import pathFile from './codeine-path.json';

export interface PathLeg {
  /** The route step this stretch of the path belongs to, from data/codeine.json. */
  step: number;
  id: string;
  /** The first and last point of the stretch, as indices into `points`. */
  first: number;
  last: number;
}

export interface Bridge {
  path: string;
  step: number;
  from: string;
  to: string;
  /** How far apart the two meshes are, when both are vessels. */
  gap_mm?: number;
  /** How far the path jumps between its own points. */
  jump_mm: number;
  why: string;
  /** The point the bridge leaves from, as an index into the path's `points`. */
  after_point: number;
}

export interface RoutePath {
  id: string;
  label: string;
  /** Each point is [x, y, z] in metres; journey.test.ts checks that. */
  points: number[][];
  legs: PathLeg[];
  /** The path crosses a gap between each of these points and the next. */
  bridged_after: number[];
  /** This path leaves the named one where they split. */
  branches_from?: string;
  /** Its first `points` points are the same as that path's: a stretch both travel. */
  shares_start_with?: { path: string; points: number };
}

export interface JourneyPath {
  schema: string;
  frame: string;
  drug: string;
  source: { repository: string; commit: string };
  paths: RoutePath[];
  bridges: Bridge[];
  one_side_only: string;
  not_travelled: string[];
}

export const CODEINE_PATH: JourneyPath = pathFile;

/** One stretch of a path, drawn as one piece. */
export interface Run {
  /** Each point is [x, y, z] in metres; journey.test.ts checks that. */
  points: number[][];
  /** The first and last of its points, as indices into the path's `points`. */
  first: number;
  last: number;
  /** True where the path crosses geometry the body does not have. */
  ghost: boolean;
}

/**
 * A path cut into runs at every bridge, so the real stretches and the
 * bridged ones can be drawn differently. Runs overlap by one point, so the
 * drawn pieces meet.
 *
 * `from` skips the start of the path: where two paths share a stretch, the
 * second one starts at the fork instead of drawing the shared part again.
 */
export function runs(path: RoutePath, from = 0): Run[] {
  const cuts = new Set(path.bridged_after);
  const out: Run[] = [];
  let start = from;
  for (let i = from; i < path.points.length - 1; i += 1) {
    const ghost = cuts.has(i);
    const nextGhost = cuts.has(i + 1);
    if (i + 1 === path.points.length - 1 || ghost !== nextGhost) {
      out.push({ points: path.points.slice(start, i + 2), first: start, last: i + 1, ghost });
      start = i + 1;
    }
  }
  return out.filter((run) => run.points.length >= 2);
}

/** Where a path starts drawing: past any stretch an earlier path already drew. */
export function drawFrom(path: RoutePath): number {
  const shared = path.shares_start_with;
  return shared ? shared.points - 1 : 0;
}

/** The leg of a path that covers a route step, if it has one. */
export function legFor(path: RoutePath, step: number): PathLeg | undefined {
  return path.legs.find((leg) => leg.step === step);
}
