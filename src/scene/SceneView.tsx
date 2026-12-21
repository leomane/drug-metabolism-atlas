import { type Component, createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import type { Backend, FrameStats, GlassScene, JourneyState, PartSummary } from './GlassScene';
import { type Journey, thesisOf } from '../journey/journey';
import type { JourneyPath } from '../journey/path';
import { PACE_NOTE, journeySteps } from '../journey/steps';
import type { WayDownProps } from '../waydown/WayDownView';
import { wayDownOf, wayLeads } from '../waydown/waydown';
import AnatomyCredit from './AnatomyCredit';
import ForkView from './ForkView';
import Sources from './Sources';
import { TOGGLE } from './sheetToggle';

/** What the way down reads in the address, and what is taken out of it when the reader goes back to the journey. */
const WAY_DOWN_WORDS = ['descent', 'at'];
/**
 * The two buttons that lead down from the fork: the one in the figure, on the
 * branch that makes morphine, and the one that stands over the journey's
 * controls, where no scrolling can put it out of reach. The first of each
 * list that can take the focus gets it when the reader comes back: the
 * button they went down by, or failing that the other, or the button that
 * opens the figure.
 */
const WAYS_IN = {
  figure: ['.fork-way', '.journey-toggle', '.journey-way'],
  beside: ['.journey-way', '.fork-way', '.journey-toggle'],
} as const;
/** Shown in place of the pace note when the browser asks for reduced motion. */
const REDUCED_NOTE = 'Your browser asks for reduced motion, so nothing moves on its own. Each step shows where the dose ends up.';

type Status = 'loading' | Backend | 'unavailable';
/** The hero body: a download share from 0 to 1 while it loads, then ready or failed. */
type BodyState = number | 'ready' | 'failed';

const BACKEND_LABEL: Record<Backend, string> = { webgpu: 'WebGPU', webgl2: 'WebGL 2' };
const LIST_GROUPS = [
  { kind: 'organ', title: 'Organs' },
  { kind: 'vessel', title: 'Vessels' },
] as const;

/** The hover label sits this far right of and below the pointer, in CSS pixels. */
const TIP_OFFSET = 14;

/**
 * The stats overlay's lines: frame rate and times, how many of the last half
 * second's frames the body was drawn in (none while nothing in the picture
 * changes), render counts, and when the body first drew.
 */
function statsLines(stats: FrameStats): string[] {
  const first = stats.firstBodyFrameMs === null ? 'waiting' : `${(stats.firstBodyFrameMs / 1000).toFixed(2)} s`;
  return [
    `${Math.round(stats.fps)} fps  ${stats.frameMs.toFixed(1)} ms (worst ${stats.worstMs.toFixed(1)})  ${stats.drawn} drawn`,
    `${stats.drawCalls} draw calls  ${Math.round(stats.triangles / 1000)}k triangles`,
    `first body frame ${first}`,
  ];
}

/**
 * Solid wrapper for the three.js scene. three.js is loaded lazily, so the
 * title paints before the 3D bundle arrives; the hero body then downloads
 * with a progress note. If a WebGPU device is lost, the scene restarts on
 * WebGL 2. Add ?renderer=webgl2 to the URL to force WebGL 2.
 *
 * Once the body is in, a list of its organs and vessels sits beside the
 * canvas and mirrors the selection, so keyboard and screen-reader users can
 * do everything the pointer can. Escape returns to the home view.
 *
 * The journey plays beside it: the dose travels the route, the line lights
 * up behind it, and a panel carries each step's caption and its sources.
 * Space plays and pauses, the arrow keys step, and under reduced motion
 * nothing moves on its own and each step shows where it ends. While the
 * journey plays, the step's bar on the rail fills as its time runs, so a
 * step at rest reads as counting rather than stuck.
 *
 * While the journey plays by itself the live region stays quiet, as it does
 * for a carousel: a caption read aloud every few seconds would talk over
 * whatever a screen-reader user was doing. It speaks when the journey stops
 * (a pause, the fork, the end) and when a step is chosen by hand.
 *
 * Over the step's words stands the journey's point, in the one sentence
 * its file gives it, with what that sentence leans on: a reader has it
 * before pressing Play. Where the panel has the height, it stays there at
 * every step. In a short window and on a phone, where its lines would be
 * taken from a step's own words or from the model, it is there on the first
 * screen and, on a phone, whenever the sheet is opened. That too is the
 * stylesheet's doing: it reads data-start and data-open.
 *
 * On a phone the panel is a sheet of fixed height under the model, so the
 * organ a step lights is never behind its own caption. A step's notes, and
 * the fork's figure, are its extra matter: the sheet opens over the model
 * to show them and closes again. Every step starts closed. The fork, whose
 * figure is the step, opens by itself once the dose has reached the liver,
 * so the arrival is seen first. In a wide window the extra matter is always
 * shown and the button that opens it is not.
 *
 * The organ list is likewise put away on a phone, behind a button in the
 * title's row that also names the part selected. Picking a part closes the
 * list and the sheet, since the model is then the thing to look at. Escape
 * or a press anywhere else puts the list away too.
 *
 * A phone on its side has no height to stack the two, so the sheet stands
 * beside the model at full height, with its notes and the fork's figure
 * always shown as in a wide window. All of this is the stylesheet's doing:
 * this component keeps one state for the sheet and one for the list, and
 * the arrangement that needs neither ignores it.
 *
 * At the fork, the branch that matters (for codeine, the one that makes
 * morphine) has a way down to the enzyme that makes it (src/waydown). It
 * takes the journey's place on this stage:
 * the organ list and the step's panel leave, the body model stays and moves
 * in on its liver, and the way down's own words and pictures stand where the
 * journey's were. Leaving it puts everything back as it was at the fork. The
 * way down is fetched when the journey reaches the fork, not before, and
 * adding ?descent to the address opens the atlas inside it.
 *
 * The stage says what state the scene is in, for a stylesheet or a check to
 * read: which renderer drew it, whether the body is in, which part is
 * selected, whether the dose is still travelling the step's stretch or has
 * arrived (data-dose), and whether the reader is on the way down
 * (data-inside).
 *
 * Add ?stats to the URL for an overlay with frame rate, draw calls and
 * triangles (in any build, so it works on a deployed preview too).
 *
 * The view is handed the journey it shows and the path drawn for it through
 * the body, and passes them on to the scene, the fork and the way down. No
 * word about a drug is this file's own. Both are read once, when the view
 * is made: another journey is another view.
 */
export default function SceneView(props: { journey: Journey; path: JourneyPath }) {
  const journeyShown = untrack(() => props.journey);
  const path = untrack(() => props.path);
  const steps = journeySteps(journeyShown, path);
  /** The step where the dose splits. The way down to the enzyme leaves from it, and comes back to it. */
  const forkStep = steps.find((candidate) => candidate.fork)!;
  const way = wayDownOf(journeyShown);
  /** The journey's point, in its one sentence: it heads the panel from the first screen. */
  const thesis = thesisOf(journeyShown);
  let stage!: HTMLDivElement;
  let host!: HTMLDivElement;
  let listToggle!: HTMLButtonElement;
  let scene: GlassScene | undefined;
  let unmounted = false;
  const [status, setStatus] = createSignal<Status>('loading');
  const [body, setBody] = createSignal<BodyState>(0);
  const [parts, setParts] = createSignal<PartSummary[]>([]);
  const [selected, setSelected] = createSignal<string | null>(null);
  const [hovered, setHovered] = createSignal<string | null>(null);
  const [tip, setTip] = createSignal({ x: 0, y: 0 });
  const [announcement, setAnnouncement] = createSignal('');
  const [stats, setStats] = createSignal<FrameStats | null>(null);
  const [journey, setJourney] = createSignal<JourneyState | null>(null);
  /** How much of its time the step on show has had (0 to 1): the fill of its bar on the rail. */
  const [spent, setSpent] = createSignal(1);
  const params = new URLSearchParams(window.location.search);

  /** Whether the reader has opened or closed the step's extra matter; null until they do. */
  const [opened, setOpened] = createSignal<boolean | null>(null);
  /** Whether the organ list is out, where it is put away behind a button (a phone). */
  const [listOpen, setListOpen] = createSignal(false);

  /** Whether the reader is on the way down, or has asked for it: the journey's own panel and list are then off the stage. */
  const [inside, setInside] = createSignal(params.has('descent'));
  /** Whether they got there from the fork, with the body on screen, and not by the address. */
  const [arriving, setArriving] = createSignal(false);
  /** Which of the fork's two buttons led down. By the address it was neither, and the figure's stands for both. */
  let cameBy: keyof typeof WAYS_IN = 'figure';
  /** The way down's view, once it has been fetched. */
  const [wayDown, setWayDown] = createSignal<Component<WayDownProps>>();
  /** The scene whose body is in: what the way down borrows. */
  const [live, setLive] = createSignal<GlassScene>();
  /** How strongly the body's picture shows. The way down fades it out as its own pictures come in. */
  const [bodyShows, setBodyShows] = createSignal(1);

  /** Whether the way down has the stage. Until it has been fetched, the notes about the body loading are still the journey's to show. */
  const down = () => inside() && wayDown() !== undefined;

  const labelOf = (id: string | null) => parts().find((part) => part.id === id)?.label;
  const selectedLabel = createMemo(() => labelOf(selected()));
  const step = createMemo(() => steps.find((candidate) => candidate.step === journey()?.step));
  /** Which kind of extra matter the step on show has, if any. */
  const extra = (): keyof typeof TOGGLE | null => (step()?.fork ? 'fork' : step()?.partNote || step()?.agentNote ? 'notes' : null);
  const open = () => opened() ?? (extra() === 'fork' && journey()?.arrived === true);
  // A new step starts as it means to be seen, whatever the reader did on the last one.
  createEffect(on(() => step()?.step, () => setOpened(null), { defer: true }));

  async function start(forceWebGL: boolean): Promise<void> {
    try {
      const { GlassScene } = await import('./GlassScene');
      if (unmounted) return;
      const created = await GlassScene.create(host, {
        journey: journeyShown,
        path,
        forceWebGL,
        onBodyProgress: (share) => setBody((state) => (typeof state === 'number' ? share : state)),
        onHover: setHovered,
        onStats: params.has('stats') ? setStats : undefined,
        onStepTime: setSpent,
        onJourney: (state) => {
          const wasPlaying = journey()?.playing ?? false;
          setJourney(state);
          if (state.playing) {
            if (!wasPlaying) setAnnouncement('The journey is playing.');
            return;
          }
          const current = steps.find((candidate) => candidate.step === state.step);
          if (!current) return;
          const end = state.ended ? ' End of the journey.' : '';
          setAnnouncement(`Step ${state.step} of ${steps.length}. ${current.title}. ${current.caption}${end}`);
        },
        onSelect: (id) => {
          setSelected(id);
          closeList();
          if (id !== null) setOpened(false); // the model is the thing to look at now
          const label = labelOf(id);
          setAnnouncement(label ? `${label} selected. Press Escape to reset the view.` : 'View reset.');
        },
        onLost: (backend) => {
          scene?.dispose();
          scene = undefined;
          setLive(undefined);
          setSelected(null);
          setHovered(null);
          if (backend === 'webgpu' && !unmounted) void start(true);
          else setStatus('unavailable');
        },
      });
      if (unmounted) {
        created.dispose();
        return;
      }
      scene = created;
      setStatus(created.backend);
      if (import.meta.env.DEV) Object.assign(window, { __atlasScene: created });
      created.bodyLoaded.then(
        (list) => {
          if (scene !== created) return;
          setParts(list);
          setBody('ready');
          // A reader who is on the way down already, by the address, starts from the fork as one who pressed its button does.
          if (inside()) created.goToStep(forkStep.step);
          setLive(created);
        },
        (error: unknown) => {
          if (scene !== created) return; // disposed or replaced while loading
          console.error('Hero body failed to load:', error);
          setBody('failed');
        },
      );
    } catch (error) {
      console.error('3D view unavailable:', error);
      if (!unmounted) setStatus('unavailable');
    }
  }

  function moveStep(by: number): void {
    const current = journey()?.step;
    const index = steps.findIndex((candidate) => candidate.step === current);
    const next = steps[Math.min(steps.length - 1, Math.max(0, index + by))];
    if (next) scene?.goToStep(next.step);
  }

  function togglePlay(): void {
    const state = journey();
    if (!state) return;
    if (state.playing) scene?.pauseJourney();
    else if (state.ended) scene?.restartJourney();
    else scene?.playJourney();
  }

  function fetchWayDown(): Promise<void> {
    return import('../waydown/WayDownView').then((module) => void setWayDown(() => module.default));
  }

  /** Leave the journey at the fork for the way down to the enzyme, by one of its two buttons. Nothing leaves the stage until the way down is there to take its place. */
  function enter(by: keyof typeof WAYS_IN): void {
    fetchWayDown().then(
      () => {
        if (inside()) return;
        cameBy = by;
        closeList();
        // Nothing is selected on the way down, and nothing plays behind it.
        if (selected() !== null) scene?.select(null);
        scene?.pauseJourney();
        setArriving(true);
        setInside(true);
      },
      (error: unknown) => {
        console.error('The way down could not be fetched:', error);
        setAnnouncement('The way down could not be loaded. The journey is as it was.');
      },
    );
  }

  /** Come back to the journey, where the reader left it. */
  function leave(): void {
    setInside(false);
    // A reload should open what is on screen, so the address stops asking for the way down.
    const address = new URL(window.location.href);
    if (WAY_DOWN_WORDS.some((word) => address.searchParams.has(word))) {
      for (const word of WAY_DOWN_WORDS) address.searchParams.delete(word);
      window.history.replaceState(window.history.state, '', address);
    }
    setAnnouncement(`Back on the journey. Step ${forkStep.step} of ${steps.length}. ${forkStep.title}. ${forkStep.caption}`);
    // The focus goes back to the button that led down, or, where the figure it is in has been put away, to the button that opens the figure.
    for (const back of WAYS_IN[cameBy]) {
      const button = stage.querySelector<HTMLElement>(back);
      button?.focus();
      if (button && document.activeElement === button) break;
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (inside()) return; // the keys are the way down's
    if (event.key === 'Escape') {
      if (listOpen()) closeList();
      else scene?.select(null);
    }
    // Let a focused button have the space bar and the arrows to itself.
    if (event.target instanceof HTMLElement && event.target.closest('button, a, input')) return;
    if (event.key === ' ') {
      event.preventDefault();
      togglePlay();
    }
    if (event.key === 'ArrowRight') moveStep(1);
    if (event.key === 'ArrowLeft') moveStep(-1);
  }

  /** Put the organ list away, if it is out. Focus goes to its button, since the entry that had it is leaving the screen. */
  function closeList(): void {
    if (!listOpen()) return;
    setListOpen(false);
    listToggle.focus();
  }

  /** A press anywhere else puts the list away, as it would a menu. */
  function onPress(event: PointerEvent): void {
    if (listOpen() && !(event.target instanceof Element && event.target.closest('.parts, .parts-toggle'))) setListOpen(false);
  }

  function followPointer(event: PointerEvent): void {
    const rect = stage.getBoundingClientRect();
    setTip({ x: event.clientX - rect.left + TIP_OFFSET, y: event.clientY - rect.top + TIP_OFFSET });
  }

  // The way down is a small file, fetched once the reader is where it can be asked for. What it shows at its last stop is the large one, and that waits to be asked for.
  createEffect(() => {
    if (!step()?.fork && !inside()) return;
    fetchWayDown().catch((error: unknown) => {
      // Asked for by the address and not to be had: the journey is shown instead. From the fork, the button says so when it is pressed.
      if (!inside()) return;
      console.error('The way down could not be fetched:', error);
      setInside(false);
    });
  });

  onMount(() => {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPress);
    void start(params.get('renderer') === 'webgl2');
  });

  onCleanup(() => {
    unmounted = true;
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('pointerdown', onPress);
    scene?.dispose();
    scene = undefined;
  });

  return (
    <div
      class="stage"
      ref={stage}
      data-renderer={status()}
      data-body={typeof body() === 'number' ? 'loading' : body()}
      data-selected={selected() ?? undefined}
      data-dose={journey() ? (journey()?.arrived ? 'arrived' : 'travelling') : undefined}
      data-inside={inside() ? '' : undefined}
    >
      {/* On the way down the picture is described by the way down, stop by stop. */}
      <div
        class="stage-canvas"
        ref={host}
        role="img"
        aria-label="A glass model of the human body, with the path of the dose drawn through it. Use the list of organs and vessels to explore it."
        aria-hidden={inside() ? 'true' : undefined}
        style={{ opacity: bodyShows(), visibility: bodyShows() > 0 ? 'visible' : 'hidden' }}
        onPointerMove={followPointer}
      />
      <Show when={!down() && status() === 'unavailable'}>
        <p class="stage-note">The 3D view needs WebGPU or WebGL 2.</p>
      </Show>
      <Show when={!down() && status() !== 'unavailable' && typeof body() === 'number'}>
        <p class="stage-note" role="status">Loading anatomy… {Math.round((body() as number) * 100)}%</p>
      </Show>
      <Show when={!down() && status() !== 'unavailable' && body() === 'failed'}>
        <p class="stage-note" role="alert">The anatomy model didn't load. Reload the page to try again.</p>
      </Show>
      <Show when={inside() && wayDown()}>
        {(view) => (
          <Dynamic
            component={view()}
            journey={journeyShown}
            body={live()}
            bodyState={status() === 'unavailable' || body() === 'failed' ? 'unavailable' : live() ? 'ready' : 'loading'}
            bodyLoaded={typeof body() === 'number' ? (body() as number) : 1}
            arriving={arriving()}
            onBody={setBodyShows}
            announce={setAnnouncement}
            onLeave={leave}
          />
        )}
      </Show>
      <Show when={!inside() && parts().length > 0}>
        <button
          type="button"
          class="parts-toggle"
          ref={listToggle}
          aria-expanded={listOpen()}
          aria-controls="parts"
          aria-label={selectedLabel() ? `Organs and vessels. ${selectedLabel()} selected.` : 'Organs and vessels'}
          onClick={() => setListOpen(!listOpen())}
        >
          <span>{selectedLabel() ?? 'Organs'}</span>
        </button>
        <nav class="parts" id="parts" aria-label="Organs and vessels" data-open={listOpen() ? '' : undefined}>
          <For each={LIST_GROUPS}>
            {(group) => (
              <section>
                <h2>{group.title}</h2>
                <ul>
                  <For each={parts().filter((part) => part.kind === group.kind)}>
                    {(part) => (
                      <li>
                        <button
                          type="button"
                          data-part={part.id}
                          aria-pressed={selected() === part.id}
                          classList={{ 'is-hovered': hovered() === part.id }}
                          onClick={() => scene?.select(selected() === part.id ? null : part.id)}
                          onPointerEnter={() => scene?.highlight(part.id)}
                          onPointerLeave={() => scene?.highlight(null)}
                          onFocus={() => scene?.highlight(part.id)}
                          onBlur={() => scene?.highlight(null)}
                        >
                          <span class="swatch" style={{ background: part.hue }} aria-hidden="true" />
                          {part.label}
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </section>
            )}
          </For>
          <button
            type="button"
            class="parts-reset"
            onClick={() => {
              scene?.select(null);
              closeList(); // the scene says nothing when the view is already home
            }}
          >
            Reset view
          </button>
        </nav>
        <p class="stage-hint" aria-hidden="true">
          Drag to turn · Scroll to zoom · Click an organ
        </p>
      </Show>
      <Show when={inside() ? undefined : step()}>
        {(current) => (
          <aside
            class="journey"
            aria-label="The journey, step by step"
            data-open={open() ? '' : undefined}
            data-start={current().step === steps[0].step ? '' : undefined}
          >
            <ol class="journey-rail" style={{ '--spent': spent() }}>
              <For each={steps}>
                {(entry, index) => (
                  <li>
                    <button
                      type="button"
                      data-step={entry.step}
                      data-passed={index() < steps.indexOf(current()) ? '' : undefined}
                      aria-current={entry.step === current().step ? 'step' : undefined}
                      aria-label={`Step ${entry.step}: ${entry.title}`}
                      onClick={() => scene?.goToStep(entry.step)}
                    />
                  </li>
                )}
              </For>
            </ol>
            <div class="journey-thesis">
              <p>{thesis.headline}</p>
              <Sources of={thesis.sources} />
            </div>
            <div class="journey-body">
              <p class="journey-count">
                Step {current().step} of {steps.length}
                <span data-accent={current().accent}>{current().agent}</span>
              </p>
              <div class="journey-head">
                <h2 data-accent={current().accent}>{current().title}</h2>
                <Show when={extra()}>
                  {(kind) => (
                    <button
                      type="button"
                      class="journey-toggle"
                      aria-expanded={open()}
                      aria-controls="journey-extra"
                      onClick={() => setOpened(!open())}
                    >
                      {TOGGLE[kind()][open() ? 'open' : 'closed']}
                    </button>
                  )}
                </Show>
              </div>
              <p class="journey-caption">{current().caption}</p>
              <div class="journey-extra" id="journey-extra">
                <Show when={current().partNote}>{(note) => <p class="journey-note">{note()}</p>}</Show>
                <Show when={current().agentNote}>{(note) => <p class="journey-note">{note()}</p>}</Show>
                <Show when={current().fork}>
                  <ForkView journey={journeyShown} onWayDown={() => enter('figure')} />
                </Show>
              </div>
              <Sources of={current().sources} />
            </div>
            <Show when={current().fork}>
              {/* The way down again, where it cannot scroll out of reach: the figure's own button is far down a long figure. The stops the figure's button spells out are this one's description. */}
              <button type="button" class="journey-way" title={wayLeads(way)} onClick={() => enter('beside')}>
                {way.title}
              </button>
            </Show>
            <div class="journey-controls">
              <button type="button" onClick={() => moveStep(-1)} disabled={current().step === steps[0].step}>
                Back
              </button>
              <Show when={!journey()?.reducedMotion}>
                <button type="button" class="journey-play" onClick={togglePlay}>
                  {journey()?.playing ? 'Pause' : journey()?.ended ? 'Play again' : 'Play'}
                </button>
              </Show>
              <button
                type="button"
                onClick={() => moveStep(1)}
                disabled={current().step === steps[steps.length - 1].step}
              >
                Next
              </button>
            </div>
            <p class="journey-pace">{journey()?.reducedMotion ? REDUCED_NOTE : PACE_NOTE}</p>
          </aside>
        )}
      </Show>
      <Show when={inside() ? undefined : labelOf(hovered())}>
        {(label) => (
          <div class="stage-tip" style={{ transform: `translate(${tip().x}px, ${tip().y}px)` }} aria-hidden="true">
            {label()}
          </div>
        )}
      </Show>
      <Show when={!inside() && status() !== 'unavailable'}>
        <AnatomyCredit />
      </Show>
      <p class="sr-only" aria-live="polite">
        {announcement()}
      </p>
      <Show when={status() === 'webgpu' || status() === 'webgl2'}>
        <span class="stage-tag">{BACKEND_LABEL[status() as Backend]}</span>
      </Show>
      <Show when={stats()}>
        {(current) => (
          <pre class="stage-stats" aria-hidden="true">
            {statsLines(current()).join('\n')}
          </pre>
        )}
      </Show>
    </div>
  );
}
