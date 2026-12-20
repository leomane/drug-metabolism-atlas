/**
 * Whether the picture on the canvas is still the one the scene would draw.
 *
 * The scene's loop runs on every frame the browser offers: it eases the
 * camera and the lights, moves the dose and follows the pointer. Most of
 * those frames change nothing in the picture, because the reader is reading.
 * Drawing them anyway keeps a phone's graphics chip busy for a picture that
 * is already there, and where graphics are drawn in software (the browser
 * checks) every screenshot waits behind a queue of identical frames.
 *
 * So the scene lists the numbers its picture is drawn from
 * (GlassScene.pictureState) and asks here before it draws. A frame is drawn
 * when a number has moved further than TOLERANCE from where it was in the
 * frame last drawn. Not from the frame before: a slow drift adds up, and is
 * drawn when it has.
 */

/**
 * Less than shows. The numbers are metres and turns for the camera, shares
 * of a path, and lights from 0 to 1: a millionth of any of them is under a
 * hundredth of a pixel or of one step of a colour.
 *
 * It is more than nothing because some changes never quite end. A light
 * closes a share of its gap each frame, and after a drag the camera glides
 * on by a share of what is left. Both are far too small to see long before
 * the arithmetic calls them still, and each frame of that would be drawn.
 * (A body that is simply at rest needs no tolerance: its numbers come out
 * the same every frame, and a check with none still finds it resting.)
 */
export const TOLERANCE = 1e-6;

export class Picture {
  private readonly drawn: number[] = [];
  private stale = true;

  /** The canvas no longer holds the picture last drawn (it was cleared, say): the next frame is drawn whatever its numbers. */
  spoil(): void {
    this.stale = true;
  }

  /**
   * True when a picture drawn from `state` would not be the one on the
   * canvas. The caller then draws it, and `state` is remembered as drawn.
   * A different count of numbers is a different picture, and so is a number
   * that is not one.
   */
  needsDrawing(state: readonly number[]): boolean {
    if (!this.stale && state.length === this.drawn.length && state.every((value, index) => Math.abs(value - this.drawn[index]) <= TOLERANCE)) {
      return false;
    }
    this.stale = false;
    this.drawn.length = state.length;
    for (let index = 0; index < state.length; index += 1) this.drawn[index] = state[index];
    return true;
  }
}
