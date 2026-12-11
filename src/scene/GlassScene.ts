/**
 * GlassScene: the imperative three.js layer, kept out of Solid's reactivity.
 *
 * It starts the renderer (WebGPU on a hardware adapter, WebGL 2 otherwise),
 * loads the hero body, frames it, turns it slowly, follows its host's size,
 * and dispose() releases every GPU resource.
 *
 * The glass look is a Fresnel term written in TSL (three.js's node shading
 * language), so the same material compiles to WGSL on WebGPU and GLSL on
 * WebGL 2: nearly clear where the surface faces the camera, bright at the rim.
 */

import {
  type Box3,
  DirectionalLight,
  Group,
  HemisphereLight,
  type Material,
  Mesh,
  MeshPhysicalNodeMaterial,
  type Object3D,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGPURenderer,
} from 'three/webgpu';
import { color, float, mix, normalView, positionViewDirection } from 'three/tsl';
import { type HeroBody, loadHeroBody } from './heroBody';

export type Backend = 'webgpu' | 'webgl2';

export interface GlassSceneOptions {
  /** Skip WebGPU and use the WebGL 2 backend (for testing the fallback). */
  forceWebGL?: boolean;
  /** Called if the GPU device or context is lost after start-up. */
  onLost?: (backend: Backend) => void;
  /** Called as the hero body downloads, with the share loaded (0 to 1). */
  onBodyProgress?: (share: number) => void;
}

/** The slice of the WebGPU API this file needs; TypeScript's DOM types don't include it yet. */
interface GpuNavigator {
  gpu?: {
    requestAdapter(): Promise<{ isFallbackAdapter?: boolean; info?: { isFallbackAdapter?: boolean } } | null>;
  };
}

/**
 * True when the browser offers a hardware WebGPU adapter. A software
 * ("fallback") adapter is skipped: WebGL 2 is the more reliable path there,
 * and headless test browsers only have the software one.
 */
async function hasHardwareWebGPU(): Promise<boolean> {
  const { gpu } = navigator as Navigator & GpuNavigator;
  if (!gpu) return false;
  try {
    const adapter = await gpu.requestAdapter();
    return adapter !== null && !(adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter);
  } catch {
    return false;
  }
}

/** Accent colours; keep in step with the CSS variables in index.css. */
const TEAL = 0x2dd4bf;
const GOLD = 0xf5c451;
const LAVENDER = 0xb8a6ff;

const FOV_DEG = 35;
/** Room around the body: 1.1 leaves about 5% of the stage above and below it. */
const FIT_MARGIN = 1.1;
/** Radians per second: about one turn every 50 seconds. */
const SPIN_SPEED = 0.125;

export class GlassScene {
  readonly backend: Backend;

