/**
 * The enzyme close-up's picture: Mol* drawing a MolViewSpec scene.
 *
 * The scene is a file the pipeline writes (pipeline/enzyme_closeup.py): which
 * atoms are drawn, in which colour, the dashed line and its label, and where
 * the camera stands. Nothing about the enzyme is decided here. This module
 * only gives Mol* a canvas and the scene's address.
 *
 * The way down (src/waydown) arrives at the scene's view from further out:
 * lookAt() puts the camera where a view of a given width needs it, and
 * span() says how wide the view is now, however the reader has zoomed.
 *
 * It is the one module that imports Mol*, which is about three times the
 * size of the rest of the app, so nothing may import it except through
 * import(): the close-up asks for it when it is opened, and a first visit
 * never downloads it. e2e/budget.spec.ts holds that.
 */

import { MolViewSpec } from 'molstar/lib/extensions/mvs/behavior.js';
import { loadMVS } from 'molstar/lib/extensions/mvs/load.js';
import { MVSData } from 'molstar/lib/extensions/mvs/mvs-data.js';
import { Vec3 } from 'molstar/lib/mol-math/linear-algebra/3d/vec3.js';
import { PluginConfig } from 'molstar/lib/mol-plugin/config.js';
import { PluginContext } from 'molstar/lib/mol-plugin/context.js';
import { MARKS } from '../scene/timing';
import { type Triple, distanceForSpan, furtherBack, spanAtDistance, turned } from './pocketCamera';

/**
 * How near and how far the keyboard may take the view: the fewest ångströms
 * across the picture, and the most, as a multiple of the chain's own width.
 * A wheel or a pinch is Mol*'s own and has Mol*'s limits.
 */
const NEAREST = 6;
const FURTHEST = 2;

export interface PocketScene {
  /**
   * Look at the enzyme from the scene's own side, with `span` ångströms
   * across the shorter side of the picture at the depth of its middle.
   * `closed` says what the middle is: at 0 the middle of the whole chain,
   * with all of it drawn, and at 1 the scene's own, the pocket, with the
   * protein in front of it cut away as the scene has it. With the scene's
   * own span and `closed` at 1 this is the view the scene opens on.
   */
  lookAt(span: number, closed: number): void;
  /** How many ångströms lie across the shorter side of the picture now, wherever the reader has taken the view. */
  span(): number;
  /** Turn the view about the point it looks at, as a drag across the picture does: see turned() in pocketCamera.ts. */
  turn(right: number, up: number): void;
  /** Stand `times` as far from the point the view looks at: nearer below 1, further above it. Stops at the limits of NEAREST and FURTHEST. */
  stand(times: number): void;
  /** Call `listener` after every frame drawn, which is whenever the view has changed. Returns how to stop. */
  onDraw(listener: () => void): () => void;
  /** Stop drawing and give the canvas and its graphics context back. */
  dispose(): void;
}

/**
 * Draw the scene at `sceneUrl` into `host`. Resolves once it has been drawn,
 * and rejects if the browser has no WebGL or the scene or its atoms do not
 * load.
 *
 * Nothing of Mol* is shown until then. Its canvas is white until the scene
 * gives it the page's colour, and the scene arrives a part at a time. A
 * caller that wants another view than the scene's own (the way down, when
 * the crystal arrives part-way) asks for it in `first`, which is given the
 * scene before any picture of it is shown: the first one shown is then the
 * one asked for.
 */
