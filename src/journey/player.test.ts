import { describe, expect, it, vi } from 'vitest';
import { JourneyPlayer, MAX_GAP_SECONDS, type JourneyState } from './player';
import { TRAVEL_SECONDS, holdsAt, journeySteps, stepSeconds } from './steps';

const STEPS = journeySteps();
const FORK = STEPS.find(holdsAt)!;
const LAST = STEPS[STEPS.length - 1];

/** A player with its own clock, ticked the way a renderer would tick it. */
function setUp({ reducedMotion = false, fps = 60 } = {}) {
  const seen: JourneyState[] = [];
  const motion = { reduced: reducedMotion };
  const player = new JourneyPlayer(STEPS, () => motion.reduced, (state) => seen.push(state));
  let now = 1000;
  /** Let `seconds` pass, one frame at a time. */
  const run = (seconds: number) => {
    const end = now + seconds * 1000;
    while (now < end) {
      now = Math.min(end, now + 1000 / fps);
      player.tick(now);
    }
  };
  /** Let one long gap pass with no frames at all, as a background tab does. */
  const sleep = (seconds: number) => {
    now += seconds * 1000;
    player.tick(now);
  };
  return { player, seen, motion, run, sleep };
}

describe('the journey, playing by itself', () => {
  it('starts at the first step and travels its stretch', () => {
    const { player, run } = setUp();
    player.restart();
    expect(player.state).toEqual({ step: 1, playing: true, ended: false, reducedMotion: false });
    expect(player.through).toBe(0);
    run(TRAVEL_SECONDS / 2);
    expect(player.through).toBeCloseTo(0.5, 1);
    run(TRAVEL_SECONDS / 2 + 0.1); // the first frame only starts the clock
    expect(player.through).toBe(1);
  });

  it('rests on a step until it has been read, then moves on', () => {
    const { player, run } = setUp();
    player.restart();
    const first = STEPS[0];
    expect(stepSeconds(first)).toBeGreaterThan(TRAVEL_SECONDS);
    run(stepSeconds(first) - 0.1);
    expect(player.step).toBe(first);
    expect(player.through).toBe(1); // the dose is there, and waiting
    run(0.2);
    expect(player.step).toBe(STEPS[1]);
    expect(player.through).toBeLessThan(0.1);
    expect(player.earlier).toEqual([first]);
  });

  it('stops at the fork when the dose arrives, and goes on only when asked', () => {
    const { player, run, seen } = setUp();
    player.restart();
    run(600);
    expect(player.step).toBe(FORK);
    expect(player.through).toBe(1);
    expect(player.state).toMatchObject({ playing: false, ended: false });
    expect(seen[seen.length - 1]).toMatchObject({ step: FORK.step, playing: false });

    player.play();
    expect(player.step.step).toBe(FORK.step + 1);
    expect(player.playing).toBe(true);
  });

  it('is over once the last step has been travelled and read', () => {
    const { player, run } = setUp();
    player.restart();
    run(600);
    player.play();
    // Up to the last step, with the dose arrived: its words still have their time.
    run(STEPS.slice(FORK.step, -1).reduce((sum, step) => sum + stepSeconds(step), 0) + TRAVEL_SECONDS + 0.5);
    expect(player.step).toBe(LAST);
    expect(player.through).toBe(1);
    expect(player.state).toMatchObject({ playing: true, ended: false });
    expect(player.over).toBe(false);
    run(600);
    expect(player.step).toBe(LAST);
    expect(player.state).toMatchObject({ playing: false, ended: true });
    expect(player.over).toBe(true);
    // Playing does nothing once it is over; restarting goes back to the top.
    player.play();
    expect(player.playing).toBe(false);
    player.restart();
    expect(player.state).toMatchObject({ step: 1, playing: true, ended: false });
    expect(player.over).toBe(false);
  });

  it('lasts the same time on a slow renderer as on a fast one', () => {
    const fast = setUp({ fps: 60 });
    const slow = setUp({ fps: 2 });
    for (const { player, run } of [fast, slow]) {
      player.restart();
      run(stepSeconds(STEPS[0]) + stepSeconds(STEPS[1]) + 1.5);
    }
    expect(fast.player.step).toBe(STEPS[2]);
    expect(slow.player.step).toBe(STEPS[2]);
  });

  it('comes back from a background tab to the step it left', () => {
    const { player, run, sleep } = setUp();
    player.restart();
    run(1);
    sleep(300); // five minutes with no frames
    expect(player.step).toBe(STEPS[0]);
    expect(player.through).toBeCloseTo((1 + MAX_GAP_SECONDS) / TRAVEL_SECONDS, 1);
  });

  it('freezes when paused and carries on from the same place', () => {
    const { player, run } = setUp();
    player.restart();
    run(1);
    player.pause();
    const held = player.through;
    run(30);
    expect(player.through).toBe(held);
    expect(player.step).toBe(STEPS[0]);
    player.play();
    run(0.5);
    expect(player.through).toBeGreaterThan(held);
    expect(player.through).toBeLessThan(held + 0.3);
  });

  it('moves on at once when Play is pressed on a step whose dose has arrived', () => {
    const { player, run } = setUp();
    player.restart();
    run(TRAVEL_SECONDS + 0.5);
    player.pause();
    player.play();
    expect(player.step).toBe(STEPS[1]);
  });

  it('reports each change of step and each start and stop', () => {
    const { player, run, seen } = setUp();
    player.restart();
    run(stepSeconds(STEPS[0]) + 0.1);
    player.pause();
    expect(seen).toEqual([
      { step: 1, playing: false, ended: false, reducedMotion: false },
      { step: 1, playing: true, ended: false, reducedMotion: false },
      { step: 2, playing: true, ended: false, reducedMotion: false },
      { step: 2, playing: false, ended: false, reducedMotion: false },
    ]);
  });
});

