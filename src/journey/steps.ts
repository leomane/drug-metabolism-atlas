/**
 * The journey as a sequence to play: each route step tied to the stretch of
 * path the dose travels during it, the parts it lights, and the sources
 * behind what it says.
 *
 * The pace is set for reading, not by the body: the dose takes the same few
 * seconds to travel every stretch, then rests for as long as the step's words
 * take to read. That is a lie about the body — absorption takes tens of
 * minutes and the trip from the liver to the brain takes seconds — so the app
 * says so out loud rather than pretending the clock means anything. See
 * PACE_NOTE.
 */

import { CODEINE, type Agent, type Journey, type Source } from './journey';
import { CODEINE_PATH, type JourneyPath } from './path';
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

/** Said in the panel, because the animation's pace is not the body's. */
export const PACE_NOTE =
  'Each step waits long enough to be read, and the journey stops at the fork until you press Play. The body keeps no such pace: absorption takes tens of minutes, and the trip from liver to brain takes seconds.';

export interface JourneyStep {
  step: number;
  id: string;
  title: string;
  caption: string;
  agent: Agent;
  /** Hero-body part ids this step lights. */
  parts: string[];
  role?: 'site_of_action' | 'site_of_clearance';
  /** Set on the step where the dose splits, which shows the fork view. */
  fork?: true;
  partNote?: string;
  agentNote?: string;
  sources: Source[];
  /** The path the dose travels during the step, and the points it runs between. */
  pathId: string;
  first: number;
  last: number;
  /** Set when the dose starts this step somewhere other than where the last one ended. */
  restartsAt?: string;
}

/** Which parts wear an accent, and which: coral where the drug acts, teal where it is cleared. */
export function accentsOf(journey: Journey = CODEINE): Record<string, AccentName> {
  const accents: Record<string, AccentName> = { [journey.site_of_action.organ]: 'coral' };
  for (const site of journey.site_of_clearance) accents[site.organ] = 'teal';
  return accents;
}

/** The steps in travel order, each tied to its stretch of path. */
export function journeySteps(journey: Journey = CODEINE, path: JourneyPath = CODEINE_PATH): JourneyStep[] {
  const legs = path.paths.flatMap((candidate) =>
    candidate.legs.map((leg) => ({ ...leg, pathId: candidate.id, startsPath: leg === candidate.legs[0] })),
  );
  return journey.route.map((step) => {
    const leg = legs.find((candidate) => candidate.step === step.step);
    if (!leg || leg.id !== step.id) throw new Error(`step ${step.step} (${step.id}) has no stretch of path`);
    const sources = step.src.map((key) => {
      const source = journey.sources[key];
      if (!source) throw new Error(`step ${step.step} cites "${key}", which is not in the sources`);
      return source;
    });
    const branch = path.paths.find((candidate) => candidate.id === leg.pathId)?.branches_from;
    return {
      step: step.step,
      id: step.id,
      title: step.title,
      caption: step.caption,
      agent: step.agent,
      parts: step.parts,
      role: step.role,
      ...(step.fork ? { fork: step.fork } : {}),
      partNote: step.part_note,
      agentNote: step.agent_note,
      sources,
      pathId: leg.pathId,
      first: leg.first,
      last: leg.last,
      // A branch starts where its parent ended, so the dose goes back there.
      ...(leg.startsPath && branch ? { restartsAt: branch } : {}),
    };
  });
}

/** True for a step a playing journey stops at by itself: the fork, whose figure nobody reads on a timer. */
export function holdsAt(step: JourneyStep): boolean {
  return step.fork === true;
}

/**
 * How long a step stays up while the journey plays: long enough for the dose
 * to travel its stretch and for everything the panel says to be read. A step
 * that holds lasts only until the dose arrives, because the journey stops there.
 */
export function stepSeconds(step: JourneyStep): number {
  if (holdsAt(step)) return TRAVEL_SECONDS;
  const words = [step.title, step.caption, step.partNote, step.agentNote]
    .filter((text) => text !== undefined)
    .join(' ')
    .split(/\s+/).length;
  return Math.max(TRAVEL_SECONDS, SETTLE_SECONDS + words / WORDS_PER_SECOND);
}

/** What the moving dose stands for during a step, in words. */
export const AGENT_LABEL: Record<Agent, string> = {
  codeine: 'Codeine',
  morphine: 'Morphine',
  codeine_and_metabolites: 'Codeine and its metabolites',
};
