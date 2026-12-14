import { describe, expect, it } from 'vitest';
import { type Point, arcPath, cellShape, curvePath, fixed, goingInOn, membraneShape, nameSize, showsAt, windowOn } from './drawings';
import { FRAMING } from './waydown';

/** A point on a cubic curve, `t` of the way along. */
function onCurve([a, b, c, d]: Point[], t: number): Point {
  const u = 1 - t;
  const mix = (p: 'x' | 'y') => u * u * u * a[p] + 3 * u * u * t * b[p] + 3 * u * t * t * c[p] + t * t * t * d[p];
  return { x: mix('x'), y: mix('y') };
}
const along = (curve: Point[]) => Array.from({ length: 41 }, (_, step) => onCurve(curve, step / 40));
/** Points round an arc about the origin, every degree. */
const onArc = (radius: number, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, step) => {
    const angle = ((from + step) * Math.PI) / 180;
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  });
/** Whether a point lies inside a convex outline. */
function inside(point: Point, outline: Point[]): boolean {
  const turns = outline.map((corner, index) => {
    const next = outline[(index + 1) % outline.length];
    return (next.x - corner.x) * (point.y - corner.y) - (next.y - corner.y) * (point.x - corner.x);
  });
  return turns.every((turn) => turn > 0) || turns.every((turn) => turn < 0);
}

describe('the window on a drawing', () => {
  it('puts the span across the shorter side of the picture, whichever that is', () => {
    const wide = windowOn(40, { x: 0, y: 0 }, 900, 600);
    expect(wide).toEqual({ x: -30, y: -20, width: 60, height: 40, perPixel: 40 / 600 });
    const tall = windowOn(40, { x: 5, y: -2 }, 390, 424);
    expect(tall.width).toBeCloseTo(40, 12);
    expect(tall.height).toBeCloseTo((40 * 424) / 390, 12);
    expect(tall.x + tall.width / 2).toBeCloseTo(5, 12);
    expect(tall.y + tall.height / 2).toBeCloseTo(-2, 12);
    expect(tall.perPixel).toBeCloseTo(40 / 390, 15);
  });

  it('goes in on a point by bringing it to the middle of the picture as the view narrows', () => {
    const [point, rest] = [{ x: 8, y: 0.3 }, { x: 0, y: 0 }];
    expect(goingInOn(point, rest, 60, 40, 3)).toEqual(rest);
    expect(goingInOn(point, rest, 40, 40, 3)).toEqual(rest);
    expect(goingInOn(point, rest, 3, 40, 3)).toEqual(point);
    expect(goingInOn(point, rest, 0.5, 40, 3)).toEqual(point);
    // Between them the point's place in the picture, as a share of the span, only ever closes on the middle.
    let last = Infinity;
    for (let span = 40; span >= 3; span /= 1.2) {
      const centre = goingInOn(point, rest, span, 40, 3);
      const off = Math.hypot(point.x - centre.x, point.y - centre.y) / span;
      expect(off).toBeLessThanOrEqual(last + 1e-12);
      last = off;
    }
    expect(last).toBeLessThan(0.01);
  });

  it('shows a thing by how big it is on screen', () => {
    expect(showsAt(1, 2, 7)).toBe(0);
    expect(showsAt(2, 2, 7)).toBe(0);
    expect(showsAt(4.5, 2, 7)).toBeCloseTo(0.5, 12);
    expect(showsAt(7, 2, 7)).toBe(1);
    expect(showsAt(70, 2, 7)).toBe(1);
    expect(showsAt(3, 2, 7)).toBeLessThan(showsAt(4, 2, 7));
    // Slow in and slow out, as everything on the way down is: a quarter of the way is well under a quarter shown.
    expect(showsAt(3.25, 2, 7)).toBeCloseTo(0.15625, 12);
    expect(showsAt(5.75, 2, 7)).toBeCloseTo(0.84375, 12);
  });

  it('sets a drawing’s names at eleven pixels, and smaller where the picture’s shorter side is too small for that', () => {
    expect(nameSize(1280, 720)).toBe(11);
    expect(nameSize(393, 393)).toBeCloseTo(11, 1);
    expect(nameSize(390, 300)).toBeCloseTo(8.4, 9);
    expect(nameSize(300, 390)).toBeCloseTo(8.4, 9);
  });
});