describe('the journey, stepped by hand', () => {
  it('travels the chosen stretch once and rests there', () => {
    const { player, run } = setUp();
    player.goTo(8);
    expect(player.state).toMatchObject({ step: 8, playing: false });
    expect(player.through).toBe(0);
    run(600);
    // The dose is where the caption says, and the journey has not moved on.
    expect(player.step.step).toBe(8);
    expect(player.through).toBe(1);
    expect(player.playing).toBe(false);
  });

  it('stops a playing journey', () => {
    const { player, run } = setUp();
    player.restart();
    run(1);
    player.goTo(3);
    run(600);
    expect(player.step.step).toBe(3);
  });

  it('has nothing left to play once the dose arrives at a last step chosen by hand', () => {
    const { player, run } = setUp();
    player.goTo(LAST.step);
    expect(player.ended).toBe(false);
    run(TRAVEL_SECONDS + 0.1);
    expect(player.ended).toBe(true);
    // But the journey was not played out, so the step keeps the view like any other.
    run(600);
    expect(player.over).toBe(false);
  });

  it('refuses a step the route does not have', () => {
    const { player } = setUp();
    expect(() => player.goTo(99)).toThrow('no route step 99');
  });
});

describe('the journey, under reduced motion', () => {
  it('never plays, and shows each step at its end', () => {
    const { player, run } = setUp({ reducedMotion: true });
    player.restart();
    expect(player.state).toEqual({ step: 1, playing: false, ended: false, reducedMotion: true });
    expect(player.through).toBe(1);
    run(600);
    expect(player.step.step).toBe(1);
    player.goTo(LAST.step);
    expect(player.through).toBe(1);
    expect(player.ended).toBe(true);
    // The last step is shown like every other one, with its own organs in view.
    expect(player.over).toBe(false);
  });

  it('stops where it is if the preference is turned on while it plays', () => {
    const { player, run, motion } = setUp();
    player.restart();
    run(1);
    motion.reduced = true;
    run(600);
    expect(player.step.step).toBe(1);
    expect(player.through).toBe(1);
    expect(player.state).toMatchObject({ playing: false, reducedMotion: true });
  });
});

describe('a journey with nothing in it', () => {
  it('is refused', () => {
    expect(() => new JourneyPlayer([], () => false, vi.fn())).toThrow('at least one step');
  });
});
