/**
 * The journey as a sequence to play: each route step tied to the stretch of
 * path the dose travels during it, the parts it lights, the sources behind
 * what it says, and how long it stays up.
 *
 * The pace is set for reading, not by the body: the dose takes the same few
 * seconds to travel every stretch, then rests for as long as the step's words
 * take to read. That is a lie about the body, so the app says so out loud
 * rather than pretending the clock means anything. See PACE_NOTE.
 */

import { type Citation, type Journey, type RouteStep, citationOf, sourceOf } from './journey';
import { forkCitations } from './fork';
import { type JourneyPath, legFor } from './path';
import type { AccentName } from '../scene/accents';

/** How long the dose takes to travel one step's stretch of path, in seconds. */
export const TRAVEL_SECONDS = 3.2;
/**
 * The reading pace a playing journey allows for: 200 words a minute, a little
 * under the usual silent-reading speed because the eye is also on the body,
 * plus a beat to find the caption when the step changes.
 */
const WORDS_PER_SECOND = 200 / 60;
const SETTLE_SECONDS = 1;

/**
 * Said in the panel, because the animation's pace is not the body's. It says
 * how the player behaves and puts no figure on the body: the times the
 * sources give are in the steps they belong to.
 */
export const PACE_NOTE =
  'Each step waits long enough to be read, and the journey stops at the fork until you press Play. The body keeps no such pace.';

/** The accent each role wears: coral where the drug acts, teal where the body clears it. */
const ROLE_ACCENT: Record<NonNullable<RouteStep['role']>, AccentName> = {
  site_of_action: 'coral',
  site_of_clearance: 'teal',
};

export interface JourneyStep {
  step: number;
  id: string;
  title: string;
  caption: string;
  /** What the moving dose stands for during the step, as the panel names it. */
  agent: string;
  /** Hero-body part ids this step lights. */
  parts: string[];
  /** The accent the step's own words wear, when it is where the drug acts or is cleared. */
  accent?: AccentName;
  /** Set on the step where the dose splits, which shows the fork view. */
  fork?: true;
  partNote?: string;
  agentNote?: string;
  /** Everything the step leans on, each source once: its own, and on the fork step the figure's too. */
  sources: Citation[];
  /** The path the dose travels during the step, and the points it runs between. */
  pathId: string;
  first: number;
  last: number;
  /** True where a playing journey stops by itself: the fork, whose figure nobody reads on a timer. */
  holds: boolean;
  /**
   * How long the step stays up while the journey plays, in seconds: long
   * enough for the dose to travel its stretch and for the panel's words to be
   * read. A step that holds lasts only until the dose arrives.
   */
  seconds: number;
}

/** Which parts wear an accent, and which: coral where the drug acts, teal where it is cleared. */
export function accentsOf(journey: Journey): Record<string, AccentName> {
  const accents: Record<string, AccentName> = { [journey.site_of_action.organ]: ROLE_ACCENT.site_of_action };
  for (const site of journey.site_of_clearance) accents[site.organ] = ROLE_ACCENT.site_of_clearance;
  return accents;
}

/** How long a step's words take to read, with whatever else stands over them (`also`) and is read in the step's time. */
function readingSeconds(step: RouteStep, also?: string): number {
  const words = [also, step.title, step.caption, step.part_note, step.agent_note]
    .filter((text) => text !== undefined)
    .join(' ')
    .split(/\s+/).length;
  return Math.max(TRAVEL_SECONDS, SETTLE_SECONDS + words / WORDS_PER_SECOND);
}

/** The steps of a journey in travel order, each tied to its stretch of the path drawn for it. */
export function journeySteps(journey: Journey, path: JourneyPath): JourneyStep[] {
  return journey.route.map((step, index) => {
    const travelled = path.paths.find((candidate) => legFor(candidate, step.step)?.id === step.id);
    const leg = travelled && legFor(travelled, step.step);
    if (!leg) throw new Error(`step ${step.step} (${step.id}) has no stretch of path`);
    const agent = journey.agents[step.agent];
    if (!agent) throw new Error(`step ${step.step} (${step.id}) carries "${step.agent}", which the journey's agents do not name`);
    const sources = step.src.map((key) => citationOf(sourceOf(journey, key, `step ${step.step}`)));
    if (step.fork) {
      for (const cited of forkCitations(journey)) {
        if (!sources.some((seen) => seen.url === cited.url)) sources.push(cited);
      }
    }
    const holds = step.fork === true;
    // The journey's point stands over the first step, and on a phone or in a short window it leaves
    // the screen with that step. So the first step stays up long enough for both to be read.
    const lead = index === 0 ? journey.thesis.headline : undefined;
    return {
      step: step.step,
      id: step.id,
      title: step.title,
      caption: step.caption,
      agent,
      parts: step.parts,
      ...(step.role ? { accent: ROLE_ACCENT[step.role] } : {}),
      ...(step.fork ? { fork: step.fork } : {}),
      partNote: step.part_note,
      agentNote: step.agent_note,
      sources,
      pathId: travelled.id,
      first: leg.first,
      last: leg.last,
      holds,
      seconds: holds ? TRAVEL_SECONDS : readingSeconds(step, lead),
    };
  });
}
