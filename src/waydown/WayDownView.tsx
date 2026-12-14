import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount, untrack } from 'solid-js';
import { CLOSEUP } from '../closeup/closeup';
import type { PocketScene } from '../closeup/PocketScene';
import StructureCredit from '../closeup/StructureCredit';
import AnatomyCredit from '../scene/AnatomyCredit';
import { easeInOutCubic } from '../scene/cameraMath';
import type { GlassScene } from '../scene/GlassScene';
import { TOGGLE } from '../scene/sheetToggle';
import CellDrawing from './CellDrawing';
import MembraneDrawing from './MembraneDrawing';
import { passed, shotAt, travelSeconds } from './course';
import { scaleBar } from './scale';
import { FRAMING, LIVER_UNSEEN, WAY_DOWN, courseOf } from './waydown';

/** How the picture gets from one stop to the next: through a matched crossfade, or in one cut. */
type Way = 'fade' | 'cut';
/** A picture that has to load: the body model and the crystal structure. The drawings are part of the page. */
export type Loaded = 'loading' | 'ready' | 'unavailable';

/** What the journey gives the way down: its body model, and the way back. */
export interface WayDownProps {
  /** The journey's body model, once it is in and showing the fork's step. */
  body: GlassScene | undefined;
  bodyState: Loaded;
  /** How much of the body model has been downloaded, from 0 to 1. */
  bodyLoaded: number;
  /** True if the reader came from the fork, with the body on screen: the camera then moves in on the liver. By the address it is there at once. */
  arriving: boolean;
  /** How strongly the body's picture should show, from 0 to 1. The picture is the journey's, and is handed back whole. */
  onBody: (shows: number) => void;
  /** Say something to a reader who cannot see the picture. */
  announce: (words: string) => void;
  /** Go back to the journey, at the fork. */
  onLeave: () => void;
}

const STOPS = WAY_DOWN.stops;
const [LIVER, CELL, MEMBRANE, POCKET] = [0, 1, 2, 3];
const ANGSTROM = 1e-10;
/** The scale bar is at most this long, in CSS pixels, and never more than this share of the picture's width. */
const BAR = { longest: 120, share: 0.3 } as const;
const WAYS: { way: Way; name: string }[] = [
  { way: 'fade', name: 'Crossfade' },
  { way: 'cut', name: 'Clean cut' },
];
const REDUCED_NOTE = 'Your browser asks for reduced motion, so the picture changes in one cut at every stop.';
const WAYS_NOTE = 'The same four stops, two ways of getting between them. Both are here to be compared.';
/** What the keyboard does to the crystal, which a mouse turns by dragging. */
const KEYS_NOTE = 'With the picture in focus, the arrow keys turn the molecule, + and − bring it nearer or take it further, and 0 puts it back.';
/** One press of an arrow key turns the crystal by this much, and one press of + or − changes its distance by this factor. */
const TURN = Math.PI / 18;
const NEARER = 1 / 1.2;
const LEAVE = `Back to the journey: step ${WAY_DOWN.fromStep}, ${WAY_DOWN.fromTitle}`;

/**
 * The way down: from the liver, through one liver cell and the membrane of
 * its reticulum, to the pocket of the enzyme at the fork, with a scale bar
 * that is true of every picture on the way.
 *
 * The reader comes to it from the fork, by the button on the branch that
 * makes morphine, and it takes the journey's place on the journey's stage:
 * the same body model moves in on its liver, and the words beside it become
 * the stop's. The button above the picture, or Escape, goes back to the
 * fork.
 *
 * Four pictures lie over one another. The first is the journey's body model,
 * in the journey's own canvas, and the last is the crystal structure in
 * Mol*. The two between them are drawings. A position along the way says how
 * wide the view is (see course.ts), and every picture that shows is drawn to
 * that width in one box, so two that share the screen during a hand-over are
 * at one scale. The bar below them is worked out from the same width, and in
 * the two 3D pictures it is true at the depth of the picture's middle.
 *
 * Between stops the picture either travels, crossfading from one to the next
 * where the two show the same thing, or cuts. Both are built, because Step 3
 * exists to choose between them: the switch beside Back and Next changes
 * one for the other. Where the browser asks for reduced motion the picture
 * always cuts.
 *
 * The words beside the picture are the stop's own, from data/codeine.json.
 * They change as soon as the picture sets off, with one exception: while
 * the crystal is on screen at all, the words are the pocket's, because that
 * picture may not be shown without the line that says which drug is in it.
 * What in a drawing is to scale is the stop's extra matter: on a phone it
 * waits behind the button the journey's notes wait behind.
 *
 * The arrow keys go from stop to stop. At rest on the crystal the picture
 * can take the focus, and the arrow keys then turn the molecule.
 *
 * Adding ?descent to the address opens the atlas here. Two more words in the
 * address are for looking closely: way=cut opens it cutting, and at=1.5
 * opens it part-way between two stops (here half-way from the second to the
 * third), held still, so that one moment of a crossfade can be studied.
 */
