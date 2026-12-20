/**
 * Where Mol*'s camera stands for a view of a given width. No Mol* here, so
 * the arithmetic can be checked against Mol*'s own camera in a test without
 * loading the viewer (scene.test.ts).
 *
 * A view is measured by its span: how much lies across the shorter side of
 * the picture, at the depth of the point the camera looks at. Mol*'s lens
 * angle is the picture's height, so in a picture taller than it is wide the
 * camera has to stand further back, in proportion, for the same span to fit
 * across the width.
 */

/** How many times further back the camera stands in a picture of this shape than in a wide one. */
export const furtherBack = (width: number, height: number): number => Math.max(1, height / width);

/** How far from its target the camera stands for `span` to lie across the shorter side of the picture. `lens` is the angle the picture's height takes, in radians. */
export function distanceForSpan(span: number, lens: number, width: number, height: number): number {
  return (span * furtherBack(width, height)) / (2 * Math.tan(lens / 2));
}

/** The span a camera standing `distance` from its target takes in: the other way round. */
export function spanAtDistance(distance: number, lens: number, width: number, height: number): number {
  return (distance * 2 * Math.tan(lens / 2)) / furtherBack(width, height);
}

/** A point or a direction in the crystal's own coordinates. */
export type Triple = [number, number, number];

const cross = (a: Triple, b: Triple): Triple => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Triple): Triple => {
  const long = Math.hypot(...a);
  return [a[0] / long, a[1] / long, a[2] / long];
};
/** `a` turned by `angle` radians about `axis`, a unit vector at right angles to it or not, the right-handed way. */
function about(a: Triple, axis: Triple, angle: number): Triple {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const along = (axis[0] * a[0] + axis[1] * a[1] + axis[2] * a[2]) * (1 - cos);
  const side = cross(axis, a);
  return [a[0] * cos + side[0] * sin + axis[0] * along, a[1] * cos + side[1] * sin + axis[1] * along, a[2] * cos + side[2] * sin + axis[2] * along];
}

/**
 * Where the camera stands after the view is turned about the point it looks
 * at, as a drag across the picture turns it: `right` radians carry the side
 * of the molecule nearest the reader to the right of the picture, and `up`
 * radians carry it upward. The camera itself goes the other way round, and
 * the picture's upright tips with it, so the view never rolls. For the
 * keyboard, which has no drag.
 */
export function turned(view: { position: Triple; target: Triple; up: Triple }, right: number, up: number): { position: Triple; up: Triple } {
  const top = unit(view.up);
  let away: Triple = [view.position[0] - view.target[0], view.position[1] - view.target[1], view.position[2] - view.target[2]];
  // To carry the near side right, the camera moves left about the picture's upright.
  away = about(away, top, -right);
  // And to carry it up, the camera moves down, about the line that runs across the picture.
  const across = unit(cross(top, away));
  away = about(away, across, up);
  return { position: [view.target[0] + away[0], view.target[1] + away[1], view.target[2] + away[2]], up: about(top, across, up) };
}
