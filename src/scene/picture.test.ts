import { describe, expect, it } from 'vitest';
import { Picture, TOLERANCE } from './picture';

describe('the picture on the canvas', () => {
  it('is drawn the first time, and not again while its numbers stay put', () => {
    const picture = new Picture();
    expect(picture.needsDrawing([1, 2, 3])).toBe(true);
    expect(picture.needsDrawing([1, 2, 3])).toBe(false);
    expect(picture.needsDrawing([1, 2, 3])).toBe(false);
  });

  it('is drawn when any one number moves, wherever it is in the list', () => {
    for (const moved of [0, 1, 2]) {
      const picture = new Picture();
      const state = [0.25, 0.5, 0.75];
      picture.needsDrawing(state);
      state[moved] += 0.01;
      expect(picture.needsDrawing(state), `number ${moved}`).toBe(true);
      expect(picture.needsDrawing(state), `number ${moved}, once drawn`).toBe(false);
    }
  });

  it('lets a rounding error pass, either way', () => {
    const picture = new Picture();
    picture.needsDrawing([1, -1]);
    expect(picture.needsDrawing([1 + TOLERANCE / 2, -1])).toBe(false);
    expect(picture.needsDrawing([1, -1 - TOLERANCE / 2])).toBe(false);
    expect(picture.needsDrawing([1 + 2 * TOLERANCE, -1])).toBe(true);
    expect(picture.needsDrawing([1 + 2 * TOLERANCE, -1 - 2 * TOLERANCE])).toBe(true);
  });

  it('measures a drift from the frame last drawn, so that small steps add up', () => {
    const picture = new Picture();
    picture.needsDrawing([0]);
    const step = TOLERANCE * 0.3;
    const drawnAt: number[] = [];
    for (let frame = 1; frame <= 12; frame += 1) {
      if (picture.needsDrawing([frame * step])) drawnAt.push(frame);
    }
    // Three steps are under the tolerance and the fourth is over it. Then the same again, from the frame drawn.
    expect(drawnAt).toEqual([4, 8, 12]);
  });

  it('remembers the numbers as they were when drawn, not the list they came in', () => {
    const picture = new Picture();
    const state = [1, 2];
    picture.needsDrawing(state);
    state[1] = 5; // the scene fills the same list again each frame
    expect(picture.needsDrawing(state)).toBe(true);
  });

  it('is drawn when there are more numbers or fewer, as when the body arrives', () => {
    const picture = new Picture();
    picture.needsDrawing([1, 2]);
    expect(picture.needsDrawing([1, 2, 0])).toBe(true);
    expect(picture.needsDrawing([1, 2, 0])).toBe(false);
    expect(picture.needsDrawing([1, 2])).toBe(true);
    expect(picture.needsDrawing([])).toBe(true);
    expect(picture.needsDrawing([])).toBe(false);
  });

  it('is drawn once more after the canvas is spoiled, and only once', () => {
    const picture = new Picture();
    picture.needsDrawing([1, 2]);
    picture.spoil();
    picture.spoil();
    expect(picture.needsDrawing([1, 2])).toBe(true);
    expect(picture.needsDrawing([1, 2])).toBe(false);
  });

  it('is drawn every time while a number is not a number: better busy than stuck', () => {
    const picture = new Picture();
    picture.needsDrawing([1, Number.NaN]);
    expect(picture.needsDrawing([1, Number.NaN])).toBe(true);
    expect(picture.needsDrawing([1, 2])).toBe(true);
    expect(picture.needsDrawing([1, 2])).toBe(false);
  });
});
