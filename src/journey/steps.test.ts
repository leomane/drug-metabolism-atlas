import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { buildRouteLine, measure } from '../scene/routeLine';
import { CODEINE } from './journey';
import { CODEINE_PATH, runs } from './path';
import { forkCitations } from './fork';
import { AGENT_LABEL, PACE_NOTE, TRAVEL_SECONDS, accentsOf, journeySteps } from './steps';

describe('the journey as a sequence to play', () => {
  const steps = journeySteps();

  it('plays every route step, in order, with its own stretch of path', () => {
    expect(steps.map((step) => step.step)).toEqual(CODEINE.route.map((step) => step.step));
    for (const step of steps) {
      expect(step.first, step.id).toBeLessThanOrEqual(step.last);
      expect(CODEINE_PATH.paths.some((path) => path.id === step.pathId), step.id).toBe(true);
    }
  });

  it("carries each step's own words and the sources behind them", () => {
    for (const step of steps) {
      expect(step.caption, step.id).toMatch(/\S/);
      expect(step.sources.length, step.id).toBeGreaterThan(0);
      for (const source of step.sources) {
        expect(source.url, step.id).toMatch(/^https:\/\//);
        expect(source.title, step.id).toMatch(/\S/);
      }
      // One link per source, however many of the step's claims lean on it.
      expect(new Set(step.sources.map((source) => source.url)).size, step.id).toBe(step.sources.length);
      expect(AGENT_LABEL[step.agent], step.id).toMatch(/\S/);
    }
  });

  it("adds the figure's sources to the fork step, after its own", () => {
    const fork = steps.find((step) => step.fork)!;
    const own = CODEINE.route.find((step) => step.fork)!.src.map((key) => CODEINE.sources[key].url);
    expect(fork.sources.slice(0, own.length).map((source) => source.url)).toEqual(own);
    for (const cited of forkCitations()) expect(fork.sources.map((source) => source.url)).toContain(cited.url);
    expect(fork.sources.length).toBeGreaterThan(own.length);
  });

  it('keeps the notes that say less than the picture shows', () => {
    const absorb = steps.find((step) => step.id === 'absorb');
    expect(absorb?.partNote).toContain('gastrointestinal tract');
    const action = steps.find((step) => step.id === 'action');
    expect(action?.agentNote).toContain('whole body');
  });

  it('refuses a step whose source is not in the file', () => {
    const broken = { ...CODEINE, route: CODEINE.route.map((step) => ({ ...step, src: ['nope'] })) };
    expect(() => journeySteps(broken)).toThrow('is not in the sources');
  });

  it('refuses a step the path does not cover', () => {
    const extra = { ...CODEINE, route: [...CODEINE.route, { ...CODEINE.route[0], step: 99, id: 'invented' }] };
    expect(() => journeySteps(extra)).toThrow('step 99 (invented) has no stretch of path');
  });

  it('spends coral where the drug acts and teal where the body clears it', () => {
    const accents = accentsOf();
    expect(accents.brain).toBe('coral');
    expect(accents.liver).toBe('teal');
    expect(accents.kidney).toBe('teal');
    expect(accents.stomach).toBeUndefined();
    // The words of a step that has a role wear the accent of that role.
    expect(steps.find((step) => step.id === 'action')?.accent).toBe('coral');
    expect(steps.find((step) => step.id === 'excretion')?.accent).toBe('teal');
    expect(steps.find((step) => step.id === 'stomach')?.accent).toBeUndefined();
  });

  it('says what leaves the liver is a mixture, and that the line is one lap of many', () => {
    expect(steps.find((step) => step.id === 'outflow')?.agentNote).toContain('mixture');
    expect(steps.find((step) => step.id === 'heart_lungs')?.agentNote).toContain('one lap');
  });

  it('gives every step time to be read, and more time to the ones that say more', () => {
    for (const step of steps) {
      expect(step.seconds, step.id).toBeGreaterThanOrEqual(TRAVEL_SECONDS);
      if (step.holds) continue;
      // At 200 words a minute, with a second to find the caption.
      const words = [step.title, step.caption, step.partNote, step.agentNote].filter(Boolean).join(' ').split(/\s+/).length;
      expect(step.seconds, step.id).toBeGreaterThanOrEqual(words / (200 / 60));
    }
    const stomach = steps.find((step) => step.id === 'stomach')!;
    const action = steps.find((step) => step.id === 'action')!;
    expect(action.seconds).toBeGreaterThan(stomach.seconds * 2);
  });

  it('holds the journey at the fork and nowhere else, for only as long as the dose takes to arrive', () => {
    const held = steps.filter((step) => step.holds);
    expect(held.map((step) => step.id)).toEqual(['fork']);
    expect(held[0].seconds).toBe(TRAVEL_SECONDS);
  });

  it('owns up to a pace set for reading, and puts no figure on the body that the file does not hold', () => {
    expect(PACE_NOTE).toMatch(/long enough to be read/);
    expect(PACE_NOTE).toMatch(/stops at the fork/);
    expect(PACE_NOTE).toMatch(/body keeps no such pace/);
    expect(PACE_NOTE).not.toMatch(/\d|second|minute|hour/);
  });
});

describe('how far along the path the dose is', () => {
  it('measures a path by its length, not by its points', () => {
    for (const path of CODEINE_PATH.paths) {
      const { fractions, length } = measure(runs(path));
      expect(fractions, path.id).toHaveLength(path.points.length);
      expect(fractions[0]).toBe(0);
      expect(fractions[fractions.length - 1]).toBeCloseTo(1, 6);
      for (let i = 1; i < fractions.length; i += 1) {
        expect(fractions[i], `${path.id} point ${i}`).toBeGreaterThan(fractions[i - 1]);
      }
      // A plausible length for a trip through a body, in metres.
      expect(length, path.id).toBeGreaterThan(0.1);
      expect(length, path.id).toBeLessThan(2.5);
    }
  });

  it('puts the dose on the path, from one end to the other', () => {
    const line = buildRouteLine();
    for (const path of CODEINE_PATH.paths) {
      const start = line.pointAt(path.id, 0);
      const end = line.pointAt(path.id, 1);
      expect(start.distanceTo(new Vector3().fromArray(path.points[0])), path.id).toBeLessThan(0.001);
      expect(end.distanceTo(new Vector3().fromArray(path.points[path.points.length - 1])), path.id).toBeLessThan(0.001);
      // Off the end is clamped, not an error.
      expect(line.pointAt(path.id, 2).distanceTo(end)).toBeLessThan(0.001);
    }
    expect(() => line.pointAt('nowhere', 0)).toThrow('no path "nowhere"');
  });

  it("lands the dose near each step's own parts when that step ends", () => {
    const line = buildRouteLine();
    for (const step of journeySteps()) {
      const path = line.paths.get(step.pathId);
      const at = line.pointAt(step.pathId, path!.fractions[step.last]);
      const wanted = new Vector3().fromArray(
        CODEINE_PATH.paths.find((candidate) => candidate.id === step.pathId)!.points[step.last],
      );
      expect(at.distanceTo(wanted), `step ${step.step}`).toBeLessThan(0.002);
    }
  });

  it('keeps the dose out of sight until it has somewhere to be, then puts it on the path', () => {
    const line = buildRouteLine();
    const dose = line.object.children.find((child) => child.name === 'dose')!;
    expect(line.dose, 'the dose the scene reads is the one that is drawn').toBe(dose);
    expect(dose.visible).toBe(false);
    line.showDose('trunk', 0.5);
    expect(dose.visible).toBe(true);
    expect(dose.position.distanceTo(line.pointAt('trunk', 0.5))).toBe(0);
  });
});
