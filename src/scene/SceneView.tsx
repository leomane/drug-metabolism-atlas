import { createSignal, onCleanup, onMount, Show } from 'solid-js';
import type { Backend, GlassScene } from './GlassScene';

type Status = 'loading' | Backend | 'unavailable';

const BACKEND_LABEL: Record<Backend, string> = { webgpu: 'WebGPU', webgl2: 'WebGL 2' };

/**
 * Solid wrapper for the three.js scene. three.js is loaded lazily, so the
 * title paints before the 3D bundle arrives. If a WebGPU device is lost, the
 * scene restarts on WebGL 2. Add ?renderer=webgl2 to the URL to force WebGL 2.
 */
export default function SceneView() {
  let host!: HTMLDivElement;
  let scene: GlassScene | undefined;
  let unmounted = false;
  const [status, setStatus] = createSignal<Status>('loading');

  async function start(forceWebGL: boolean): Promise<void> {
    try {
      const { GlassScene } = await import('./GlassScene');
      if (unmounted) return;
      const created = await GlassScene.create(host, {
        forceWebGL,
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
    <div class="stage" data-renderer={status()}>
      <div class="stage-canvas" ref={host} />
      <Show when={status() === 'unavailable'}>
        <p class="stage-note">The 3D view needs WebGPU or WebGL 2.</p>
      </Show>
      <Show when={status() === 'webgpu' || status() === 'webgl2'}>
        <span class="stage-tag">{BACKEND_LABEL[status() as Backend]}</span>
      </Show>
    </div>
  );
}