describe('the liver cell, drawn', () => {
  const cell = cellShape(25);
  const { outline, nucleus, entry, into } = cell;

  it('is exactly as wide as it is asked to be, between its first and fourth corners', () => {
    const across = outline.map((corner) => corner.x);
    expect(Math.max(...across) - Math.min(...across)).toBe(25);
    expect(outline[0].x).toBe(12.5);
    expect(outline[3].x).toBe(-12.5);
    for (const corner of [1, 2, 4, 5]) expect(Math.abs(outline[corner].x)).toBeLessThan(12.5);
    // Twice the size, twice everything.
    expect(cellShape(50).outline[1]).toEqual({ x: outline[1].x * 2, y: outline[1].y * 2 });
    expect(cellShape(50).nucleus.radius).toBeCloseTo(nucleus.radius * 2, 12);
  });

  it('keeps its nucleus and all of its reticulum inside its wall', () => {
    const drawn = [
      ...onArc(nucleus.radius, 0, 359),
      ...cell.arcs.flatMap((arc) => onArc(arc.radius, arc.from, arc.to)),
      ...cell.strands.flatMap(along),
      ...along(entry.before),
      ...entry.flat,
      ...along(entry.after),
      cell.names.nucleus,
      cell.names.reticulum,
    ];
    expect(drawn.length).toBeGreaterThan(900);
    expect(drawn.filter((point) => !inside(point, outline))).toEqual([]);
    // The reticulum lies outside the nucleus.
    for (const arc of cell.arcs) expect(arc.radius).toBeGreaterThan(nucleus.radius);
  });

  it('draws the walls between its neighbours straight out from its corners', () => {
    expect(cell.walls).toHaveLength(6);
    cell.walls.forEach(([from, to], index) => {
      expect(from).toEqual(outline[index]);
      // Straight out: the far end is the corner, further from the middle along the same line.
      expect(to.x * from.y - to.y * from.x).toBeCloseTo(0, 9);
      expect(Math.hypot(to.x, to.y)).toBeGreaterThan(Math.hypot(from.x, from.y) * 2);
      // It ends where the fade does, so no wall stops short in plain sight.
      expect(Math.hypot(to.x, to.y)).toBeCloseTo(cell.wallsEnd, 9);
    });
  });

  it('runs the strand the view goes in on level through the point it goes in on, with no corner at either end', () => {
    const [from, to] = entry.flat;
    expect(from.y).toBe(to.y);
    expect(into).toEqual({ x: (from.x + to.x) / 2, y: from.y });
    // Each curve meets the level stretch where it starts or ends, heading level.
    expect(entry.before[3]).toEqual(from);
    expect(entry.before[2].y).toBe(from.y);
    expect(entry.after[0]).toEqual(to);
    expect(entry.after[1].y).toBe(to.y);
  });

  it('has nothing but that level strand in view where the membrane’s drawing takes over', () => {
    const span = FRAMING.intoReticulum.from / 1e-6;
    const others = [
      ...onArc(nucleus.radius, 0, 359),
      ...cell.arcs.flatMap((arc) => onArc(arc.radius, arc.from, arc.to)),
      ...cell.strands.flatMap(along),
      ...outline.flatMap((corner, index) => along([corner, corner, outline[(index + 1) % 6], outline[(index + 1) % 6]])),
    ];
    // Upright on a phone, square, and as wide as 16:9: the picture's half width and half height, in micrometres.
    for (const [halfWide, halfTall] of [
      [span / 2, (span / 2) * (16 / 9)],
      [span / 2, span / 2],
      [(span / 2) * (16 / 9), span / 2],
    ]) {
      const inView = (point: Point) => Math.abs(point.x - into.x) <= halfWide && Math.abs(point.y - into.y) <= halfTall;
      expect(others.filter(inView)).toEqual([]);
      // What the strand itself shows there is its level stretch and nothing else.
      for (const point of [...along(entry.before), ...along(entry.after)].filter(inView)) expect(point.y).toBeCloseTo(into.y, 9);
    }
  });
});

