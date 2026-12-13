import { describe, expect, it } from 'vitest';
import {
  ROTATE_REFERENCE_PX,
  approach,
  easeInOutCubic,
  fitDistance,
  lerpAngle,
  lerpOrbit,
  listOrder,
  rotateSpeedFor,
  tapSlop,
  viewWithin,
} from './cameraMath';

const tanHalf = (deg: number) => Math.tan((deg * Math.PI) / 360);

describe('camera maths', () => {
  it('fits a tall box by its height on a wide stage', () => {
    const size = { x: 0.3, y: 1, z: 0.4 }; // footprint diagonal 0.5
    const expected = 1.1 * (0.5 / tanHalf(35)) + 0.25;
    expect(fitDistance(size, 35, 16 / 9, 1.1)).toBeCloseTo(expected, 10);
  });

  it('fits a box by its turning width on a narrow stage', () => {
    const size = { x: 0.3, y: 1, z: 0.4 };
    const aspect = 0.25;
    const expected = 1.1 * (0.25 / (tanHalf(35) * aspect)) + 0.25;
    expect(fitDistance(size, 35, aspect, 1.1)).toBeCloseTo(expected, 10);
    expect(fitDistance(size, 35, aspect, 1.1)).toBeGreaterThan(fitDistance(size, 35, 16 / 9, 1.1));
  });

  it('stands where a given span lies across the shorter side of the picture', () => {
    // What a camera sees from top to bottom at a distance is 2 d tan(lens / 2), and across, that times the canvas's shape.
    const seen = (distance: number, { width, height }: { width: number; height: number }) => {
      const tall = 2 * distance * tanHalf(35);
      return Math.min(tall, (tall * width) / height);
    };
    for (const [width, height] of [
      [1280, 720],
      [600, 600],
      [390, 424],
      [768, 1024],
    ]) {
      const canvas = { left: 0, top: 0, width, height };
      for (const span of [0.34, 0.085]) {
        const view = viewWithin(span, 35, canvas);
        expect(seen(view.distance, canvas)).toBeCloseTo(span, 12);
        // The picture is the canvas, so nothing is slid.
        expect(view.shift).toEqual({ x: 0, y: 0 });
      }
    }
    // A wide picture needs no more distance than a square one, and a tall one needs more.
    const at = (width: number, height: number) => viewWithin(0.34, 35, { left: 0, top: 0, width, height }).distance;
    expect(at(1200, 600)).toBe(at(600, 600));
    expect(at(300, 600)).toBeCloseTo(2 * at(600, 600), 12);
  });

  it('holds a view in a box that takes only part of the canvas, at the box’s scale and in its middle', () => {
    // The journey's canvas in a wide window, and the way down's picture: the same height, and it stops where the words begin.
    const canvas = { left: 0, top: 150, width: 1280, height: 570 };
    const picture = { left: 0, top: 150, width: 912, height: 570 };
    const view = viewWithin(0.34, 35, canvas, picture);
    // The same height, so the camera stands exactly where it would if the canvas were only as wide as the picture.
    expect(view.distance).toBe(viewWithin(0.34, 35, picture).distance);
    // The picture's middle is 184 px left of the canvas's, and no higher or lower.
    expect(view.shift).toEqual({ x: -184, y: 0 });

    // A box shorter than the canvas: the scale is the box's, so 0.34 m takes the box's 300 px, not the canvas's 570.
    const low = { left: 40, top: 400, width: 500, height: 300 };
    const held = viewWithin(0.34, 35, canvas, low);
    const metresPerPixel = (2 * held.distance * tanHalf(35)) / canvas.height;
    expect(metresPerPixel * 300).toBeCloseTo(0.34, 12);
    expect(held.shift).toEqual({ x: 40 + 250 - 640, y: 400 + 150 - (150 + 285) });
    // Where the boxes lie on the page does not matter, only where one lies in the other.
    const moved = (box: typeof canvas) => ({ ...box, left: box.left + 31, top: box.top - 77 });
    expect(viewWithin(0.34, 35, moved(canvas), moved(low))).toEqual(held);
  });

  it('gives a finger or a pen more room than a mouse before a press counts as a drag', () => {
    expect(tapSlop('mouse')).toBe(5);
    expect(tapSlop('touch')).toBe(10);
    expect(tapSlop('pen')).toBe(10);
    // A browser that does not say what pressed gets the forgiving answer.
    expect(tapSlop('')).toBe(10);
  });

  it('turns the body by the same angle for the same drag on a short stage as on a laptop', () => {
    // OrbitControls turns 2π for a drag as long as the stage is tall, times the speed.
    const radiansPerPixel = (height: number) => ((2 * Math.PI) / height) * rotateSpeedFor(height);
    const laptop = radiansPerPixel(ROTATE_REFERENCE_PX);
    expect(rotateSpeedFor(ROTATE_REFERENCE_PX)).toBe(1);
    for (const phone of [378, 330, 282]) expect(radiansPerPixel(phone)).toBeCloseTo(laptop, 12);
    // In a reader's terms: a swipe of 120 px, a third of a phone's width, turns the body 77 degrees,
    // a little over a fifth of the way round. (Left to the stage's own height, a phone's 378 px, it is 114.)
    expect((radiansPerPixel(378) * 120 * 180) / Math.PI).toBeCloseTo(77.1, 1);
    // A taller stage is not sped up, and a stage with no height yet does not divide by it.
    expect(rotateSpeedFor(1080)).toBe(1);
    expect(rotateSpeedFor(0)).toBe(0);
  });

  it('eases in and out, and clamps outside 0 to 1', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 12);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.25) + easeInOutCubic(0.75)).toBeCloseTo(1, 12);
    expect(easeInOutCubic(0.1)).toBeLessThan(0.1);
    expect(easeInOutCubic(-1)).toBe(0);
    expect(easeInOutCubic(2)).toBe(1);
  });

  it('turns the short way round', () => {
    const near = (a: number) => Math.PI - a; // just short of a half turn
    expect(lerpAngle(near(0.1), -near(0.1), 1)).toBeCloseTo(Math.PI + 0.1, 12); // across ±π, not back through 0
    expect(lerpAngle(0, 0.5, 0.5)).toBeCloseTo(0.25, 12);
    expect(lerpAngle(4 * Math.PI, 0.5, 1)).toBeCloseTo(4 * Math.PI + 0.5, 12);
  });

  it('zooms geometrically between two orbits', () => {
    const from = { radius: 4, phi: 1, theta: 0 };
    const to = { radius: 1, phi: 1.5, theta: 1 };
    expect(lerpOrbit(from, to, 0)).toEqual(from);
    const end = lerpOrbit(from, to, 1);
    expect(end.radius).toBeCloseTo(1, 12);
    expect(end.phi).toBeCloseTo(1.5, 12);
    expect(end.theta).toBeCloseTo(1, 12);
    expect(lerpOrbit(from, to, 0.5).radius).toBeCloseTo(2, 12);
  });

  it('closes about 63% of a gap per time constant', () => {
    expect(approach(0, 1, 0.1, 0.1)).toBeCloseTo(1 - Math.exp(-1), 12);
    expect(approach(0.4, 0.4, 0.016, 0.1)).toBe(0.4);
    expect(approach(1, 0, 0, 0.1)).toBe(1);
  });

  it('lists organs then vessels, each from the top down, without shells', () => {
    const order = listOrder([
      { id: 'kidney', kind: 'organ', centreY: 0.0 },
      { id: 'skin', kind: 'shell', centreY: 0.0 },
      { id: 'inferior_vena_cava', kind: 'vessel', centreY: 0.1 },
      { id: 'brain', kind: 'organ', centreY: 0.75 },
      { id: 'hepatic_vein', kind: 'vessel', centreY: 0.2 },
      { id: 'liver', kind: 'organ', centreY: 0.15 },
    ]);
    expect(order.map((part) => part.id)).toEqual(['brain', 'liver', 'kidney', 'hepatic_vein', 'inferior_vena_cava']);
  });
});
