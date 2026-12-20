/**
 * The two drawings on the way down, as geometry: where every line of the
 * liver cell and of the membrane lies, in the drawing's own unit, and which
 * part of the drawing a view of a given span shows. No DOM here, so what is
 * to scale can be checked by arithmetic.
 *
 * Both drawings are sketches around a few true sizes. The true sizes come in
 * as arguments, from the data file: the cell's width, the membrane's
 * thickness, the enzyme's width. Everything else here (where the nucleus is,
 * how the reticulum winds, how far apart the lipids stand) is drawing, and
 * the page says so beside it.
 *
 * Both are drawn with y running down the page, as SVG has it.
 */

import { passed, smooth } from './course';

export interface Point {
  x: number;
  y: number;
}

/** The part of a drawing that a picture shows, in the drawing's unit, and how much of that unit one CSS pixel covers. */
export interface Window {
  x: number;
  y: number;
  width: number;
  height: number;
  perPixel: number;
}

/**
 * The window on a drawing for a view `span` units across the shorter side of
 * a picture `width` by `height` pixels, centred on `centre`.
 */
export function windowOn(span: number, centre: Point, width: number, height: number): Window {
  const perPixel = span / Math.min(width, height);
  const [wide, tall] = [width * perPixel, height * perPixel];
  return { x: centre.x - wide / 2, y: centre.y - tall / 2, width: wide, height: tall, perPixel };
}

/**
 * Where a view is centred while it goes in on a point: on `rest` when it is
 * `from` units across or wider, on `point` at `to` and narrower. Between
 * them the point glides to the middle of the picture, rather than the
 * picture sliding over the drawing: its place on screen goes from where it
 * was to the centre as the view narrows.
 */
export function goingInOn(point: Point, rest: Point, span: number, from: number, to: number): Point {
  const stillOff = (1 - passed(span, from, to)) * Math.min(1, span / from);
  return { x: point.x + (rest.x - point.x) * stillOff, y: point.y + (rest.y - point.y) * stillOff };
}

/** A cubic curve: where it starts, its two handles, where it ends. */
type Curve = [Point, Point, Point, Point];

export interface CellShape {
  /** The cell's corners, in order round it. The first and the fourth are its widest points. */
  outline: Point[];
  /** From each corner, the wall between the two cells next door, as far as it is drawn. */
  walls: [Point, Point][];
  /** How far from the middle the walls next door have faded to nothing. */
  wallsEnd: number;
  nucleus: { centre: Point; radius: number };
  /** The reticulum round the nucleus: arcs about its centre, by radius and the angles they run between, in degrees. */
  arcs: { radius: number; from: number; to: number }[];
  /** The reticulum further out: loose strands. */
  strands: Curve[];
  /**
   * The strand the way down goes in on: it comes in along a curve, runs
   * straight and level from `flat[0]` to `flat[1]`, and leaves along another.
   */
  entry: { before: Curve; flat: [Point, Point]; after: Curve };
  /** The point on that strand the view ends up centred on: the middle of its level stretch. */
  into: Point;
  /** Where each name is written: the middle of its baseline. */
  names: { nucleus: Point; reticulum: Point };
}

/** The sketch of the cell. Every measure in it is a share of the cell's half width, with y running down. */
const CELL = {
  outline: [
    [1, 0.05],
    [0.55, 0.83],
    [-0.45, 0.9],
    [-1, -0.03],
    [-0.54, -0.87],
    [0.47, -0.82],
  ],
  wallsEnd: 2.4,
  nucleus: 0.27,
  arcs: [
    { radius: 0.37, from: 50, to: 200 },
    { radius: 0.44, from: 150, to: 320 },
    { radius: 0.51, from: 60, to: 170 },
    { radius: 0.51, from: 215, to: 310 },
  ],
  strands: [
    [0.26, -0.62, 0.4, -0.7, 0.52, -0.5, 0.64, -0.44],
    [0.46, 0.5, 0.56, 0.52, 0.62, 0.38, 0.76, 0.34],
    [-0.6, -0.3, -0.74, -0.22, -0.7, -0.02, -0.82, 0.08],
    [-0.58, 0.22, -0.66, 0.36, -0.5, 0.48, -0.56, 0.6],
    [-0.38, -0.56, -0.28, -0.7, -0.1, -0.66, 0.04, -0.72],
  ],
  // The level stretch is long enough to cross the picture at the span where the membrane's drawing takes over.
  entry: { level: 0.024, from: 0.424, to: 0.856, before: [0.33, -0.42, 0.36, -0.2, 0.34], after: [0.9, 0.92, 0.04, 0.93, 0.07] },
  names: { nucleus: [0, 0.03], reticulum: [0.02, 0.68] },
} as const;

