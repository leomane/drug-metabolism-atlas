/**
 * GlassScene: the imperative three.js layer, kept out of Solid's reactivity.
 *
 * Step 0 renders one slowly rotating glass sphere to prove three things:
 * the renderer starts (WebGPU, or WebGL 2 as the fallback), the canvas
 * follows its host's size, and dispose() releases every GPU resource.
 * Step 1 replaces the sphere with the glass body.
 *
 * The glass look is a Fresnel term written in TSL (three.js's node shading
 * language), so the same material compiles to WGSL on WebGPU and GLSL on
 * WebGL 2: nearly clear where the surface faces the camera, bright at the rim.
 */

import {
  BufferGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LineBasicNodeMaterial,
  LineSegments,
  Mesh,
  MeshPhysicalNodeMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  WebGPURenderer,
} from 'three/webgpu';
import { color, float, mix, normalView, positionView, positionViewDirection, uniform } from 'three/tsl';

export type Backend = 'webgpu' | 'webgl2';

export interface GlassSceneOptions {
  /** Skip WebGPU and use the WebGL 2 backend (for testing the fallback). */
  forceWebGL?: boolean;
  /** Called if the GPU device or context is lost after start-up. */
  onLost?: (backend: Backend) => void;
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

const RADIUS = 1;
const FOV_DEG = 35;
/** Sphere diameter as a share of the stage's shorter side, roughly 1 / FIT_MARGIN. */
const FIT_MARGIN = 1.6;
/** Radians per second: about one turn every 50 seconds. */
const SPIN_SPEED = 0.125;
const TILT = 0.38;

export class GlassScene {
  readonly backend: Backend;

  private readonly host: HTMLElement;
  private readonly renderer: WebGPURenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV_DEG, 1, 0.1, 100);
  private readonly globe = new Group();
  /** Camera distance, fed to the graticule's depth fade. */
  private readonly cameraDistance = uniform(4);
  private readonly resizeObserver: ResizeObserver;
  private readonly motionQuery: MediaQueryList;
  private lastTime: number | null = null;
  private disposed = false;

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
    const scene = new GlassScene(host, renderer);
    renderer.onDeviceLost = (info) => {
      console.warn(`${info.api} device lost: ${info.message}`);
      options.onLost?.(scene.backend);
    };
    return scene;
  }

  private constructor(host: HTMLElement, renderer: WebGPURenderer) {
    this.host = host;
    this.renderer = renderer;
    const backend = renderer.backend as { isWebGPUBackend?: boolean };
    this.backend = backend.isWebGPUBackend ? 'webgpu' : 'webgl2';

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    this.buildScene();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();

    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    void renderer.setAnimationLoop((time) => this.frame(time));
  }

  private buildScene(): void {
    // Glass shell: Fresnel opacity and a teal rim glow, with real specular
    // highlights from the lights on a clear coat.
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
    glass.opacityNode = mix(float(0.1), float(0.92), fresnel);
    glass.emissiveNode = color(TEAL).mul(fresnel.mul(0.85));
    const sphere = new Mesh(new SphereGeometry(RADIUS, 96, 64), glass);
    sphere.renderOrder = 1; // composite the glass over the graticule behind it

    // Faint latitude and longitude lines, so the rotation is visible. Lines
    // on the far side fade, which gives the glass its depth.
    const lines = new LineBasicNodeMaterial({ transparent: true, depthWrite: false });
    const depth = positionView.z.negate();
    const nearness = this.cameraDistance.add(RADIUS).sub(depth).div(2 * RADIUS).clamp(0, 1);
    lines.colorNode = color(LAVENDER);
    lines.opacityNode = mix(float(0.05), float(0.42), nearness);
    const graticule = new LineSegments(graticuleGeometry(RADIUS * 1.002), lines);

    this.globe.add(graticule, sphere);
    this.globe.rotation.z = TILT;
    this.scene.add(this.globe);

    const sky = new HemisphereLight(LAVENDER, 0x0b0f14, 0.7);
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 4, 5);
    const rim = new DirectionalLight(GOLD, 1.3);
    rim.position.set(-4, -1, -3);
    this.scene.add(sky, key, rim);
  }

  private resize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    const aspect = width / height;

    // Fit the sphere inside both the vertical and the horizontal field of view.
    const halfV = (FOV_DEG * Math.PI) / 360;
    const halfH = Math.atan(Math.tan(halfV) * aspect);
    const distance = (RADIUS * FIT_MARGIN) / Math.sin(Math.min(halfV, halfH));

    this.camera.aspect = aspect;
    this.camera.position.set(0, 0, distance);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    this.cameraDistance.value = distance;

    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
  }

  private frame(time: number): void {
    const dt = this.lastTime === null ? 0 : Math.min((time - this.lastTime) / 1000, 0.1);
    this.lastTime = time;
    if (!this.motionQuery.matches) this.globe.rotation.y += SPIN_SPEED * dt;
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
    this.scene.traverse((object) => {
      if (object instanceof Mesh || object instanceof LineSegments) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      }
    });
    void this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/** Line segments for 5 latitude circles and 12 meridians on a sphere. */
function graticuleGeometry(radius: number): BufferGeometry {
  const points: number[] = [];
  const steps = 96;
  const point = (lat: number, lon: number): [number, number, number] => [
    radius * Math.cos(lat) * Math.sin(lon),
    radius * Math.sin(lat),
    radius * Math.cos(lat) * Math.cos(lon),
  ];
  const segment = (a: [number, number, number], b: [number, number, number]) => points.push(...a, ...b);

  for (const latDeg of [-60, -30, 0, 30, 60]) {
    const lat = (latDeg * Math.PI) / 180;
    for (let i = 0; i < steps; i++) {
      segment(point(lat, (i / steps) * 2 * Math.PI), point(lat, ((i + 1) / steps) * 2 * Math.PI));
    }
  }
  for (let m = 0; m < 12; m++) {
    const lon = (m / 12) * 2 * Math.PI;
    for (let i = 0; i < steps / 2; i++) {
      const a = -Math.PI / 2 + (i / (steps / 2)) * Math.PI;
      const b = -Math.PI / 2 + ((i + 1) / (steps / 2)) * Math.PI;
      segment(point(a, lon), point(b, lon));
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  return geometry;
}