describe('the membrane, drawn', () => {
  const membrane = membraneShape(3.75, 6.95, 0.5);
  const { enzyme, heads } = membrane;

  it('is as thick as it is asked to be, between the head groups of its two layers', () => {
    expect(2 * heads).toBe(3.75);
  });

  it('draws the enzyme as a disc of its widest measure, on the upper side and sunk into it as far as asked', () => {
    expect(2 * enzyme.radius).toBe(6.95);
    expect(enzyme.centre.x).toBe(0);
    // Up is toward smaller y. The disc's foot is 0.5 below the upper head groups, and the rest of it is above them.
    expect(enzyme.centre.y + enzyme.radius).toBeCloseTo(-heads + 0.5, 12);
    expect(enzyme.centre.y - enzyme.radius).toBeLessThan(-heads);
    // It does not reach the middle of the membrane, let alone cross it.
    expect(enzyme.centre.y + enzyme.radius).toBeLessThan(0);
  });

  it('runs the anchor from the foot of the disc to the far side of the membrane', () => {
    expect(membrane.anchor[0].x).toBe(0);
    expect(membrane.anchor[0].y).toBeCloseTo(enzyme.centre.y + enzyme.radius, 12);
    expect(membrane.anchor[1]).toEqual({ x: 0, y: heads });
  });

  it('centres the stop on the membrane and the enzyme together', () => {
    const top = enzyme.centre.y - enzyme.radius;
    expect(membrane.middle).toEqual({ x: 0, y: (top + heads) / 2 });
  });

  it('writes each name clear of what it names: the cytosol beside the disc, the inside of the reticulum under the membrane', () => {
    const { names } = membrane;
    expect(names.enzyme).toEqual(enzyme.centre);
    expect(names.cytosol.x).toBeLessThan(-enzyme.radius * 1.5);
    expect(names.cytosol.y).toBeLessThan(-heads);
    expect(names.lumen.y).toBeGreaterThan(heads + membrane.headRadius);
  });

  it('sketches its lipids small enough to stand side by side', () => {
    expect(membrane.spacing).toBeGreaterThan(2 * membrane.headRadius);
    expect(membrane.headRadius).toBeLessThan(heads / 2);
  });
});

describe('the paths the drawings are written as', () => {
  it('writes an arc clockwise from three o’clock, and says when it is the long way round', () => {
    expect(arcPath({ x: 0, y: 0 }, 1, 0, 90)).toBe('M1 0A1 1 0 0 1 0 1');
    expect(arcPath({ x: 2, y: 1 }, 2, 90, 300)).toBe('M2 3A2 2 0 1 1 3 -0.7321');
  });

  it('writes a curve, and carries one on from where the path already is', () => {
    const curve = [
      { x: 0, y: 0 },
      { x: 1, y: 2 },
      { x: 3, y: 4 },
      { x: 5, y: 6 },
    ] as [Point, Point, Point, Point];
    expect(curvePath(curve)).toBe('M0 0C1 2 3 4 5 6');
    expect(curvePath(curve, true)).toBe('C1 2 3 4 5 6');
  });

  it('writes numbers to four places and no further', () => {
    expect(fixed(1 / 3)).toBe('0.3333');
    expect(fixed(12.5)).toBe('12.5');
    expect(fixed(-0.00004)).toBe('0');
    expect(fixed(2)).toBe('2');
  });
});
