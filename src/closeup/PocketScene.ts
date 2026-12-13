/**
 * The enzyme close-up's picture: Mol* drawing a MolViewSpec scene.
 *
 * The scene is a file the pipeline writes (pipeline/enzyme_closeup.py): which
 * atoms are drawn, in which colour, the dashed line and its label, and where
 * the camera stands. Nothing about the enzyme is decided here. This module
 * only gives Mol* a canvas and the scene's address.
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

export interface PocketScene {
  /** Stop drawing and give the canvas and its graphics context back. */
  dispose(): void;
}

/**
 * Draw the scene at `sceneUrl` into `host`. Resolves once it has been drawn,
 * and rejects if the browser has no WebGL or the scene or its atoms do not
 * load.
 */
export async function mountPocket(host: HTMLElement, sceneUrl: string): Promise<PocketScene> {
  const canvas = document.createElement('canvas');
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
    const stoodBack = standBack(scene, host.clientWidth, host.clientHeight);
    await loadMVS(plugin, scene, { sourceUrl: address, doNotReportErrors: true });
    // A scene whose atoms did not arrive loads without complaint and draws nothing.
    if (plugin.managers.structure.hierarchy.current.structures.length === 0) throw new Error(`${sceneUrl}: no structure loaded`);
    await drawn(plugin);
    keepSidesIn(plugin, stoodBack);
    performance.mark(MARKS.firstPocketFrame);
  } catch (error) {
    dispose();
    throw error;
  }
  return { dispose };
}

/**
 * The scene's camera stands where a ball around the pocket just fits the
 * picture's height. In a picture taller than it is wide (a tablet held
 * upright) the ball's sides would be cut off, so there the camera has to
 * stand further back, in proportion.
 */
const furtherBack = (width: number, height: number) => Math.max(1, height / width);

/** Move the scene's camera back for a picture of this shape, before it is loaded. Returns how much further back it now stands. */
function standBack(scene: MVSData, width: number, height: number): number {
  const by = furtherBack(width, height);
  const camera = 'root' in scene ? scene.root.children?.find((node) => node.kind === 'camera') : undefined;
  if (camera?.kind === 'camera') {
    const { target, position } = camera.params;
    camera.params.position = [0, 1, 2].map((axis) => target[axis] + (position[axis] - target[axis]) * by) as typeof position;
  }
  return by;
}

/**
 * Keep doing that when the picture changes shape, as it does when a phone or
 * a tablet is turned. The camera moves by the change in proportion only, so
 * however the reader has turned or zoomed the molecule since is kept.
 */
function keepSidesIn(plugin: PluginContext, stoodBack: number): void {
  const { camera, resized } = plugin.canvas3d!;
  // Mol* ends this when the plugin is disposed of.
  resized.subscribe(() => {
    const needed = furtherBack(camera.viewport.width, camera.viewport.height);
    if (needed === stoodBack) return;
    const { position, target } = camera.getSnapshot();
    const away = Vec3.sub(Vec3(), position, target);
    camera.setState({ position: Vec3.scaleAndAdd(Vec3(), target, away, needed / stoodBack) }, 0);
    stoodBack = needed;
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
