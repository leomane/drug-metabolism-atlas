import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import type { Backend, GlassScene } from './GlassScene';

type Status = 'loading' | Backend | 'unavailable';
/** The hero body: a download share from 0 to 1 while it loads, then ready or failed. */
type BodyState = number | 'ready' | 'failed';

const BACKEND_LABEL: Record<Backend, string> = { webgpu: 'WebGPU', webgl2: 'WebGL 2' };

/**
 * Solid wrapper for the three.js scene. three.js is loaded lazily, so the
 * title paints before the 3D bundle arrives; the hero body then downloads
 * with a progress note. If a WebGPU device is lost, the scene restarts on
 * WebGL 2. Add ?renderer=webgl2 to the URL to force WebGL 2.
 */
export default function SceneView() {
  let host!: HTMLDivElement;
  let scene: GlassScene | undefined;
  let unmounted = false;
  const [status, setStatus] = createSignal<Status>('loading');
  const [body, setBody] = createSignal<BodyState>(0);

  async function start(forceWebGL: boolean): Promise<void> {
    try {
      const { GlassScene } = await import('./GlassScene');
      if (unmounted) return;
      const created = await GlassScene.create(host, {
        forceWebGL,
        onBodyProgress: (share) => setBody((state) => (typeof state === 'number' ? share : state)),
        onLost: (backend) => {
          scene?.dispose();
          scene = undefined;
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
        () => {
          if (scene === created) setBody('ready');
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

  onMount(() => {
    void start(new URLSearchParams(window.location.search).get('renderer') === 'webgl2');
  });

  onCleanup(() => {
    unmounted = true;
    scene?.dispose();
    scene = undefined;
  });

  return (
    <div class="stage" data-renderer={status()} data-body={typeof body() === 'number' ? 'loading' : body()}>
      <div class="stage-canvas" ref={host} />
      <Show when={status() === 'unavailable'}>
        <p class="stage-note">The 3D view needs WebGPU or WebGL 2.</p>
      </Show>
      <Show when={status() !== 'unavailable' && typeof body() === 'number'}>
        <p class="stage-note" role="status">Loading anatomy… {Math.round((body() as number) * 100)}%</p>
      </Show>
      <Show when={status() !== 'unavailable' && body() === 'failed'}>
        <p class="stage-note" role="alert">The anatomy model didn't load. Reload the page to try again.</p>
      </Show>
      <Show when={status() === 'webgpu' || status() === 'webgl2'}>
        <span class="stage-tag">{BACKEND_LABEL[status() as Backend]}</span>
      </Show>
    </div>
  );
}