/** The liver cell, `width` units across at its widest. */
export function cellShape(width: number): CellShape {
  const half = width / 2;
  const at = (x: number, y: number): Point => ({ x: x * half, y: y * half });
  const curve = (c: readonly number[]): Curve => [at(c[0], c[1]), at(c[2], c[3]), at(c[4], c[5]), at(c[6], c[7])];
  const outline = CELL.outline.map(([x, y]) => at(x, y));
  const { level, from, to, before, after } = CELL.entry;
  return {
    outline,
    // In a sheet of cells three meet at every corner, and the wall between the other two leaves it heading straight out.
    walls: outline.map((corner) => {
      const reach = (CELL.wallsEnd * half) / Math.hypot(corner.x, corner.y);
      return [corner, { x: corner.x * reach, y: corner.y * reach }];
    }),
    wallsEnd: CELL.wallsEnd * half,
    nucleus: { centre: at(0, 0), radius: CELL.nucleus * half },
    arcs: CELL.arcs.map((arc) => ({ ...arc, radius: arc.radius * half })),
    strands: CELL.strands.map(curve),
    entry: {
      // Each curve's handle next to the level stretch lies level with it, so the strand has no corner there.
      before: [at(before[0], before[1]), at(before[2], before[3]), at(before[4], level), at(from, level)],
      flat: [at(from, level), at(to, level)],
      after: [at(to, level), at(after[0], level), at(after[1], after[2]), at(after[3], after[4])],
    },
    into: at((from + to) / 2, level),
    names: { nucleus: at(...CELL.names.nucleus), reticulum: at(...CELL.names.reticulum) },
  };
}

export interface MembraneShape {
  /** The membrane lies level through the origin: its two layers' head groups are this far above and below. */
  heads: number;
  /** How far apart the lipids are drawn, and how big a head group is. A sketch: neither is a measurement. */
  spacing: number;
  headRadius: number;
  /** The enzyme, as a disc of its widest measure, standing on the upper side and sunk a little into it. */
  enzyme: { centre: Point; radius: number };
  /** The anchor through the membrane, drawn dashed: from the foot of the disc to the far side. */
  anchor: [Point, Point];
  /** The middle of the membrane and the enzyme together: where the stop's view is centred. */
  middle: Point;
  /** Where each name is written: the middle of its baseline. */
  names: { enzyme: Point; cytosol: Point; lumen: Point };
}

/** How far apart the lipids are drawn, as a share of the membrane's thickness. */
const LIPIDS = { spacing: 0.21, head: 0.075 } as const;

/**
 * The membrane with the enzyme on it. `bilayer` is the distance between the
 * head groups of its two layers, `enzyme` the enzyme's widest measure, and
 * `sunk` how far the disc dips below the upper head groups, all in one unit.
 * The cytosol is up.
 */
export function membraneShape(bilayer: number, enzyme: number, sunk: number): MembraneShape {
  const heads = bilayer / 2;
  const radius = enzyme / 2;
  const foot = -heads + sunk;
  const centre = { x: 0, y: foot - radius };
  const top = foot - enzyme;
  return {
    heads,
    spacing: bilayer * LIPIDS.spacing,
    headRadius: bilayer * LIPIDS.head,
    enzyme: { centre, radius },
    anchor: [
      { x: 0, y: foot },
      { x: 0, y: heads },
    ],
    middle: { x: 0, y: (top + heads) / 2 },
    names: {
      enzyme: centre,
      cytosol: { x: -radius * 2.05, y: centre.y },
      lumen: { x: 0, y: heads + bilayer * 0.5 },
    },
  };
}

/** How strongly something shows that is `pixels` across on screen: not at all at `least`, fully from `full`. */
export function showsAt(pixels: number, least: number, full: number): number {
  return smooth((pixels - least) / (full - least));
}

/** Names in a drawing are set this large, in CSS pixels, and smaller in a picture too small for that. */
const NAME_PX = 11;

/** How large the names in a drawing are set, in CSS pixels, in a picture of this size. */
export function nameSize(width: number, height: number): number {
  return Math.min(NAME_PX, 0.028 * Math.min(width, height));
}

/** An arc about a centre as an SVG path, by radius and the angles it runs between, in degrees clockwise from three o'clock. */
export function arcPath(centre: Point, radius: number, from: number, to: number): string {
  const on = (degrees: number): Point => {
    const angle = (degrees * Math.PI) / 180;
    return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
  };
  const [start, end] = [on(from), on(to)];
  const large = to - from > 180 ? 1 : 0;
  return `M${fixed(start.x)} ${fixed(start.y)}A${fixed(radius)} ${fixed(radius)} 0 ${large} 1 ${fixed(end.x)} ${fixed(end.y)}`;
}

/** A cubic curve as an SVG path. `joined` leaves off the move to its start, to carry on from the path so far. */
export function curvePath([start, first, second, end]: Curve, joined = false): string {
  const move = joined ? '' : `M${fixed(start.x)} ${fixed(start.y)}`;
  return `${move}C${fixed(first.x)} ${fixed(first.y)} ${fixed(second.x)} ${fixed(second.y)} ${fixed(end.x)} ${fixed(end.y)}`;
}

/** A number as a path writes it: four places, which is finer than a pixel at any span a drawing is seen at. */
export function fixed(value: number): string {
  return String(Math.round(value * 1e4) / 1e4);
}
