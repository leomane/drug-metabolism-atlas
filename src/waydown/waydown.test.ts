import { describe, expect, it } from 'vitest';
import { closeupOf } from '../closeup/closeup';
import { CODEINE } from '../journey/codeine';
import type { Journey } from '../journey/journey';
import { cellShape } from './drawings';
import { FRAMING, LIVER_UNSEEN, SUNK, courseOf, stackHeight, wayDownOf, wayLeads } from './waydown';

const WAY_DOWN = wayDownOf(CODEINE);
const CLOSEUP = closeupOf(CODEINE);

const copy = (): Journey => structuredClone(CODEINE);
const way = CODEINE.way_down;
const [liver, cell, membrane] = way.stops;
const urls = (keys: string[]) => [...new Set(keys.map((key) => CODEINE.sources[key].url))];

describe('the way down, as the page words it', () => {
  it('has the four stops in order, each in the data file’s own words', () => {
    expect(WAY_DOWN.stops.map((stop) => stop.id)).toEqual(['liver', 'cell', 'membrane', 'pocket']);
    expect(WAY_DOWN.title).toBe('The way down');
    expect(wayLeads(WAY_DOWN)).toBe('The liver › One liver cell › The membrane › Inside CYP2D6');
    expect(WAY_DOWN.stops.map((stop) => stop.title)).toEqual(['The liver', 'One liver cell', 'The membrane', 'Inside CYP2D6']);
    expect(WAY_DOWN.stops.map((stop) => stop.kind)).toEqual(['Body model', 'Drawing', 'Drawing', 'Crystal structure']);
    expect(WAY_DOWN.stops.slice(0, 3).map((stop) => stop.caption)).toEqual([liver.caption, cell.caption, membrane.caption]);
  });

  it('says of each drawing, and only of a drawing, what in it is to scale', () => {
    expect(WAY_DOWN.stops.map((stop) => stop.toScale)).toEqual([undefined, cell.to_scale, membrane.to_scale, undefined]);
    expect(cell.to_scale).toMatch(/^A drawing\./);
    expect(membrane.to_scale).toMatch(/^A drawing\./);
  });

  it('ends at the enzyme close-up, with the close-up’s own title, label, caption and sources', () => {
    const pocket = WAY_DOWN.stops[3];
    expect(pocket.title).toBe(CLOSEUP.title);
    expect(pocket.label).toBe(CODEINE.enzyme_closeup.honesty_label);
    expect(pocket.caption).toBe(CLOSEUP.caption);
    expect(pocket.sources).toEqual(CLOSEUP.sources);
    // No other stop has a label: it is the line the crystal may not be shown without.
    expect(WAY_DOWN.stops.slice(0, 3).map((stop) => stop.label)).toEqual([undefined, undefined, undefined]);
  });

  it('cites everything a stop leans on, each source once: its caption, and for a drawing its scale and its names', () => {
    const cited = WAY_DOWN.stops.map((stop) => stop.sources.map((source) => source.url));
    expect(cited[0]).toEqual(urls(liver.caption_src));
    expect(cited[1]).toEqual(urls([...cell.caption_src, ...cell.to_scale_src, ...cell.labels_src]));
    expect(cited[2]).toEqual(urls([...membrane.caption_src, ...membrane.to_scale_src, ...membrane.labels_src]));
    // The lists overlap, so a plain join would cite a source twice.
    expect(cited[2].length).toBeLessThan(membrane.caption_src.length + membrane.to_scale_src.length + membrane.labels_src.length);
    for (const stop of WAY_DOWN.stops) {
      for (const source of stop.sources) {
        expect(source.title).not.toBe('');
        expect(source.url).toMatch(/^https:\/\//);
      }
    }
  });

  it('gives every size in metres, whatever unit the data file holds it in', () => {
    expect(WAY_DOWN.cell.width).toBeCloseTo(25e-6, 15);
    expect(WAY_DOWN.membrane.bilayer).toBeCloseTo(3.75e-9, 18);
    // The measured width, 69.5 Å, and not the caption's rounded 7 nm.
    expect(WAY_DOWN.membrane.enzyme).toBeCloseTo(6.95e-9, 18);
    expect(WAY_DOWN.pocketSpan).toBeCloseTo(3.416e-9, 18);
    expect(WAY_DOWN.cell.names).toEqual({ nucleus: 'Nucleus', reticulum: 'Endoplasmic reticulum' });
    expect(WAY_DOWN.membrane.names).toEqual({ enzyme: 'CYP2D6', cytosol: 'Cytosol', lumen: 'Inside the reticulum' });
  });

  it('leaves from the fork, looking at the fork’s organ', () => {
    const fork = CODEINE.route.find((step) => step.fork)!;
    expect(WAY_DOWN.fromStep).toBe(fork.step);
    // The way back is named for that step, and the way in is on the branch the file names: the one the bar highlights.
    expect(WAY_DOWN.fromTitle).toBe(fork.title);
    expect(WAY_DOWN.fromBranch).toBe(CODEINE.fork.branches.find((branch) => branch.display === 'highlight')!.id);
    expect(WAY_DOWN.part).toBe(CODEINE.fork.organ);
  });

  it('refuses a way down that leaves from nowhere, or cites a source the file does not hold', () => {
    const lost = copy();
    lost.way_down.from_step = 'spleen';
    expect(() => wayDownOf(lost)).toThrow(/leaves from "spleen"/);
    for (const edit of [
      (journey: Journey) => journey.way_down.stops[0].caption_src.push('nobody_2026'),
      (journey: Journey) => journey.way_down.stops[1].to_scale_src.push('nobody_2026'),
      (journey: Journey) => journey.way_down.stops[2].labels_src.push('nobody_2026'),
    ]) {
      const journey = copy();
      edit(journey);
      expect(() => wayDownOf(journey)).toThrow(/cites "nobody_2026"/);
    }
  });
});

describe('the course the way down takes', () => {
  const liverSize = 0.21;
  const taken = courseOf(WAY_DOWN, liverSize);

  it('rests each stop with its subject filling the share of the picture the framing gives it', () => {
    const [atLiver, atCell, atMembrane, atPocket] = taken.rests;
    expect(liverSize / atLiver).toBeCloseTo(FRAMING.liverFills, 12);
    expect(WAY_DOWN.cell.width / atCell).toBeCloseTo(FRAMING.cellFills, 12);
    // The membrane and the enzyme standing on it, a little sunk, fit with room on both sides.
    expect(stackHeight(WAY_DOWN)).toBeCloseTo(3.75e-9 + 6.95e-9 - SUNK, 18);
    expect(atMembrane).toBeCloseTo(stackHeight(WAY_DOWN) * FRAMING.aroundMembrane, 18);
    expect(atPocket).toBe(WAY_DOWN.pocketSpan);
  });

  it('covers about eight powers of ten', () => {
    const decades = Math.log10(taken.rests[0] / taken.rests[3]);
    expect(decades).toBeGreaterThan(7.9);
    expect(decades).toBeLessThan(8.1);
  });

  it('is a course for any liver a body model could hold, and for none at all', () => {
    for (const size of [0.12, 0.21, 0.3, LIVER_UNSEEN]) expect(() => courseOf(WAY_DOWN, size)).not.toThrow();
  });

  it('hands over from the model before the liver has grown past about twice the picture', () => {
    const { from, to } = taken.handovers[0];
    expect(liverSize / from).toBeLessThan(1);
    expect(liverSize / to).toBeGreaterThan(1);
    expect(liverSize / to).toBeLessThan(2);
  });

  it('hands over to the membrane only once the strand it goes in on crosses the whole picture', () => {
    const { flat } = cellShape(WAY_DOWN.cell.width).entry;
    const level = flat[1].x - flat[0].x;
    // In a picture as wide as 16:9, at the span where the hand-over starts.
    expect(level).toBeGreaterThanOrEqual((taken.handovers[1].from * 16) / 9);
    // And it starts and ends while the membrane is still too thin to be more than a line or a narrow band, in a picture 1,080 px tall.
    expect((WAY_DOWN.membrane.bilayer / taken.handovers[1].from) * 1080).toBeLessThan(2);
    expect((WAY_DOWN.membrane.bilayer / taken.handovers[1].to) * 1080).toBeLessThan(6);
  });

  it('lets go of the membrane before the crystal comes in, and brings the crystal in while the whole enzyme is in view', () => {
    const { lettingGo, from, to } = FRAMING.intoEnzyme;
    expect(WAY_DOWN.membrane.enzyme * lettingGo).toBeLessThan(taken.rests[2]);
    expect(lettingGo).toBeGreaterThan(from);
    // The disc fits the picture when the crystal starts to show, so the two outlines can be compared.
    expect(from).toBeGreaterThan(1);
    expect(taken.handovers[2]).toEqual({ from: WAY_DOWN.membrane.enzyme * from, to: WAY_DOWN.membrane.enzyme * to });
  });
});
