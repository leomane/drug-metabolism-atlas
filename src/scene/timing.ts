/**
 * Measuring the hero view and the enzyme close-up: User Timing marks for
 * load milestones, and a frame meter for the stats overlay (add ?stats to
 * the URL).
 *
 * The marks show in DevTools' Performance panel, and the e2e checks read
 * them.
 */

export const MARKS = {
  /** The hero body is decoded and in the scene. */
  bodyLoaded: 'atlas:body-loaded',
  /** The first frame drawn with the body in it. */
  firstBodyFrame: 'atlas:first-body-frame',
  /** The first frame drawn with the enzyme close-up's scene in it. */
  firstPocketFrame: 'atlas:first-pocket-frame',
} as const;

/**
 * Frame rate and frame times over one reporting window. A frame here is a
 * turn of the scene's loop, which the browser gives it each time the screen
 * is about to be painted, whether or not the scene drew its picture again.
 */
export interface FrameWindow {
  fps: number;
  /** Mean time between frames, in ms. */
  frameMs: number;
  /** Longest time between two frames, in ms: a dropped frame shows here first. */
  worstMs: number;
  /** How many of the window's frames the picture was drawn in: none while nothing in it changes. */
  drawn: number;
}

/** Counts frames and reports once per interval. */
export class FrameMeter {
  private readonly intervalMs: number;
  private start: number | null = null;
  private last = 0;
  private frames = 0;
  private drawn = 0;
  private worst = 0;

  constructor(intervalMs = 500) {
    this.intervalMs = intervalMs;
  }

  /**
   * Count a frame at `time` (ms), and whether the picture was drawn in it.
   * Returns the window's figures once per interval, otherwise null.
   */
  tick(time: number, drawn: boolean): FrameWindow | null {
    if (this.start === null) {
      this.start = this.last = time;
      return null;
    }
    this.frames += 1;
    if (drawn) this.drawn += 1;
    this.worst = Math.max(this.worst, time - this.last);
    this.last = time;
    const elapsed = time - this.start;
    if (elapsed < this.intervalMs) return null;
    const report = { fps: (this.frames * 1000) / elapsed, frameMs: elapsed / this.frames, worstMs: this.worst, drawn: this.drawn };
    this.start = time;
    this.frames = 0;
    this.drawn = 0;
    this.worst = 0;
    return report;
  }
}