export default function WayDownView(props: WayDownProps) {
  let frame!: HTMLDivElement;
  let pocketHost!: HTMLDivElement;
  let panel!: HTMLElement;
  let pocket: PocketScene | undefined;
  let unmounted = false;
  /** The animation frame the travelling picture has asked for, and how to stop hearing from Mol* when it draws. */
  let moving = 0;
  let unwatch: (() => void) | undefined;
  /** Whether the molecule viewer has been asked for. */
  let asked = false;
  /** Whether the body model is all that is on screen: its camera then travels back to the journey's view when the reader leaves. */
  let bodyAlone = false;

  const params = new URLSearchParams(window.location.search);
  /** How the reader came is settled when the way down opens. */
  const arriving = untrack(() => props.arriving);
  /** Where the address asks the picture to open: `at=1.5` is half-way between the second stop and the third. From the fork it opens on the liver. */
  const opening = () => {
    const asked = arriving ? 0 : Number(params.get('at'));
    return Number.isFinite(asked) ? Math.min(STOPS.length - 1, Math.max(0, asked)) : 0;
  };
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const [reduced, setReduced] = createSignal(motion.matches);
  const [way, setWay] = createSignal<Way>(params.get('way') === 'cut' ? 'cut' : 'fade');
  /** Where on the way the picture is: 0 at the liver, 3 at the pocket, and anything between while it travels. */
  const [at, setAt] = createSignal(opening());
  /** The stop the reader has asked for. */
  const [goal, setGoal] = createSignal(Math.round(opening()));
  const [box, setBox] = createSignal({ width: 1, height: 1 });
  const [pocketState, setPocketState] = createSignal<Loaded>('loading');
  /** Whether the body's camera has come to rest on the liver. By the address it is there from the start. */
  const [landed, setLanded] = createSignal(!arriving);
  /** How wide the crystal's view is, in metres, as Mol* last drew it at rest: the reader can zoom it there. */
  const [pocketSpan, setPocketSpan] = createSignal<number | null>(null);
  /** Whether the reader has opened the stop's extra matter, where it is put away (a phone held upright). */
  const [opened, setOpened] = createSignal(false);

  /** The larger of the liver's width and height in the model, in metres. */
  const liver = createMemo(() => {
    if (!props.body) return LIVER_UNSEEN;
    const { x, y } = props.body.partSize(WAY_DOWN.part);
    return Math.max(x, y);
  });
  const course = createMemo(() => courseOf(WAY_DOWN, liver()));
  const shot = createMemo(() => shotAt(course(), at()));
  const travelling = () => at() !== goal();
  /** The picture that shows most, and whether it is there to be seen. */
  const strongest = createMemo(() => shot().shows.indexOf(Math.max(...shot().shows)));
  const there = () => (strongest() === LIVER ? props.bodyState : strongest() === POCKET ? pocketState() : 'ready');
  /** The stop whose words are up. */
  const told = createMemo(() => STOPS[shot().shows[POCKET] > 0 ? POCKET : goal()]);
  /** Whether the crystal is the reader's to turn: at rest on it, with the crystal there. */
  const turnable = () => at() === POCKET && pocketState() === 'ready';

  const shorter = () => Math.min(box().width, box().height);
  /** At rest on the crystal the view is the reader's to zoom, so the bar measures what Mol* is showing. */
  const span = () => (turnable() ? (pocketSpan() ?? shot().span) : shot().span);
  const barFor = (metres: number) => scaleBar(metres / shorter(), Math.min(BAR.longest, box().width * BAR.share));
  const bar = createMemo(() => barFor(span()));

  /**
   * How strongly each picture is laid on. The crystal's picture has a
   * background of its own, so while it comes in over the membrane's drawing
   * the drawing stays whole underneath: the two then mix in the shares the
   * course gives. The other three have none, and each is simply as strong
   * as the course says.
   */
  const laidOn = (stop: number) => {
    const { shows } = shot();
    return stop === MEMBRANE && shows[POCKET] > 0 && shows[POCKET] < 1 ? 1 : shows[stop];
  };
  const layer = (stop: number) => ({ opacity: laidOn(stop), visibility: shot().shows[stop] > 0 ? 'visible' : 'hidden' }) as const;

  /** A stop in words, for a reader who cannot see it: where it is on the way, what its picture is, and what the bar under it stands for. */
  function said(stop: number): string {
    const { title, kind, label, caption, toScale } = STOPS[stop];
    const words = [`Stop ${stop + 1} of ${STOPS.length}`, title, kind, label, caption, toScale].filter(Boolean).map((part) => part!.replace(/\.$/, ''));
    // The liver's bar is not known, or shown, until the model is there to measure.
    const measured = stop !== LIVER || props.body !== undefined;
    return `${words.join('. ')}.${measured ? ` The scale bar stands for ${barFor(course().rests[stop]).spoken}.` : ''}`;
  }

  function go(to: number): void {
    const stop = Math.min(STOPS.length - 1, Math.max(0, to));
    if (stop === goal()) return;
    setGoal(stop);
    // Whatever zoom the reader left the crystal at is given up: it is brought back to the scene's own view.
    setPocketSpan(null);
    props.announce(said(stop));
    cancelAnimationFrame(moving);
    if (way() === 'cut' || reduced()) {
      setAt(stop);
      return;
    }
    const from = at();
    const seconds = travelSeconds(course(), from, stop);
    let start: number | null = null;
    const move = (time: number) => {
      start ??= time;
      const share = Math.min(1, (time - start) / (seconds * 1000));
      setAt(share < 1 ? from + (stop - from) * easeInOutCubic(share) : stop);
      if (share < 1) moving = requestAnimationFrame(move);
    };
    moving = requestAnimationFrame(move);
  }

  function choose(next: Way): void {
    setWay(next);
    // A picture caught between two stops has nowhere to be once cuts are asked for.
    if (next === 'cut' && travelling()) {
      cancelAnimationFrame(moving);
      setAt(goal());
    }
  }

  /** The keyboard's hold on the crystal: the arrows turn it, + and − move the view in and out, and 0 or Home puts it back. */
  function turn(event: KeyboardEvent): void {
    if (!pocket) return;
    const { key } = event;
    if (key === 'ArrowLeft') pocket.turn(-TURN, 0);
    else if (key === 'ArrowRight') pocket.turn(TURN, 0);
    else if (key === 'ArrowUp') pocket.turn(0, TURN);
    else if (key === 'ArrowDown') pocket.turn(0, -TURN);
    else if (key === '+' || key === '=') pocket.stand(NEARER);
    else if (key === '-' || key === '−') pocket.stand(1 / NEARER);
    else if (key === '0' || key === 'Home') pocket.lookAt(course().rests[POCKET] / ANGSTROM, 1);
    else return;
    event.preventDefault(); // or the arrows would scroll the page as well
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      props.onLeave();
      return;
    }
    const from = event.target instanceof Element ? event.target : null;
    if (from?.closest('.way-turn')) {
      turn(event);
      return;
    }
    // Let a focused button have the arrows to itself.
    if (from?.closest('button, a, input')) return;
    if (event.key === 'ArrowRight') go(goal() + 1);
    if (event.key === 'ArrowLeft') go(goal() - 1);
  }

  /** Stand the crystal's camera where the course has the view, if the crystal shows there. */
  function place(scene: PocketScene): void {
    const { span: wide, shows } = shot();
    if (shows[POCKET] === 0) return;
    const { handovers, rests } = course();
    scene.lookAt(wide / ANGSTROM, passed(wide, handovers[MEMBRANE].to, rests[POCKET]));
  }

  async function startPocket(): Promise<void> {
    try {
      const { mountPocket } = await import('../closeup/PocketScene');
      if (unmounted) return;
      // If the crystal arrives while the picture is part-way, its first picture is already at the course's width.
      const mounted = await mountPocket(pocketHost, CLOSEUP.sceneUrl, place);
      if (unmounted) {
        mounted.dispose();
        return;
      }
      pocket = mounted;
      // Only at rest there is the view the reader's. On the way it is the course's, and Mol* may draw a frame behind it.
      unwatch = mounted.onDraw(() => {
        if (untrack(() => at() === POCKET && goal() === POCKET)) setPocketSpan(mounted.span() * ANGSTROM);
      });
      setPocketState('ready');
    } catch (error) {
      console.error('The enzyme close-up is unavailable:', error);
      if (!unmounted) setPocketState('unavailable');
    }
  }

  // The body model, held on the liver at the course's width while it shows, and at rest while it does not.
  // It is held in this picture's box, wherever that lies on the journey's canvas, so a box that changes shape is read again.
  createEffect(() => {
    const body = props.body;
    if (!body) return;
    const { span: wide, shows } = shot();
    box();
    body.rest(shows[LIVER] === 0);
    if (shows[LIVER] > 0) body.lookInto(WAY_DOWN.part, wide, { within: frame, ease: arriving, arrived: () => setLanded(true) });
  });
  createEffect(() => {
    const shows = laidOn(LIVER);
    bodyAlone = shows === 1;
    props.onBody(shows);
  });

  // One after the other: the first stop needs only the body, and two renderers starting at once would both be slow.
  // From the fork the body is there already, but its camera is on its way in to the liver, and the viewer waits for it
  // to land. Starting up, the viewer holds the page for up to a second at a time: timed on a real graphics card, that
  // made three seconds of stutter out of a glide of 0.9. A reader who has already gone on to the next stop is not
  // kept waiting for a camera they no longer watch, and nor is one whose body model has been lost.
  createEffect(() => {
    if (asked || props.bodyState === 'loading') return;
    if (!landed() && goal() === LIVER && props.bodyState === 'ready') return;
    asked = true;
    void startPocket();
  });

  // The crystal, seen at the course's width while the picture travels. Once it has arrived the view is the reader's.
  // A picture that changes shape needs nothing from here: PocketScene keeps the sides in by itself.
  createEffect(() => {
    if (pocketState() === 'ready' && pocket) place(pocket);
  });

  // A reader who turns motion off part-way gets the stop they asked for at once.
  createEffect(
    on(reduced, (off) => {
      if (!off || !travelling()) return;
      cancelAnimationFrame(moving);
      setAt(goal());
    }),
  );

  // Every stop starts with its extra matter put away, whatever the reader did at the last one.
  createEffect(on(told, () => setOpened(false), { defer: true }));

  onMount(() => {
    const measure = () => setBox({ width: Math.max(1, frame.clientWidth), height: Math.max(1, frame.clientHeight) });
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(frame);
    const onMotion = () => setReduced(motion.matches);
    motion.addEventListener('change', onMotion);
    window.addEventListener('keydown', onKeyDown);
    onCleanup(() => {
      resized.disconnect();
      motion.removeEventListener('change', onMotion);
      window.removeEventListener('keydown', onKeyDown);
    });
    props.announce(`${WAY_DOWN.title}. ${said(goal())} Escape goes back to the journey.`);
    // The button that brought the reader here has left the page: the focus goes to the words that took its place.
    if (arriving) panel.focus();
  });

  onCleanup(() => {
    unmounted = true;
    cancelAnimationFrame(moving);
    unwatch?.();
    pocket?.dispose();
    pocket = undefined;
    // The body goes back to the journey: drawing, whole, and at the journey's view.
    const body = props.body;
    body?.rest(false);
    body?.lookInto(null, 0, { ease: bodyAlone });
    props.onBody(1);
  });

  const picture = () => {
    const stop = STOPS[strongest()];
    if (strongest() === POCKET) return CLOSEUP.picture;
    const names = strongest() === CELL ? WAY_DOWN.cell.names : strongest() === MEMBRANE ? WAY_DOWN.membrane.names : {};
    const named = Object.values(names);
    return `${stop.kind}: ${stop.title}.${named.length > 0 ? ` Named in it: ${named.join(', ')}.` : ''}`;
  };

  return (
    <div
      class="way"
      data-stop={told().id}
      data-way={reduced() ? 'cut' : way()}
      data-travelling={travelling() ? '' : undefined}
      data-body={props.bodyState}
      data-pocket={pocketState()}
      data-span={span().toExponential(4)}
      data-liver={props.body ? liver().toFixed(4) : undefined}
    >
      <button type="button" class="way-leave" aria-label={LEAVE} onClick={() => props.onLeave()}>
        <span>{WAY_DOWN.fromTitle}</span>
      </button>
      <div class="stage-canvas pocket-canvas way-picture" ref={frame} role="img" aria-label={picture()}>
        <div class="way-layer" data-layer="cell" style={layer(CELL)}>
          <CellDrawing
            cell={WAY_DOWN.cell}
            span={shot().span}
            width={box().width}
            height={box().height}
            rest={course().rests[CELL]}
            closedIn={course().handovers[CELL].from}
          />
        </div>
        <div class="way-layer" data-layer="membrane" style={layer(MEMBRANE)}>
          <MembraneDrawing
            membrane={WAY_DOWN.membrane}
            span={shot().span}
            width={box().width}
            height={box().height}
            far={course().handovers[CELL].to}
            rest={course().rests[MEMBRANE]}
            lettingGo={WAY_DOWN.membrane.enzyme * FRAMING.intoEnzyme.lettingGo}
            enzymeOnly={course().handovers[MEMBRANE].from}
          />
        </div>
        <div class="way-layer way-pocket" ref={pocketHost} style={layer(POCKET)} data-held={at() === POCKET ? undefined : ''} />
      </div>
      {/* The keyboard's way to the crystal. It lies over the picture and lets every press and drag through to it. */}
      <Show when={turnable()}>
        <div class="stage-canvas pocket-canvas way-turn" tabindex="0" role="group" aria-label="The molecule, to turn" aria-describedby="way-keys" />
      </Show>
      <Show when={there() === 'loading'}>
        <p class="stage-note" role="status">
          {strongest() === LIVER ? `Loading anatomy… ${Math.round(props.bodyLoaded * 100)}%` : 'Loading the molecule viewer…'}
        </p>
      </Show>
      <Show when={there() === 'unavailable'}>
        <p class="stage-note" role="status">
          The 3D picture could not be drawn in this browser. The words beside it still hold.
        </p>
      </Show>
      <Show when={there() === 'ready'}>
        <p class="way-bar" aria-hidden="true">
          <span class="way-bar-line" style={{ width: `${bar().pixels}px` }} />
          <span class="way-bar-length">{bar().label}</span>
        </p>
      </Show>
      <aside class="journey" ref={panel} tabindex="-1" aria-label={WAY_DOWN.title} data-open={opened() ? '' : undefined}>
        <ol class="journey-rail">
          <For each={STOPS}>
            {(stop, index) => (
              <li>
                <button
                  type="button"
                  data-stop={stop.id}
                  data-passed={index() < goal() ? '' : undefined}
                  aria-current={index() === goal() ? 'step' : undefined}
                  aria-label={`Stop ${index() + 1}: ${stop.title}`}
                  onClick={() => go(index())}
                />
              </li>
            )}
          </For>
        </ol>
        <div class="journey-body">
          <p class="journey-count">
            Stop {STOPS.indexOf(told()) + 1} of {STOPS.length}
            <span>{told().kind}</span>
          </p>
          <div class="journey-head">
            <h2>{told().title}</h2>
            <Show when={told().toScale}>
              <button type="button" class="journey-toggle" aria-expanded={opened()} aria-controls="way-extra" onClick={() => setOpened(!opened())}>
                {TOGGLE.notes[opened() ? 'open' : 'closed']}
              </button>
            </Show>
          </div>
          <Show when={told().label}>{(label) => <p class="pocket-label">{label()}</p>}</Show>
          <p class="journey-caption">{told().caption}</p>
          <div class="journey-extra" id="way-extra">
            <Show when={told().toScale}>{(line) => <p class="journey-note way-to-scale">{line()}</p>}</Show>
          </div>
          <p class="journey-sources">
            <For each={told().sources}>
              {(source) => (
                <a href={source.url} target="_blank" rel="noopener">
                  {source.title}
                </a>
              )}
            </For>
          </p>
        </div>
        <div class="journey-controls">
          <button type="button" onClick={() => go(goal() - 1)} disabled={goal() === 0}>
            Back
          </button>
          <div class="way-ways" role="group" aria-label="Between stops">
            <For each={WAYS}>
              {(option) => (
                <button type="button" aria-pressed={(reduced() ? 'cut' : way()) === option.way} disabled={reduced()} onClick={() => choose(option.way)}>
                  {option.name}
                </button>
              )}
            </For>
          </div>
          <button type="button" onClick={() => go(goal() + 1)} disabled={goal() === STOPS.length - 1}>
            Next
          </button>
        </div>
        {/* At rest on the crystal there is one more thing to say, and it takes the note's place: what the keyboard does there. */}
        <Show when={turnable()} fallback={<p class="journey-pace">{reduced() ? REDUCED_NOTE : WAYS_NOTE}</p>}>
          <p class="journey-pace" id="way-keys">
            {KEYS_NOTE}
          </p>
        </Show>
      </aside>
      <Show when={shot().shows[LIVER] > 0 && props.bodyState !== 'unavailable'}>
        <AnatomyCredit />
      </Show>
      <Show when={shot().shows[POCKET] > 0 && pocketState() === 'ready'}>
        <StructureCredit />
      </Show>
    </div>
  );
}