  private readonly host: HTMLElement;
  private readonly renderer: WebGPURenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV_DEG, 1, 0.01, 50);
  /** Turns about the vertical axis through the body's centre. */
  private readonly turntable = new Group();
  private readonly glass = glassMaterial();
  private readonly resizeObserver: ResizeObserver;
  private readonly motionQuery: MediaQueryList;
  /** The body's size in metres; a standing adult until the file arrives. */
  private readonly bodySize = new Vector3(0.67, 1.72, 0.3);
  private lastTime: number | null = null;
  private disposed = false;
  /** Settles when the hero body is in the scene; rejects if it fails to load. */
  readonly bodyLoaded: Promise<HeroBody>;

  /** Builds the scene and waits for the GPU backend. Rejects if neither WebGPU nor WebGL 2 is available. */
  static async create(host: HTMLElement, options: GlassSceneOptions = {}): Promise<GlassScene> {
    const forceWebGL = options.forceWebGL || !(await hasHardwareWebGPU());
    const renderer = new WebGPURenderer({ antialias: true, alpha: true, forceWebGL });
    try {
      await renderer.init();
    } catch (error) {
      void renderer.dispose();
      throw error;
    }
    const scene = new GlassScene(host, renderer, options.onBodyProgress);
    renderer.onDeviceLost = (info) => {
      console.warn(`${info.api} device lost: ${info.message}`);
      options.onLost?.(scene.backend);
    };
    return scene;
  }

  private constructor(host: HTMLElement, renderer: WebGPURenderer, onBodyProgress?: (share: number) => void) {
    this.host = host;
    this.renderer = renderer;
    const backend = renderer.backend as { isWebGPUBackend?: boolean };
    this.backend = backend.isWebGPUBackend ? 'webgpu' : 'webgl2';

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    Object.assign(renderer.domElement.style, { display: 'block', width: '100%', height: '100%' });
    host.appendChild(renderer.domElement);

    this.buildScene();
    this.bodyLoaded = this.loadBody(onBodyProgress);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();

    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    void renderer.setAnimationLoop((time) => this.frame(time));
  }

  private buildScene(): void {
    this.scene.add(this.turntable);
    const sky = new HemisphereLight(LAVENDER, 0x0b0f14, 0.7);
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 4, 5);
    const rim = new DirectionalLight(GOLD, 1.3);
    rim.position.set(-4, -1, -3);
    this.scene.add(sky, key, rim);
  }

  private async loadBody(onProgress?: (share: number) => void): Promise<HeroBody> {
    const body = await loadHeroBody(onProgress);
    if (this.disposed) {
      disposeTree(body.root);
      throw new Error('scene disposed while the body loaded');
    }
    // Every mesh shares one glass material for now; Step 1 task 4 gives
    // organs, vessels and shells their own looks.
    body.root.traverse((object) => {
      if (object instanceof Mesh) {
        (object.material as Material).dispose(); // GLTFLoader's default material
        object.material = this.glass;
      }
    });
    centreOnOrigin(body.root, body.bounds);
    body.bounds.getSize(this.bodySize);
    this.turntable.add(body.root);
    this.resize();
    return body;
  }

  private resize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    const aspect = width / height;

    // Fit the body's height in the vertical field of view and its widest
    // turn (the diagonal of its footprint) in the horizontal one.
    const tanV = Math.tan((FOV_DEG * Math.PI) / 360);
    const tanH = tanV * aspect;
    const { x, y, z } = this.bodySize;
    const halfWidth = Math.hypot(x, z) / 2;
    const distance = FIT_MARGIN * Math.max(y / 2 / tanV, halfWidth / tanH) + halfWidth;

    this.camera.aspect = aspect;
    this.camera.position.set(0, 0, distance);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height, false); // false: leave the CSS size to the stage
  }

  private frame(time: number): void {
    const dt = this.lastTime === null ? 0 : Math.min((time - this.lastTime) / 1000, 0.1);
    this.lastTime = time;
    if (!this.motionQuery.matches) this.turntable.rotation.y += SPIN_SPEED * dt;
    this.renderer.render(this.scene, this.camera);
  }

  /** GPU resource counts, for checking that dispose() releases everything. */
  memory(): { geometries: number; textures: number } {
    const { geometries, textures } = this.renderer.info.memory;
    return { geometries, textures };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    void this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    disposeTree(this.scene);
    this.glass.dispose();
    void this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/** Glass: Fresnel opacity and a teal rim glow, with specular highlights on a clear coat. */
function glassMaterial(): MeshPhysicalNodeMaterial {
  const facing = normalView.dot(positionViewDirection).clamp(0, 1);
  const fresnel = float(1).sub(facing).pow(2.4);
  const glass = new MeshPhysicalNodeMaterial({
    color: 0x123a40,
    roughness: 0.16,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    transparent: true,
    depthWrite: false,
  });
  glass.opacityNode = mix(float(0.04), float(0.6), fresnel);
  glass.emissiveNode = color(TEAL).mul(fresnel.mul(0.85));
  return glass;
}

/** Move `root` so the centre of `bounds` sits at the origin. */
function centreOnOrigin(root: Object3D, bounds: Box3): void {
  const centre = bounds.getCenter(new Vector3());
  root.position.sub(centre);
  root.updateMatrixWorld(true);
}

/** Free the geometries and materials of every mesh under `root`. */
function disposeTree(root: Object3D): void {
  root.traverse((object) => {
    if (object instanceof Mesh) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.dispose();
    }
  });
}
