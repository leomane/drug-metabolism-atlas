import { describe, expect, it } from 'vitest';
import { FrameMeter } from './timing';

describe('frame meter', () => {
  it('reports once per interval, from the frames inside it', () => {
    const meter = new FrameMeter(500);
    const reports = [];
    for (let frame = 0; frame <= 60; frame += 1) {
      const report = meter.tick(frame * (1000 / 60), true);
      if (report) reports.push(report);
    }
    expect(reports).toHaveLength(2); // at 500 ms and 1,000 ms
    expect(reports[0].fps).toBeCloseTo(60, 6);
    expect(reports[0].frameMs).toBeCloseTo(1000 / 60, 6);
    expect(reports[0].worstMs).toBeCloseTo(1000 / 60, 6);
    expect(reports.map((report) => report.drawn)).toEqual([30, 30]);
  });

  it('counts the frames the picture was drawn in apart from the frames there were', () => {
    const meter = new FrameMeter(500);
    const reports = [];
    // A picture that changes for the first half second, in every third frame, and then rests.
    for (let frame = 0; frame <= 60; frame += 1) {
      const report = meter.tick(frame * (1000 / 60), frame <= 30 && frame % 3 === 0);
      if (report) reports.push(report);
    }
    expect(reports.map((report) => report.drawn)).toEqual([10, 0]); // frames 3 to 30; the first frame only starts the clock
    expect(reports.map((report) => Math.round(report.fps))).toEqual([60, 60]);
  });

  it('shows a dropped frame as the worst frame time', () => {
    const meter = new FrameMeter(500);
    const times = [0, 16, 32, 48, 98, 114, 130, 500];
    const report = times.map((t) => meter.tick(t, true)).find((r) => r !== null);
    expect(report?.worstMs).toBe(370);
    expect(report?.fps).toBeCloseTo((7 * 1000) / 500, 6);
  });

  it('starts counting from the first frame it sees', () => {
    const meter = new FrameMeter(500);
    expect(meter.tick(10_000, true)).toBeNull();
    expect(meter.tick(10_499, true)).toBeNull();
    expect(meter.tick(10_500, true)).toMatchObject({ fps: 4, drawn: 2 });
  });
});