export async function mountPocket(host: HTMLElement, sceneUrl: string, first?: (scene: PocketScene) => void): Promise<PocketScene> {
  const canvas = document.createElement('canvas');
  canvas.style.visibility = 'hidden';
  host.append(canvas);
  const plugin = new PluginContext({
    // Only what reads a MolViewSpec scene. Mol*'s default behaviours (hover
    // labels, selection, click to focus) are left out: the page's own words
    // say what is in the picture.
    behaviors: [{ transformer: MolViewSpec, defaultParams: {} }],
    config: [
      // A slow picture is better than none: the body is drawn in software where it must be, and so is this.
      [PluginConfig.General.AllowMajorPerformanceCaveat, true],
      // Nothing reads the canvas back, so it need not be kept after each frame.
      [PluginConfig.General.DisablePreserveDrawingBuffer, true],
    ],
    canvas3d: { camera: { helper: { axes: { name: 'off', params: {} } } } },
  });
  const dispose = () => {
    plugin.dispose();
    canvas.remove();
  };
  try {
    await plugin.init();
    if (!(await plugin.initViewerAsync(canvas, host as HTMLDivElement))) throw new Error('WebGL is not available');
    const address = new URL(sceneUrl, window.location.href).href;
    const response = await fetch(address);
    if (!response.ok) throw new Error(`${sceneUrl}: ${response.status}`);
    const scene = MVSData.fromMVSJ(await response.text());
    const asked = cameraOf(scene);
    const own = ownView(asked);
    const stood = { back: standBack(asked, host.clientWidth, host.clientHeight) };
    await loadMVS(plugin, scene, { sourceUrl: address, doNotReportErrors: true });
    // A scene whose atoms did not arrive loads without complaint and draws nothing.
    const [structure] = plugin.managers.structure.hierarchy.current.structures;
    const chain = structure?.cell.obj?.data.boundary.sphere;
    if (!chain) throw new Error(`${sceneUrl}: no structure loaded`);
    await drawn(plugin);
    keepSidesIn(plugin, stood);

    const { camera, didDraw } = plugin.canvas3d!;
    const pocket: PocketScene = {
      lookAt(span, closed) {
        const { width, height } = camera.viewport;
        const by = furtherBack(width, height);
        const share = Math.min(1, Math.max(0, closed));
        const target = Vec3.lerp(Vec3(), chain.center, own.target, share);
        camera.setState(
          {
            target,
            position: Vec3.scaleAndAdd(Vec3(), target, own.away, distanceForSpan(span, camera.state.fov, width, height)),
            up: own.up,
            // What is drawn is what lies within this far of the target: the whole chain, or the scene's own slice of it.
            radius: chain.radius + (own.radius * by - chain.radius) * share,
          },
          0,
        );
        stood.back = by;
      },
      span: () => spanAtDistance(Vec3.distance(camera.position, camera.target), camera.state.fov, camera.viewport.width, camera.viewport.height),
      turn(right, up) {
        const { position, target, up: top } = camera.getSnapshot();
        const triple = (from: Vec3): Triple => [from[0], from[1], from[2]];
        const to = turned({ position: triple(position), target: triple(target), up: triple(top) }, right, up);
        camera.setState({ position: Vec3.create(...to.position), up: Vec3.create(...to.up) }, 0);
      },
      stand(times) {
        const { position, target } = camera.getSnapshot();
        const { width, height } = camera.viewport;
        const away = Vec3.sub(Vec3(), position, target);
        const from = Vec3.magnitude(away);
        const span = Math.min(2 * chain.radius * FURTHEST, Math.max(NEAREST, spanAtDistance(from * times, camera.state.fov, width, height)));
        const to = distanceForSpan(span, camera.state.fov, width, height);
        camera.setState({ position: Vec3.scaleAndAdd(Vec3(), target, away, to / from) }, 0);
      },
      onDraw(listener) {
        const subscription = didDraw.subscribe(() => listener());
        return () => subscription.unsubscribe();
      },
      dispose,
    };
    if (first) {
      first(pocket);
      await drawn(plugin);
    }
    canvas.style.visibility = '';
    performance.mark(MARKS.firstPocketFrame);
    return pocket;
  } catch (error) {
    dispose();
    throw error;
  }
}

/** The scene's camera, as the pipeline wrote it. A scene without one is not the close-up's. */
function cameraOf(scene: MVSData) {
  const camera = 'root' in scene ? scene.root.children?.find((node) => node.kind === 'camera') : undefined;
  if (camera?.kind !== 'camera') throw new Error('the scene has no camera');
  return camera;
}
type SceneCamera = ReturnType<typeof cameraOf>;

/** The view the scene asks for, read from its camera before anything is changed: what it looks at, from which side, and how much it draws. */
function ownView(camera: SceneCamera): { target: Vec3; away: Vec3; up: Vec3; radius: number } {
  const { target, position, up } = camera.params;
  const away = Vec3.sub(Vec3(), Vec3.create(...position), Vec3.create(...target));
  // MolViewSpec's camera stands twice its view's radius from the target, and Mol* draws what lies within that radius.
  const radius = Vec3.magnitude(away) / 2;
  return { target: Vec3.create(...target), away: Vec3.normalize(away, away), up: Vec3.create(...(up ?? [0, 1, 0])), radius };
}

/**
 * Move the scene's camera back for a picture of this shape, before it is
 * loaded. The scene's camera stands where a ball around the pocket just
 * fits the picture's height. In a picture taller than it is wide (a tablet
 * held upright) the ball's sides would be cut off, so there the camera has
 * to stand further back, in proportion. Returns how much further back it
 * now stands.
 */
function standBack(camera: SceneCamera, width: number, height: number): number {
  const by = furtherBack(width, height);
  const { target, position } = camera.params;
  camera.params.position = [0, 1, 2].map((axis) => target[axis] + (position[axis] - target[axis]) * by) as typeof position;
  return by;
}

/**
 * Keep doing that when the picture changes shape, as it does when a phone or
 * a tablet is turned. The camera moves by the change in proportion only, so
 * however the reader has turned or zoomed the molecule since is kept.
 * `stood.back` is how far back the camera stands now, and lookAt() keeps it
 * up to date when it places the camera itself.
 */
function keepSidesIn(plugin: PluginContext, stood: { back: number }): void {
  const { camera, resized } = plugin.canvas3d!;
  // Mol* ends this when the plugin is disposed of.
  resized.subscribe(() => {
    const needed = furtherBack(camera.viewport.width, camera.viewport.height);
    if (needed === stood.back) return;
    const { position, target } = camera.getSnapshot();
    const away = Vec3.sub(Vec3(), position, target);
    camera.setState({ position: Vec3.scaleAndAdd(Vec3(), target, away, needed / stood.back) }, 0);
    stood.back = needed;
  });
}

/** Resolves when Mol* has drawn a frame that holds everything the scene added. */
function drawn(plugin: PluginContext): Promise<void> {
  const canvas3d = plugin.canvas3d!;
  return new Promise((resolve) => {
    const since = performance.now();
    const subscription = canvas3d.didDraw.subscribe((at) => {
      if (at < since || canvas3d.reprCount.value === 0) return;
      queueMicrotask(() => subscription.unsubscribe());
      resolve();
    });
    canvas3d.requestDraw();
  });
}
