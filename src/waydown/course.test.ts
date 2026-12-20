import { describe, expect, it } from 'vitest';
import { course, legSeconds, passed, shotAt, spanAt, travelSeconds } from './course';

/** Three stops a thousand times apart, with a hand-over in the middle of each leg. */
const way = course(
  [1, 1e-3, 1e-6],
  [
    { from: 1e-1, to: 1e-2 },
    { from: 1e-4, to: 1e-5 },
  ],
);

describe('the course of the way down', () => {
  it('rests each stop at its own span and changes by equal ratios for equal steps between them', () => {
    expect(spanAt(way, 0)).toBe(1);
    expect(spanAt(way, 1)).toBeCloseTo(1e-3, 15);
    expect(spanAt(way, 2)).toBeCloseTo(1e-6, 18);
    expect(spanAt(way, 0.5)).toBeCloseTo(Math.sqrt(1e-3), 12);
    expect(spanAt(way, 1 + 1 / 3)).toBeCloseTo(1e-4, 14);
    // A step of a third is the same ratio anywhere on a leg.
    expect(spanAt(way, 0.2) / spanAt(way, 0.5)).toBeCloseTo(spanAt(way, 1.4) / spanAt(way, 1.7), 9);
  });

  it('stays on the course when asked for a place beyond either end', () => {
    expect(spanAt(way, -3)).toBe(1);
    expect(spanAt(way, 9)).toBeCloseTo(1e-6, 18);
    expect(shotAt(way, -3).shows).toEqual([1, 0, 0]);
    expect(shotAt(way, 9).shows).toEqual([0, 0, 1]);
  });

  it('shows one picture and only one at every stop', () => {
    expect(shotAt(way, 0).shows).toEqual([1, 0, 0]);
    expect(shotAt(way, 1).shows).toEqual([0, 1, 0]);
    expect(shotAt(way, 2).shows).toEqual([0, 0, 1]);
  });

  it('shows only the outgoing picture before a hand-over and only the incoming one after it', () => {
    // On the first leg the hand-over runs from a third of the way to two thirds.
    expect(shotAt(way, 0.3).shows).toEqual([1, 0, 0]);
    expect(shotAt(way, 0.7).shows).toEqual([0, 1, 0]);
    expect(shotAt(way, 1.3).shows).toEqual([0, 1, 0]);
    expect(shotAt(way, 1.7).shows).toEqual([0, 0, 1]);
  });

  it('mixes two pictures during a hand-over, in shares that add up to one', () => {
    let last = 1;
    for (let at = 1 / 3; at <= 2 / 3; at += 1 / 60) {
      const [out, incoming, far] = shotAt(way, at).shows;
      expect(out + incoming).toBeCloseTo(1, 12);
      expect(far).toBe(0);
      expect(out).toBeLessThanOrEqual(last + 1e-12);
      last = out;
    }
    // Half-way through, by ratio, the two are equal.
    const [out, incoming] = shotAt(way, 0.5).shows;
    expect(out).toBeCloseTo(0.5, 9);
    expect(incoming).toBeCloseTo(0.5, 9);
  });

  it('measures how far a view has come in between two spans, by ratio and eased at both ends', () => {
    expect(passed(2, 1, 0.01)).toBe(0);
    expect(passed(1, 1, 0.01)).toBe(0);
    expect(passed(0.1, 1, 0.01)).toBeCloseTo(0.5, 12);
    expect(passed(0.01, 1, 0.01)).toBe(1);
    expect(passed(0.001, 1, 0.01)).toBe(1);
    // Eased: slower than a straight line at the start, faster in the middle, and the same shape coming out as going in.
    const early = passed(10 ** -0.2, 1, 0.01);
    expect(early).toBeLessThan(0.1);
    expect(passed(10 ** -1.8, 1, 0.01)).toBeCloseTo(1 - early, 12);
  });

  it('refuses a course that is not a way down, or whose hand-overs leave their legs', () => {
    const one = { from: 0.5, to: 0.2 };
    expect(() => course([1], [])).toThrow(/two stops or more/);
    expect(() => course([1, 0.1], [])).toThrow(/a hand-over between each pair/);
    expect(() => course([1, 0.1, 0.01], [one])).toThrow(/a hand-over between each pair/);
    // A stop no narrower than the last.
    expect(() => course([1, 1], [{ from: 1, to: 1 }])).toThrow(/hand-over 1/);
    // A hand-over that begins before its first stop, ends after its second, or runs backwards.
    expect(() => course([1, 0.1], [{ from: 2, to: 0.5 }])).toThrow(/hand-over 1 \(2 to 0\.5 m\)/);
    expect(() => course([1, 0.1], [{ from: 0.5, to: 0.05 }])).toThrow(/hand-over 1/);
    expect(() => course([1, 0.1], [{ from: 0.2, to: 0.5 }])).toThrow(/hand-over 1/);
    expect(() => course([1, 0.1, 0.01], [one, { from: 0.5, to: 0.02 }])).toThrow(/hand-over 2/);
    // One that fills its leg exactly is allowed: the pictures then mix all the way.
    expect(() => course([1, 0.1], [{ from: 1, to: 0.1 }])).not.toThrow();
  });

  it('gives a leg time by the powers of ten it crosses, but never a flash or a wait', () => {
    // Three powers of ten at 0.75 s each.
    expect(legSeconds(way, 0)).toBeCloseTo(2.25, 12);
    const short = course([1, 0.5], [{ from: 0.9, to: 0.6 }]);
    expect(legSeconds(short, 0)).toBe(1.6);
    const long = course([1, 1e-9], [{ from: 0.9, to: 0.6 }]);
    expect(legSeconds(long, 0)).toBe(3.2);
  });

  it('times a journey by the legs it covers, the same in either direction', () => {
    expect(travelSeconds(way, 0, 1)).toBeCloseTo(2.25, 12);
    expect(travelSeconds(way, 1, 0)).toBeCloseTo(2.25, 12);
    expect(travelSeconds(way, 0, 2)).toBeCloseTo(4.5, 12);
    expect(travelSeconds(way, 0.5, 1)).toBeCloseTo(1.125, 12);
    expect(travelSeconds(way, 0.5, 1.5)).toBeCloseTo(2.25, 12);
    expect(travelSeconds(way, 1.25, 1.25)).toBe(0);
    // Places off the course count as its ends.
    expect(travelSeconds(way, -1, 5)).toBeCloseTo(4.5, 12);
  });
});
