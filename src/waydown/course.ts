/**
 * The way down as a course: how wide a view each stop rests at, and where
 * one stop's picture gives way to the next. Nothing here knows what the
 * pictures are, so the rules can be tested without drawing anything.
 *
 * A view is measured by its span: how many metres lie across the shorter
 * side of the picture. Every picture on the way down is drawn at the span
 * the course gives for that moment, so two pictures that share the screen
 * during a hand-over are at one scale, and the scale bar is true of both.
 *
 * - Position along the way is a number: 0 at the first stop, 1 at the
 *   second, and so on. Between two stops the span changes by equal ratios
 *   for equal steps, so going from centimetres to micrometres feels as even
 *   as going from micrometres to nanometres.
 * - A hand-over is a pair of spans. Wider than the first, only the outgoing
 *   picture shows; narrower than the second, only the incoming one; between
 *   them the two are mixed, and their strengths always add up to one.
 * - Under reduced motion it is the same course with no in-between: the
 *   position jumps from one whole number to the next.
 */

/** Where one picture gives way to the next: it is all there at `from` metres and wider, and gone at `to` and narrower. */
export interface Handover {
  from: number;
  to: number;
}

export interface Course {
  /** The span at each stop, first to last. */
  rests: readonly number[];
  /** The hand-over after each stop but the last. */
  handovers: readonly Handover[];
}

/** What to draw at one position on the way. */
export interface Shot {
  /** Metres across the shorter side of the picture. */
  span: number;
  /** How strongly each stop's picture shows, from 0 to 1. */
  shows: number[];
}

/**
 * A course, checked: each stop narrower than the last, and each hand-over
 * wholly between the two stops it joins, so that a view at rest shows one
 * picture and only one.
 */
export function course(rests: readonly number[], handovers: readonly Handover[]): Course {
  if (rests.length < 2 || handovers.length !== rests.length - 1) throw new Error('a course needs two stops or more, and a hand-over between each pair');
  handovers.forEach(({ from, to }, index) => {
    const [wider, narrower] = [rests[index], rests[index + 1]];
    if (!(wider >= from && from > to && to >= narrower && narrower > 0)) {
      throw new Error(`hand-over ${index + 1} (${from} to ${to} m) does not lie between its stops (${wider} and ${narrower} m)`);
    }
  });
  return { rests, handovers };
}

/** Position `at` kept on the course. */
function onCourse({ rests }: Course, at: number): number {
  return Math.min(rests.length - 1, Math.max(0, at));
}

/** The span at a position: geometric between the two stops it lies between. */
export function spanAt(way: Course, at: number): number {
  const position = onCourse(way, at);
  const leg = Math.min(way.rests.length - 2, Math.floor(position));
  return way.rests[leg] * (way.rests[leg + 1] / way.rests[leg]) ** (position - leg);
}

/** Slow in, slow out, from 0 at 0 and below to 1 at 1 and above. */
export function smooth(share: number): number {
  const t = Math.min(1, Math.max(0, share));
  return t * t * (3 - 2 * t);
}

/**
 * How far a view has come on its way in from one span to a narrower one: 0
 * at `from` and wider, 1 at `to` and narrower, by equal steps for equal
 * ratios between them, eased at both ends. Everything that changes with the
 * span on the way down changes by this: which picture shows, where in a
 * drawing the view is centred, how much of a drawing is drawn.
 */
export function passed(span: number, from: number, to: number): number {
  return smooth(Math.log(from / span) / Math.log(from / to));
}

/** How much of a hand-over is behind a view of this span: 0 before it, 1 once the incoming picture has the screen. */
const gone = ({ from, to }: Handover, span: number) => passed(span, from, to);

export function shotAt(way: Course, at: number): Shot {
  const span = spanAt(way, at);
  const shows = way.rests.map((_, stop) => {
    const arrived = stop === 0 ? 1 : gone(way.handovers[stop - 1], span);
    const staying = stop === way.handovers.length ? 1 : 1 - gone(way.handovers[stop], span);
    return arrived * staying;
  });
  return { span, shows };
}

/** A leg takes this long for each power of ten it crosses, within limits: a short leg is not a flash, a long one not a wait. */
const SECONDS_PER_DECADE = 0.75;
const LEG_SECONDS = { least: 1.6, most: 3.2 } as const;

/** How long the leg after stop `leg` takes to travel, in seconds. */
export function legSeconds(way: Course, leg: number): number {
  const decades = Math.log10(way.rests[leg] / way.rests[leg + 1]);
  return Math.min(LEG_SECONDS.most, Math.max(LEG_SECONDS.least, decades * SECONDS_PER_DECADE));
}

/** How long it takes to travel from one position on the way to another, in either direction, in seconds. */
export function travelSeconds(way: Course, from: number, to: number): number {
  const [low, high] = [onCourse(way, Math.min(from, to)), onCourse(way, Math.max(from, to))];
  let seconds = 0;
  for (let leg = Math.floor(low); leg < high; leg += 1) seconds += legSeconds(way, leg) * (Math.min(high, leg + 1) - Math.max(low, leg));
  return seconds;
}
