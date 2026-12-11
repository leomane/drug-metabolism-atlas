import { createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import type { Backend, FrameStats, GlassScene, JourneyState, PartSummary } from './GlassScene';
import { AGENT_LABEL, PACE_NOTE, journeySteps } from '../journey/steps';
import ForkView from './ForkView';
import { forkCitations, sourceName } from '../journey/fork';
import { ACCENT_CSS } from './accents';

const STEPS = journeySteps();
/** The shares, the enzymes and the CYP2D6 aside all cite something; the fork step shows them too. */
const FORK_SOURCES = forkCitations();
/** Shown in place of the pace note when the browser asks for reduced motion. */
const REDUCED_NOTE = 'Your browser asks for reduced motion, so nothing moves on its own. Each step shows where the dose ends up.';
/** Which accent a step's own role wears, if any. */
const ROLE_ACCENT = { site_of_action: 'coral', site_of_clearance: 'teal' } as const;

type Status = 'loading' | Backend | 'unavailable';
/** The hero body: a download share from 0 to 1 while it loads, then ready or failed. */
type BodyState = number | 'ready' | 'failed';

const BACKEND_LABEL: Record<Backend, string> = { webgpu: 'WebGPU', webgl2: 'WebGL 2' };
const LIST_GROUPS = [
  { kind: 'organ', title: 'Organs' },
  { kind: 'vessel', title: 'Vessels' },
] as const;
/** Where the on-screen anatomy credit links (CC BY 4.0 asks for the source, the licence and a note of changes). */
const CREDIT_LINKS = {
  source: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html',
  licence: 'https://creativecommons.org/licenses/by/4.0/',
  changes: '/anatomy/LICENSE',
} as const;

/** The hover label sits this far right of and below the pointer, in CSS pixels. */
const TIP_OFFSET = 14;

/** The stats overlay's lines: frame rate and times, render counts, and when the body first drew. */
function statsLines(stats: FrameStats): string[] {
  const first = stats.firstBodyFrameMs === null ? 'waiting' : `${(stats.firstBodyFrameMs / 1000).toFixed(2)} s`;
  return [
    `${Math.round(stats.fps)} fps  ${stats.frameMs.toFixed(1)} ms (worst ${stats.worstMs.toFixed(1)})`,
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
 * nothing moves on its own and each step shows where it ends.
 *
 * While the journey plays by itself the live region stays quiet, as it does
 * for a carousel: a caption read aloud every few seconds would talk over
 * whatever a screen-reader user was doing. It speaks when the journey stops
 * (a pause, the fork, the end) and when a step is chosen by hand.
 *
 * Add ?stats to the URL for an overlay with frame rate, draw calls and
 * triangles (in any build, so it works on a deployed preview too).
 */
export default function SceneView() {
  let stage!: HTMLDivElement;
  let host!: HTMLDivElement;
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
  const params = new URLSearchParams(window.location.search);

  const labelOf = (id: string | null) => parts().find((part) => part.id === id)?.label;
  const step = createMemo(() => STEPS.find((candidate) => candidate.step === journey()?.step));
  /** The step's sources, plus any the fork adds, each link once. */
  const sources = createMemo(() => {
    const current = step();
    if (!current) return [];
    const shown = current.sources.map((source) => ({ title: sourceName(source), url: source.url }));
    if (current.fork) {
      for (const cited of FORK_SOURCES) {
        if (!shown.some((seen) => seen.url === cited.url)) shown.push({ title: cited.title, url: cited.url });
      }
    }
    return shown;
  });
  const accent = createMemo(() => {
    const role = step()?.role;
    return role ? ACCENT_CSS[ROLE_ACCENT[role]] : undefined;
  });

  async function start(forceWebGL: boolean): Promise<void> {
    try {
      const { GlassScene } = await import('./GlassScene');
      if (unmounted) return;
      const created = await GlassScene.create(host, {
        forceWebGL,
        onBodyProgress: (share) => setBody((state) => (typeof state === 'number' ? share : state)),
        onHover: setHovered,
        onStats: params.has('stats') ? setStats : undefined,
        onJourney: (state) => {
          const wasPlaying = journey()?.playing ?? false;
          setJourney(state);
          if (state.playing) {
            if (!wasPlaying) setAnnouncement('The journey is playing.');
            return;
          }
          const current = STEPS.find((candidate) => candidate.step === state.step);
          if (!current) return;
          const end = state.ended ? ' End of the journey.' : '';
          setAnnouncement(`Step ${state.step} of ${STEPS.length}. ${current.title}. ${current.caption}${end}`);
        },
        onSelect: (id) => {
          setSelected(id);
          const label = labelOf(id);
          setAnnouncement(label ? `${label} selected. Press Escape to reset the view.` : 'View reset.');
        },
        onLost: (backend) => {
          scene?.dispose();
          scene = undefined;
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
    const index = STEPS.findIndex((candidate) => candidate.step === current);
    const next = STEPS[Math.min(STEPS.length - 1, Math.max(0, index + by))];
    if (next) scene?.goToStep(next.step);
  }

  function togglePlay(): void {
    const state = journey();
    if (!state) return;
    if (state.playing) scene?.pauseJourney();
    else if (state.ended) scene?.restartJourney();
    else scene?.playJourney();
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') scene?.select(null);
    // Let a focused button have the space bar and the arrows to itself.
    if (event.target instanceof HTMLElement && event.target.closest('button, a, input')) return;
    if (event.key === ' ') {
      event.preventDefault();
      togglePlay();
    }
    if (event.key === 'ArrowRight') moveStep(1);
    if (event.key === 'ArrowLeft') moveStep(-1);
  }

  function followPointer(event: PointerEvent): void {
    const rect = stage.getBoundingClientRect();
    setTip({ x: event.clientX - rect.left + TIP_OFFSET, y: event.clientY - rect.top + TIP_OFFSET });
  }

  onMount(() => {
    window.addEventListener('keydown', onKeyDown);
    void start(params.get('renderer') === 'webgl2');
  });

  onCleanup(() => {
    unmounted = true;
    window.removeEventListener('keydown', onKeyDown);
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
    >
      <div
        class="stage-canvas"
        ref={host}
        role="img"
        aria-label="A glass model of the human body, turning slowly. Use the list of organs and vessels to explore it."
        onPointerMove={followPointer}
      />
      <Show when={status() === 'unavailable'}>
        <p class="stage-note">The 3D view needs WebGPU or WebGL 2.</p>
      </Show>
      <Show when={status() !== 'unavailable' && typeof body() === 'number'}>
        <p class="stage-note" role="status">Loading anatomy… {Math.round((body() as number) * 100)}%</p>
      </Show>
      <Show when={status() !== 'unavailable' && body() === 'failed'}>
        <p class="stage-note" role="alert">The anatomy model didn't load. Reload the page to try again.</p>
      </Show>
      <Show when={parts().length > 0}>
        <nav class="parts" aria-label="Organs and vessels">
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
          <button type="button" class="parts-reset" onClick={() => scene?.select(null)}>
            Reset view
          </button>
        </nav>
        <p class="stage-hint" aria-hidden="true">
          Drag to turn · Scroll to zoom · Click an organ
        </p>
      </Show>
      <Show when={step()}>
        {(current) => (
          <aside class="journey" aria-label="The journey, step by step">
            <ol class="journey-rail">
              <For each={STEPS}>
                {(entry) => (
                  <li>
                    <button
                      type="button"
                      data-step={entry.step}
                      aria-current={entry.step === current().step ? 'step' : undefined}
                      aria-label={`Step ${entry.step}: ${entry.title}`}
                      onClick={() => scene?.goToStep(entry.step)}
                    />
                  </li>
                )}
              </For>
            </ol>
            <div class="journey-body">
              <p class="journey-count">
                Step {current().step} of {STEPS.length}
                <span class="journey-agent" style={{ color: accent() }}>
                  {AGENT_LABEL[current().agent]}
                </span>
              </p>
              <h2 style={{ color: accent() }}>{current().title}</h2>
              <p class="journey-caption">{current().caption}</p>
              <Show when={current().partNote}>{(note) => <p class="journey-note">{note()}</p>}</Show>
              <Show when={current().agentNote}>{(note) => <p class="journey-note">{note()}</p>}</Show>
              <Show when={current().fork}>
                <ForkView />
              </Show>
              <p class="journey-sources">
                <For each={sources()}>
                  {(source) => (
                    <a href={source.url} target="_blank" rel="noopener">
                      {source.title}
                    </a>
                  )}
                </For>
              </p>
            </div>
            <div class="journey-controls">
              <button type="button" onClick={() => moveStep(-1)} disabled={current().step === STEPS[0].step}>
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
                disabled={current().step === STEPS[STEPS.length - 1].step}
              >
                Next
              </button>
            </div>
            <p class="journey-pace">{journey()?.reducedMotion ? REDUCED_NOTE : PACE_NOTE}</p>
          </aside>
        )}
      </Show>
      <Show when={labelOf(hovered())}>
        {(label) => (
          <div class="stage-tip" style={{ transform: `translate(${tip().x}px, ${tip().y}px)` }} aria-hidden="true">
            {label()}
          </div>
        )}
      </Show>
      <Show when={status() !== 'unavailable'}>
        <p class="stage-credit">
          Anatomy:{' '}
          <a href={CREDIT_LINKS.source} target="_blank" rel="noopener">
            BodyParts3D
          </a>
          , © <abbr title="The Database Center for Life Science">DBCLS</abbr>,{' '}
          <a href={CREDIT_LINKS.licence} target="_blank" rel="noopener">
            CC BY 4.0
          </a>{' '}
          ·{' '}
          <a href={CREDIT_LINKS.changes} target="_blank" rel="noopener">
            adapted
          </a>
        </p>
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
