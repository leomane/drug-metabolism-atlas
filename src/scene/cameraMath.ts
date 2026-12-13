/**
 * Camera arithmetic for the hero view, kept free of the renderer so it can be
 * tested on its own.
 */

/** A box's size in metres. */
export interface Size3 {
  x: number;
  y: number;
  z: number;
}

/** A camera position around a target: distance in metres, angles in radians (three.js Spherical order). */
export interface Orbit {
  radius: number;
  /** Polar angle from +Y: π/2 looks level. */
  phi: number;
  /** Azimuth about +Y from +Z: 0 looks from the front. */
  theta: number;
}

/**
 * How far from a box's centre the camera must sit to fit the box in view.
 *
 * The box may turn about its vertical axis (the camera orbits), so its width
 * is taken as the diagonal of its footprint, and the near half of that
 * diagonal is added so the closest corner never crosses the frame.
 */
export function fitDistance(size: Size3, fovDeg: number, aspect: number, margin: number): number {
  const tanV = Math.tan((fovDeg * Math.PI) / 360);
  const tanH = tanV * aspect;
  const halfWidth = Math.hypot(size.x, size.z) / 2;
  return margin * Math.max(size.y / 2 / tanV, halfWidth / tanH) + halfWidth;
}

/** A box on the page, in CSS pixels: a canvas, or the part of one a picture takes. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Where the camera must stand for `span` metres to lie across the shorter
 * side of a picture, at the depth of the point it looks at, with that point
 * in the picture's middle. The way down asks for its views this way, so that
 * one scale holds from the body to the enzyme whatever shape the picture is.
 *
 * The picture is the canvas itself, or a box that takes only part of it:
 * on the journey's stage the canvas runs on under the words, and the way
 * down's picture stops where they begin. `shift` is how far the picture's
 * middle then lies from the canvas's, right and down, which is how far the
 * camera's view has to be slid across the canvas.
 */
export function viewWithin(span: number, fovDeg: number, canvas: Box, picture: Box = canvas): { distance: number; shift: Shift } {
  const metresPerPixel = span / Math.min(picture.width, picture.height);
  return {
    // The lens angle is the canvas's height, so the height is what the distance is worked out from.
    distance: (metresPerPixel * canvas.height) / (2 * Math.tan((fovDeg * Math.PI) / 360)),
    shift: {
      x: picture.left + picture.width / 2 - (canvas.left + canvas.width / 2),
      y: picture.top + picture.height / 2 - (canvas.top + canvas.height / 2),
    },
  };
}

/** How far a view is slid across its canvas, right and down, in CSS pixels. */
export interface Shift {
  x: number;
  y: number;
}

/**
 * How far a press may move, in CSS pixels, and still be a tap or a click
 * rather than a drag. A fingertip rolls as it lands and lifts, so anything
 * that is not a mouse gets twice the room.
 */
export function tapSlop(pointerType: string): number {
  return pointerType === 'mouse' ? 5 : 10;
}

/** The height of the stage in a laptop window, in CSS pixels: where a drag turns the body at its full speed. */
export const ROTATE_REFERENCE_PX = 560;

/**
 * The turning speed for a stage of a given height, as a share of full speed.
 *
 * OrbitControls turns the view once round for a drag as long as the stage is
 * tall, so on a short stage, a phone's, the same swipe would turn the body
 * further. This slows it there, so a drag of one length turns the body by
 * one angle on any stage up to the reference height. Taller stages keep
 * full speed.
 */
export function rotateSpeedFor(stageHeight: number): number {
  return Math.min(1, stageHeight / ROTATE_REFERENCE_PX);
}

/** Slow in, slow out; 0 at t = 0, 1 at t = 1. */
export function easeInOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

/** The angle part-way from `a` to `b`, going the short way round. */
export function lerpAngle(a: number, b: number, t: number): number {
  const turn = 2 * Math.PI;
  const delta = ((((b - a) % turn) + turn + Math.PI) % turn) - Math.PI;
  return a + delta * t;
}

/**
 * An orbit part-way between two others. The radius changes geometrically, so
 * a zoom feels even all the way in; the azimuth takes the short way round.
 */
export function lerpOrbit(from: Orbit, to: Orbit, t: number): Orbit {
  return {
    radius: from.radius * (to.radius / from.radius) ** t,
    phi: from.phi + (to.phi - from.phi) * t,
    theta: lerpAngle(from.theta, to.theta, t),
  };
}

/** Moves `value` toward `target`, covering about 63% of the gap every `seconds`. */
export function approach(value: number, target: number, dt: number, seconds: number): number {
  return target + (value - target) * Math.exp(-dt / seconds);
}

export interface ListEntry {
  id: string;
  kind: 'organ' | 'vessel' | 'shell';
  /** Height of the part's centre, in metres. */
  centreY: number;
}

/**
 * The parts the organ list shows: organs, then vessels, each from the top of
 * the body down. Shells (skin, skeleton) are context, not choices, so they
 * are left out.
 */
export function listOrder<T extends ListEntry>(parts: readonly T[]): T[] {
  const byHeight = (a: T, b: T) => b.centreY - a.centreY;
  return [
    ...parts.filter((part) => part.kind === 'organ').sort(byHeight),
    ...parts.filter((part) => part.kind === 'vessel').sort(byHeight),
  ];
}
