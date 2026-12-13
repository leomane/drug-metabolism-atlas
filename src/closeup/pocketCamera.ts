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
