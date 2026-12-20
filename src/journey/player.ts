/**
 * The journey's clock: which step is on show, how far the dose has got along
 * its stretch of path, and whether anything is moving. It knows nothing about
 * the scene, so its rules can be tested without a GPU:
 *
 * - Playing, the dose travels a step's stretch, rests while the step is read
 *   (its `seconds`), and the next step starts. The journey stops by itself at
 *   a step that holds (the fork), and it is over once the last step has been
 *   read. Only then does the scene bring the whole body back.
 * - Stepped by hand, the dose travels that one stretch and rests there, so the
 *   picture agrees with the caption beside it.
 * - Under reduced motion nothing travels: every step shows where it ends.
 * - Time comes from the caller's clock, not from frames, so a slow renderer
 *   makes the dose jump rather than making the captions crawl. A gap longer
 *   than MAX_GAP_SECONDS (a tab left in the background) counts as that much
 *   and no more, so a reader comes back to the step they left.
 */

import { type JourneyStep, TRAVEL_SECONDS } from './steps';

/** Where the journey has got to, for the panel beside the canvas. */
export interface JourneyState {
  /** The route step on show, by its number in the journey's data file. */
  step: number;
  /** True while the journey moves on by itself. */
  playing: boolean;
  /** True once the dose has reached the end of the step's stretch of path. */
  arrived: boolean;
  /** True once the dose has arrived at the end of the last step and nothing is playing. */
  ended: boolean;
  /** True when the browser asks for reduced motion: the journey is stepped, never played. */
  reducedMotion: boolean;
}

/** The longest stretch of time one tick may add, in seconds. */
export const MAX_GAP_SECONDS = 1;

/** still: nothing moves. step: the dose is travelling one stretch, by hand. play: the journey runs by itself. */
type Motion = 'still' | 'step' | 'play';

export class JourneyPlayer {
  private readonly steps: JourneyStep[];
  private readonly reducedMotion: () => boolean;
  private readonly onChange: (state: JourneyState) => void;
  private index = 0;
  /** Seconds into the step on show. */
  private elapsed = 0;
  private motion: Motion = 'still';
  /** The caller's clock at the last tick that moved the journey on, in milliseconds. */
  private clock: number | null = null;
  private ranOut = false;

  /** `onChange` is called when the step on show changes, when its dose arrives, and when the journey starts or stops. */
  constructor(steps: JourneyStep[], reducedMotion: () => boolean, onChange: (state: JourneyState) => void = () => {}) {
    if (steps.length === 0) throw new Error('a journey needs at least one step');
    this.steps = steps;
    this.reducedMotion = reducedMotion;
    this.onChange = onChange;
  }

  /** The step on show. */
  get step(): JourneyStep {
    return this.steps[this.index];
  }

  /** True if a step before the one on show travelled this path, so the dose has been all the way along it. */
  travelled(pathId: string): boolean {
    for (let i = 0; i < this.index; i += 1) if (this.steps[i].pathId === pathId) return true;
    return false;
  }

  /** How far the dose has got along the step's stretch of path, from 0 to 1. */
  get through(): number {
    return Math.min(1, this.elapsed / TRAVEL_SECONDS);
  }

  /**
   * How much of its time the step on show has had, from 0 to 1: what the
   * step bar draws, so a reader can see a resting step is counting and not
   * stuck. A played step's time is the travel and the reading after it, as
   * one span. Where no timer runs the answer is 1: a step shown by hand, and
   * a stopped journey whose dose has arrived, since Play then moves on
   * rather than waits. A journey paused while the dose travels keeps its
   * place, because Play carries on from there.
   */
  get spent(): number {
    if (this.motion === 'step' || (this.arrived && !this.playing)) return 1;
    return Math.min(1, this.elapsed / this.step.seconds);
  }

  get playing(): boolean {
    return this.motion === 'play';
  }

  /** True once the dose has arrived at the end of the last step and nothing is playing: there is nothing left to play. */
  get ended(): boolean {
    return this.index === this.steps.length - 1 && this.arrived && !this.playing;
  }

  /**
   * True once a playing journey has run all the way out, the last step's
   * reading time included. A last step reached by hand is not over: it stays
   * on show like any other, so its organs keep the view.
   */
  get over(): boolean {
    return this.ranOut;
  }

  get state(): JourneyState {
    return {
      step: this.step.step,
      playing: this.playing,
      arrived: this.arrived,
      ended: this.ended,
      reducedMotion: this.reducedMotion(),
    };
  }

  /**
   * Start or resume playing. Does nothing once the journey has ended
   * (restart() goes back to the top) or under reduced motion, where the
   * journey is stepped by hand instead.
   */
  play(): void {
    if (this.playing || this.ended || this.reducedMotion()) return;
    this.motion = 'play';
    this.clock = null;
    // The dose is already there: playing moves on, rather than sitting out the rest of a reading timer.
    if (this.arrived) this.show(this.index + 1);
    else this.onChange(this.state);
  }

  /** Freeze the journey where it is. */
  pause(): void {
    if (this.motion === 'still') return;
    this.rest();
  }

  /** Show a step by hand, by its number: the dose travels its stretch once and rests. */
  goTo(step: number): void {
    const index = this.steps.findIndex((candidate) => candidate.step === step);
    if (index < 0) throw new Error(`no route step ${step}`);
    this.motion = this.reducedMotion() ? 'still' : 'step';
    this.clock = null;
    this.show(index);
  }

  /** Back to the first step, playing unless the browser asks for reduced motion. */
  restart(): void {
    this.motion = 'still';
    this.clock = null;
    this.show(0);
    this.play();
  }

  /**
   * Move the journey on to where the clock says (`time` in milliseconds, as
   * requestAnimationFrame gives it). Returns true if the dose moved: while a
   * step is being read it rests, and there is nothing to redraw.
   */
  tick(time: number): boolean {
    if (this.motion === 'still') return false;
    const was = this.through;
    if (this.reducedMotion()) {
      // The preference changed while something was moving: show the step's end and stop.
      this.elapsed = TRAVEL_SECONDS;
      this.rest();
      return this.through !== was;
    }
    const { motion, arrived } = this;
    const gap = this.clock === null ? 0 : (time - this.clock) / 1000;
    this.clock = time;
    this.elapsed += Math.min(Math.max(gap, 0), MAX_GAP_SECONDS);

    // A step shown by hand lasts until the dose arrives; a played one, for its own time.
    const byHand = this.motion === 'step';
    if (this.elapsed >= (byHand ? TRAVEL_SECONDS : this.step.seconds)) {
      if (byHand || this.step.holds) {
        this.elapsed = TRAVEL_SECONDS;
        this.rest();
      } else if (this.index === this.steps.length - 1) {
        this.ranOut = true;
        this.rest();
      } else {
        this.show(this.index + 1);
      }
    }
    // The dose of a played step has arrived and the step goes on being read: nothing above said so.
    // (A step that came to rest has said so already, and a new step starts with its dose at the start.)
    if (this.arrived && !arrived && this.motion === motion) this.onChange(this.state);
    return this.through !== was;
  }

  /** True once the dose has reached the end of the step's stretch. */
  private get arrived(): boolean {
    return this.elapsed >= TRAVEL_SECONDS;
  }

  private rest(): void {
    this.motion = 'still';
    this.clock = null;
    this.onChange(this.state);
  }

  private show(index: number): void {
    this.index = index;
    this.ranOut = false;
    // Without motion there is nothing to watch, so a step shows its end.
    this.elapsed = this.reducedMotion() ? TRAVEL_SECONDS : 0;
    this.onChange(this.state);
  }
}
