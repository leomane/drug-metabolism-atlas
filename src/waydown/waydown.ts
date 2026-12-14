/**
 * The way down as the page shows it: what each stop says, and how big the
 * things in its pictures are, all from data/codeine.json. Nothing here draws,
 * so the page can say where the reader is before any picture has loaded, or
 * without one.
 *
 * Sizes are in metres from here on, whatever unit the data file gives them
 * in, so that one scale runs through all four pictures.
 */

import { closeupOf } from '../closeup/closeup';
import { CODEINE, type Citation, type Journey, type SourceKey, citationOf, sourceOf } from '../journey/journey';
import { type Course, course } from './course';

export type StopId = 'liver' | 'cell' | 'membrane' | 'pocket';

/** What the panel says at one stop. */
export interface Stop {
  id: StopId;
  title: string;
  /** What kind of picture the stop is: a model, a drawing, a crystal structure. */
  kind: string;
  /** The last stop only: which drug is in the pocket. The crystal is never on screen without it. */
  label?: string;
  caption: string;
  /** A drawing only: what in it is drawn to its real size. */
  toScale?: string;
  /** Everything the stop's words lean on, each source once. */
  sources: Citation[];
}

export interface WayDown {
  title: string;
  /** The route step the way down leaves from, by its number and its title, and the branch of the fork it follows. */
  fromStep: number;
  fromTitle: string;
  fromBranch: string;
  /** The part of the body it goes into. */
  part: string;
  stops: readonly [Stop, Stop, Stop, Stop];
  /** The liver cell: the width it is drawn to, and the names in the drawing. */
  cell: { width: number; names: { nucleus: string; reticulum: string } };
  /** The membrane: its thickness, how wide the enzyme on it is, and the names in the drawing. */
  membrane: { bilayer: number; enzyme: number; names: { enzyme: string; cytosol: string; lumen: string } };
  /** How much the close-up's own view takes in across the shorter side of its picture. */
  pocketSpan: number;
}

const MICRO = 1e-6;
const NANO = 1e-9;
const ANGSTROM = 1e-10;

export function wayDownOf(journey: Journey = CODEINE): WayDown {
  const { way_down: way, enzyme_closeup: closeup } = journey;
  const [liver, cell, membrane, pocket] = way.stops;
  const cited = (keys: SourceKey[], by: string): Citation[] => {
    const sources: Citation[] = [];
    for (const key of keys) {
      const source = citationOf(sourceOf(journey, key, by));
      if (!sources.some((seen) => seen.url === source.url)) sources.push(source);
    }
    return sources;
  };
  const drawing = (stop: typeof cell | typeof membrane): Stop => ({
    id: stop.id,
    title: stop.title,
    kind: stop.picture_label,
    caption: stop.caption,
    toScale: stop.to_scale,
    sources: cited([...stop.caption_src, ...stop.to_scale_src, ...stop.labels_src], `way_down.${stop.id}`),
  });
  const step = journey.route.find((candidate) => candidate.id === way.from_step);
  if (!step) throw new Error(`the way down leaves from "${way.from_step}", which is not a route step`);
  const shown = closeupOf(journey);
  return {
    title: way.title,
    fromStep: step.step,
    fromTitle: step.title,
    fromBranch: way.from_branch,
    part: liver.part,
    stops: [
      { id: 'liver', title: liver.title, kind: liver.picture_label, caption: liver.caption, sources: cited(liver.caption_src, 'way_down.liver') },
      drawing(cell),
      drawing(membrane),
      { id: 'pocket', title: shown.title, kind: pocket.picture_label, label: shown.label, caption: shown.caption, sources: shown.sources },
    ],
    cell: { width: cell.drawn_width_um * MICRO, names: cell.labels },
    // The width is the measured one, in ångströms: the figure in nanometres is that, rounded for the caption.
    membrane: { bilayer: membrane.bilayer_nm * NANO, enzyme: membrane.enzyme_widest_angstrom * ANGSTROM, names: membrane.labels },
    pocketSpan: closeup.scene.span_angstrom * ANGSTROM,
  };
}

export const WAY_DOWN = wayDownOf();

/** Where the way down leads, stop by stop, as each of the fork's two buttons says it. */
export const WAY_LEADS = WAY_DOWN.stops.map((stop) => stop.title).join(' › ');

/**
 * How the views are framed. None of this is a claim about the body: these
 * are choices about how much of the picture a thing takes, and they are the
 * only numbers on the way down that the data file does not hold.
 */
export const FRAMING = {
  /** The share of the picture's shorter side that the liver, and the cell, take at rest. */
  liverFills: 0.62,
  cellFills: 0.6,
  /** The membrane stop takes in the membrane and the enzyme standing on it, this many times over. */
  aroundMembrane: 2.2,
  /**
   * Going into the liver, the model gives way to the cell's picture between
   * these shares of the liver's resting view: from soon after the view sets
   * off until the liver has outgrown the picture. Any closer and the model
   * stops being a liver: the line of the dose's route, drawn to be seen from
   * across the body, would fill the screen.
   */
  intoLiver: { from: 0.85, to: 0.42 },
  /**
   * Going into the cell, its drawing gives way to the membrane's while both
   * show the same thing: one line across the middle of the picture. That is
   * so between these two spans, in metres. Wider, the cell's drawing has
   * other strands in view. Narrower, the membrane begins to show its
   * thickness.
   */
  intoReticulum: { from: 3e-6, to: 8e-7 },
  /**
   * Going into the enzyme, the membrane's drawing gives way to the crystal
   * between these multiples of the enzyme's width. The drawing has let go of
   * the membrane before the first (see MembraneDrawing), so the crystal is
   * never seen lying on a membrane: nothing says which way up it would be.
   */
  intoEnzyme: { lettingGo: 1.9, from: 1.35, to: 0.9 },
} as const;

/** How far the enzyme's disc is sunk into the membrane, in metres. A sketch of "partly sunk": no source gives a depth. */
export const SUNK = 0.5 * NANO;

/** The height of the membrane with the enzyme standing on it: what the membrane stop has to hold. */
export function stackHeight({ membrane }: WayDown): number {
  return membrane.bilayer + membrane.enzyme - SUNK;
}

/**
 * The course for a liver of this size (the larger of its width and height in
 * the body model, in metres, which is known once the model has loaded).
 */
export function courseOf(way: WayDown, liver: number): Course {
  const { intoLiver, intoReticulum, intoEnzyme } = FRAMING;
  const liverRest = liver / FRAMING.liverFills;
  return course(
    [liverRest, way.cell.width / FRAMING.cellFills, stackHeight(way) * FRAMING.aroundMembrane, way.pocketSpan],
    [
      { from: liverRest * intoLiver.from, to: liverRest * intoLiver.to },
      intoReticulum,
      { from: way.membrane.enzyme * intoEnzyme.from, to: way.membrane.enzyme * intoEnzyme.to },
    ],
  );
}

/**
 * A liver to plan the course by while the model is not there to measure. It
 * only places the first hand-over: nothing is drawn at this size, and the
 * scale bar is not shown until the model is.
 */
export const LIVER_UNSEEN = 0.2;
