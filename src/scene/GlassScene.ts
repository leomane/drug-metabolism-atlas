/**
 * GlassScene: the imperative three.js layer, kept out of Solid's reactivity.
 *
 * It starts the renderer (WebGPU on a hardware adapter, WebGL 2 otherwise),
 * loads the hero body, draws the dose's route through it (routeLine.ts) and
 * opens on the torso, turning slowly. Drag turns
 * the view, the wheel or a pinch zooms, and a right-drag pans. Hovering an
 * organ or vessel lights it; clicking selects it and eases the camera to
 * frame it. Clicking empty space, or select(null), returns home. Under
 * reduced motion the view holds still and the camera cuts instead of easing.
 * dispose() releases every GPU resource and listener.
 *
 * Each part's glass look and draw order come from bodyLook.ts; the camera
 * arithmetic is in cameraMath.ts. With onStats set, it reports frame rate,
 * draw calls and triangles twice a second, and it always sets the User
 * Timing marks in timing.ts.
 */

import {
  Box3,
  DirectionalLight,
  HemisphereLight,
  type Material,
  Mesh,
  type Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Spherical,
  Vector2,
  Vector3,
  WebGPURenderer,
} from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DRAW_ORDER, FADED, type Glass, HIGHLIGHT, HUES, drawOrder, glassMaterial } from './bodyLook';
import { type JourneyStep, STEP_SECONDS, accentsOf, journeySteps } from '../journey/steps';
import { type Orbit, approach, easeInOutCubic, fitDistance, lerpOrbit, listOrder } from './cameraMath';
import { type PartKind, loadHeroBody } from './heroBody';
import { type RouteLine, buildRouteLine } from './routeLine';
import { FrameMeter, type FrameWindow, MARKS } from './timing';

export type Backend = 'webgpu' | 'webgl2';

/** Where the journey has got to, for the panel beside the canvas. */
export interface JourneyState {
  /** The route step being shown, from 1. */
  step: number;
  playing: boolean;
  /** True once the last step has finished. */
  ended: boolean;
  /** True when the browser asks for reduced motion: the journey is stepped, never played. */
  reducedMotion: boolean;
}

/** A part as the organ list shows it. */
export interface PartSummary {
  id: string;
  label: string;
  kind: PartKind;
  /** The part's glass hue as CSS hex, for the list's swatch. */
  hue: string;
}

/** What the stats overlay shows. */
export interface FrameStats extends FrameWindow {
  drawCalls: number;
  triangles: number;
  /** When the first frame with the body in it was drawn, in ms after navigation start; null until then. */
  firstBodyFrameMs: number | null;
}

export interface GlassSceneOptions {
  /** Skip WebGPU and use the WebGL 2 backend (for testing the fallback). */
  forceWebGL?: boolean;
  /** Called if the GPU device or context is lost after start-up. */
  onLost?: (backend: Backend) => void;
  /** Called as the hero body downloads, with the share loaded (0 to 1). */
  onBodyProgress?: (share: number) => void;
  /** Called when the pointer moves onto an organ or vessel (its id) or off one (null). */
  onHover?: (id: string | null) => void;
  /** Called when a part is selected (its id) or the view returns home (null). */
  onSelect?: (id: string | null) => void;
  /** Called twice a second with frame rate and render counts (for the ?stats overlay). */
  onStats?: (stats: FrameStats) => void;
  /** Called when the journey moves to another step, starts or stops. */
  onJourney?: (state: JourneyState) => void;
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

/** Light colours from the accents; keep in step with the CSS variables in index.css. */
const GOLD = 0xf5c451;
const LAVENDER = 0xb8a6ff;

const FOV_DEG = 35;
/** Room around the torso in the home view, and around a selected part. */
const HOME_MARGIN = 1.08;
const SELECT_MARGIN = 1.6;
/** Head room above the brain and below the pelvic organs, in metres. */
const TORSO_PAD = 0.04;
/** The home view looks down a little: 5° above level. */
const HOME_PHI = Math.PI / 2 - (5 * Math.PI) / 180;
/** Closest approach; the wheel pulls back until the whole body fits with this margin. */
const MIN_DISTANCE = 0.12;
const FULL_BODY_MARGIN = 1.1;
/** How far a right-drag may move the target from the body's centre, in metres. */
const MAX_PAN = 0.7;
/** OrbitControls units: 1.2 is one turn every 50 seconds. */
const AUTO_ROTATE_SPEED = 1.2;
/** Camera ease when selecting or returning home, in seconds. */
const EASE_SECONDS = 0.9;
/** Time constant of the highlight and fade transitions, in seconds. */
const LOOK_SECONDS = 0.1;
/** How bright a part the journey is lighting goes. */
const STEP_HIGHLIGHT = 0.85;
/** How far the rest of the body steps back while the journey is on a step. */
const JOURNEY_FADE = 0.42;
/** A press that moves less than this, in CSS pixels, is a click, not a drag. */
const CLICK_SLOP_PX = 5;
/** With the pointer resting, re-check what is under it this often (the view may be turning). */
const PICK_INTERVAL_MS = 120;

interface Part {
  id: string;
  label: string;
  kind: PartKind;
  object: Object3D;
  glass: Glass;
  order: number;
  /** World-space bounds, after the body is centred. */
  bounds: Box3;
}

interface Tween {
  from: Orbit;
  to: Orbit;
  fromTarget: Vector3;
  toTarget: Vector3;
  start: number | null;
  done: () => void;
}

export class GlassScene {
  readonly backend: Backend;
  /** Settles with the organ list when the hero body is in the scene; rejects if it fails to load. */
  readonly bodyLoaded: Promise<PartSummary[]>;

  private readonly host: HTMLElement;
  private readonly renderer: WebGPURenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV_DEG, 1, 0.01, 50);
  private readonly controls: OrbitControls;
  private readonly options: GlassSceneOptions;
  private readonly resizeObserver: ResizeObserver;
  private readonly motionQuery: MediaQueryList;
  private readonly listeners = new AbortController();
  private readonly raycaster = new Raycaster();

  private readonly parts = new Map<string, Part>();
  /** The dose's path through the body, added once the body is in the scene. */
  private route: RouteLine | null = null;
  /** The route steps, and where the journey has got to in them. */
  private readonly steps: JourneyStep[] = journeySteps();
  private stepIndex = 0;
  /** Seconds into the step being shown. */
  private stepElapsed = 0;
  private playing = false;
  /**
   * The journey runs on the clock, not on frames: a slow renderer makes the
   * dose jump rather than making the captions crawl, so a step lasts the
   * same time on every machine. These hold where the clock was when the
   * journey last started moving.
   */
  private playingSince: number | null = null;
  private elapsedWhenResumed = 0;
  /** The parts the step being shown lights up. */
  private stepParts = new Set<string>();
  /** The organ and vessel nodes a ray can pick, and the part each mesh belongs to. */
  private readonly pickable: Object3D[] = [];
  private readonly partOfMesh = new Map<Object3D, Part>();
  /** The body's size in metres (a standing adult until the file arrives), and the torso's box. */
  private readonly bodySize = new Vector3(0.67, 1.72, 0.3);
  private readonly torso = new Box3(new Vector3(-0.2, -0.05, -0.12), new Vector3(0.2, 0.86, 0.12));

  /** True while the camera is at the home view: it may turn and refits on resize. */
  private atHome = true;
  private selected: string | null = null;
  private pointerHover: string | null = null;
  private listHover: string | null = null;
  private tween: Tween | null = null;
  /**
   * How far the view has slid down from the torso toward the body's centre
   * as the camera pulls back past the home view, in metres (0 or less). At
   * the zoom limit the whole body is centred.
   */
  private zoomLift = 0;

  /** The pointer in normalised device coordinates, or null when it is off the canvas. */
  private pointer: Vector2 | null = null;
  private pointerMoved = false;
  private lastPick = 0;
  private readonly pressed = new Set<number>();
  private pressStart: { x: number; y: number } | null = null;

  private lastTime: number | null = null;
  private disposed = false;
  private bodyInScene = false;
  private firstBodyFrameMs: number | null = null;
  private readonly meter = new FrameMeter();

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
    const scene = new GlassScene(host, renderer, options);
    renderer.onDeviceLost = (info) => {
      console.warn(`${info.api} device lost: ${info.message}`);
      options.onLost?.(scene.backend);
    };
    return scene;
  }

  private constructor(host: HTMLElement, renderer: WebGPURenderer, options: GlassSceneOptions) {
    this.host = host;
    this.renderer = renderer;
    this.options = options;
    const backend = renderer.backend as { isWebGPUBackend?: boolean };
    this.backend = backend.isWebGPUBackend ? 'webgpu' : 'webgl2';

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%', cursor: 'grab' });
    host.appendChild(canvas);

    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.controls = this.buildControls(canvas);
    this.buildLights();
    this.listen(canvas);
    this.bodyLoaded = this.loadBody();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    this.goHome(true);

    void renderer.setAnimationLoop((time) => this.frame(time));
  }

  /** Frame a part (by id) and fade the rest, or return to the home view (null). */
  select(id: string | null): void {
    const part = id === null ? undefined : this.parts.get(id);
    if (id !== null && !part) throw new Error(`no part "${id}" in the hero body`);
    if (id === null && this.selected === null && (this.atHome || this.tween)) return; // already home, or going there
    if (this.selected !== null) this.setOrder(this.parts.get(this.selected), false);
    this.selected = id;
    if (part) {
      this.setOrder(part, true);
      this.atHome = false;
      this.frameBox(part.bounds);
    } else {
      this.goHome(false);
    }
    this.options.onSelect?.(id);
  }

  /**
   * Start or resume the journey. Does nothing once it has ended (restart()
   * goes back to the top) or where the browser asks for reduced motion,
   * where the journey is stepped by hand instead.
   */
  playJourney(): void {
    if (this.playing || this.journeyEnded() || this.reducedMotion) return;
    this.playing = true;
    this.playingSince = null;
    this.elapsedWhenResumed = this.stepElapsed;
    this.atHome = false; // the slow turn would fight the journey
    this.reportJourney();
  }

  pauseJourney(): void {
    if (!this.playing) return;
    this.playing = false;
    this.playingSince = null;
    this.reportJourney();
  }

  /** Show a route step, by its number in data/codeine.json. Playing carries on from there. */
  goToStep(step: number): void {
    const index = this.steps.findIndex((candidate) => candidate.step === step);
    if (index < 0) throw new Error(`no route step ${step}`);
    this.stepIndex = index;
    // Without motion there is nothing to watch, so each step shows its end.
    this.stepElapsed = this.reducedMotion ? STEP_SECONDS : 0;
    this.playingSince = null;
    this.elapsedWhenResumed = this.stepElapsed;
    this.stepParts = new Set(this.steps[index].parts);
    this.applyJourney();
    this.reportJourney();
  }

  /** Back to the first step, playing unless the browser asks for reduced motion. */
  restartJourney(): void {
    this.goToStep(this.steps[0].step);
    this.playJourney();
  }

  /** Light a part from outside the canvas (the organ list), or stop (null). */
  highlight(id: string | null): void {
    if (id !== null && !this.parts.has(id)) throw new Error(`no part "${id}" in the hero body`);
    this.listHover = id;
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
    this.listeners.abort();
    this.controls.dispose();
    this.route?.dispose();
    this.route = null;
    disposeTree(this.scene);
    void this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private get reducedMotion(): boolean {
    return this.motionQuery.matches;
  }

  private buildControls(canvas: HTMLCanvasElement): OrbitControls {
    const controls = new OrbitControls(this.camera, canvas);
    controls.dampingFactor = 0.08;
    controls.minDistance = MIN_DISTANCE;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI - 0.2;
    controls.autoRotateSpeed = AUTO_ROTATE_SPEED;
    controls.maxTargetRadius = MAX_PAN; // about controls.cursor, the body's centre
    return controls;
  }

  private buildLights(): void {
    const sky = new HemisphereLight(LAVENDER, 0x0b0f14, 0.7);
    const key = new DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 4, 5);
    const rim = new DirectionalLight(GOLD, 1.3);
    rim.position.set(-4, -1, -3);
    this.scene.add(sky, key, rim);
  }

  private listen(canvas: HTMLCanvasElement): void {
    const { signal } = this.listeners;
    // A drag, pinch or zoom leaves the home view, which stops the slow turn.
    canvas.addEventListener('wheel', () => (this.atHome = false), { signal, passive: true });
    canvas.addEventListener(
      'pointermove',
      (event) => {
        const start = this.pressStart;
        if (this.pressed.size > 1 || (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= CLICK_SLOP_PX)) {
          this.atHome = false;
          this.pressStart = null;
        }
        if (event.pointerType === 'touch') return; // touch has no hover
        this.pointer = this.toDeviceCoords(event);
        this.pointerMoved = true;
        this.listHover = null; // the pointer takes over from a focused list entry
      },
      { signal },
    );
    canvas.addEventListener('pointerleave', () => (this.pointer = null), { signal });
    canvas.addEventListener(
      'pointerdown',
      (event) => {
        this.pressed.add(event.pointerId);
        // A second finger makes it a pinch, not a tap.
        this.pressStart = this.pressed.size === 1 && event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
        canvas.style.cursor = 'grabbing';
      },
      { signal },
    );
    const release = (event: PointerEvent) => {
      this.pressed.delete(event.pointerId);
      const start = this.pressStart;
      this.pressStart = null;
      canvas.style.cursor = this.pointerHover ? 'pointer' : 'grab';
      if (event.type !== 'pointerup' || !start) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) >= CLICK_SLOP_PX) {
        this.atHome = false;
        return;
      }
      this.select(this.partAt(this.toDeviceCoords(event))?.id ?? null);
    };
    canvas.addEventListener('pointerup', release, { signal });
    canvas.addEventListener('pointercancel', release, { signal });
  }

  private toDeviceCoords(event: PointerEvent): Vector2 {
    const rect = this.renderer.domElement.getBoundingClientRect();
    return new Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  private async loadBody(): Promise<PartSummary[]> {
    const body = await loadHeroBody(this.options.onBodyProgress);
    if (this.disposed) {
      disposeTree(body.root);
      throw new Error('scene disposed while the body loaded');
    }
    centreOnOrigin(body.root, body.bounds);
    body.bounds.getSize(this.bodySize);
    this.torso.makeEmpty();
    const accents = accentsOf();
    for (const { id, label, kind, object } of body.parts) {
      const glass = glassMaterial(id, kind, accents[id]);
      const part: Part = { id, label, kind, object, glass, order: drawOrder(id), bounds: new Box3() };
      part.bounds.setFromObject(object);
      object.traverse((child) => {
        if (child instanceof Mesh) {
          (child.material as Material).dispose(); // GLTFLoader's default material
          child.material = glass.material;
          child.renderOrder = part.order;
          this.partOfMesh.set(child, part);
        }
      });
      this.parts.set(id, part);
      if (kind !== 'shell') this.pickable.push(object);
      if (kind === 'organ') this.torso.union(part.bounds);
    }
    this.torso.expandByVector(new Vector3(0, TORSO_PAD, 0));
    this.route = buildRouteLine();
    body.root.add(this.route.object); // the path is in the body's own coordinates
    this.scene.add(body.root);
    this.goToStep(this.steps[0].step);
    if (!this.reducedMotion) this.playJourney();
    this.bodyInScene = true;
    performance.mark(MARKS.bodyLoaded);
    this.resize();
    if (this.atHome && !this.tween) this.goHome(true);

    const entries = [...this.parts.values()].map((part) => ({
      ...part,
      centreY: part.bounds.getCenter(new Vector3()).y,
    }));
    return listOrder(entries).map(({ id, label, kind }) => ({ id, label, kind, hue: cssHex(HUES[id]) }));
  }

  private resize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.controls.maxDistance = fitDistance(this.bodySize, FOV_DEG, this.camera.aspect, FULL_BODY_MARGIN);
    // At home the torso stays framed as the stage changes shape.
    if (this.atHome && !this.tween) {
      const orbit = this.currentOrbit();
      this.placeCamera(this.torso.getCenter(new Vector3()), { ...orbit, radius: this.homeRadius() });
    }
    this.renderer.setSize(width, height, false); // false: leave the CSS size to the stage
  }

  private homeRadius(): number {
    return fitDistance(this.torso.getSize(new Vector3()), FOV_DEG, this.camera.aspect, HOME_MARGIN);
  }

  /** The zoom lift for a camera distance: none up to the home view, the torso's full height above the body's centre at the zoom limit. */
  private liftFor(radius: number): number {
    const home = this.homeRadius();
    const full = this.controls.maxDistance;
    if (full <= home) return 0;
    const share = Math.min(1, Math.max(0, (radius - home) / (full - home)));
    return -this.torso.getCenter(new Vector3()).y * share; // the body's centre is the origin
  }

  /** Slide the view by the change in zoom lift since the last frame, so pulling back reveals the whole body. */
  private applyZoomLift(): void {
    const lift = this.liftFor(this.camera.position.distanceTo(this.controls.target));
    const delta = lift - this.zoomLift;
    this.zoomLift = lift;
    if (delta === 0) return;
    this.controls.target.y += delta;
    this.camera.position.y += delta;
  }

  /** Return to the torso, seen from the front. `cut` skips the ease. */
  private goHome(cut: boolean): void {
    const target = this.torso.getCenter(new Vector3());
    this.moveCamera(target, { radius: this.homeRadius(), phi: HOME_PHI, theta: 0 }, cut, () => {
      this.atHome = this.selected === null;
    });
  }

  /** Ease the camera to frame `box` from the current direction. */
  private frameBox(box: Box3): void {
    const target = box.getCenter(new Vector3());
    const fit = fitDistance(box.getSize(new Vector3()), FOV_DEG, this.camera.aspect, SELECT_MARGIN);
    const radius = Math.min(Math.max(fit, 2 * MIN_DISTANCE), this.homeRadius());
    const { phi, theta } = this.currentOrbit();
    this.moveCamera(target, { radius, phi, theta }, false);
  }

  private moveCamera(target: Vector3, to: Orbit, cut: boolean, done: () => void = () => {}): void {
    // Settle any damping still running, so the ease starts from where the camera really is.
    const damping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = damping;

    if (cut || this.reducedMotion) {
      this.tween = null;
      this.controls.enabled = true;
      this.placeCamera(target, to);
      done();
      return;
    }
    this.controls.enabled = false;
    this.tween = {
      from: this.currentOrbit(),
      to,
      fromTarget: this.controls.target.clone(),
      toTarget: target.clone(),
      start: null,
      done,
    };
  }

  private currentOrbit(): Orbit {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const { radius, phi, theta } = new Spherical().setFromVector3(offset);
    return { radius, phi, theta };
  }

  private placeCamera(target: Vector3, orbit: Orbit): void {
    this.controls.target.copy(target);
    const offset = new Vector3().setFromSphericalCoords(orbit.radius, orbit.phi, orbit.theta);
    this.camera.position.copy(target).add(offset);
    this.camera.lookAt(target);
    this.zoomLift = this.liftFor(orbit.radius); // already part of `target`
  }

  private stepTween(tween: Tween, time: number): void {
    tween.start ??= time;
    const t = Math.min(1, (time - tween.start) / (EASE_SECONDS * 1000));
    const eased = easeInOutCubic(t);
    const target = tween.fromTarget.clone().lerp(tween.toTarget, eased);
    this.placeCamera(target, lerpOrbit(tween.from, tween.to, eased));
    if (t < 1) return;
    this.tween = null;
    this.controls.enabled = true;
    tween.done();
  }

  private journeyEnded(): boolean {
    return this.stepIndex === this.steps.length - 1 && this.stepElapsed >= STEP_SECONDS;
  }

  private reportJourney(): void {
    this.options.onJourney?.({
      step: this.steps[this.stepIndex].step,
      playing: this.playing,
      ended: this.journeyEnded(),
      reducedMotion: this.reducedMotion,
    });
  }

  /** Move the journey on to where the clock says, and stop at the end of the last step. */
  private stepJourney(time: number): void {
    if (!this.route || !this.playing) return;
    this.playingSince ??= time;
    this.stepElapsed = this.elapsedWhenResumed + (time - this.playingSince) / 1000;
    if (this.stepElapsed < STEP_SECONDS) {
      this.applyJourney();
      return;
    }
    if (this.stepIndex + 1 < this.steps.length) {
      this.goToStep(this.steps[this.stepIndex + 1].step);
      return;
    }
    this.stepElapsed = STEP_SECONDS;
    this.playing = false;
    this.playingSince = null;
    this.applyJourney();
    this.reportJourney();
  }

  /** Put the dose and the lit part of the line where the current step says. */
  private applyJourney(): void {
    if (!this.route) return;
    const step = this.steps[this.stepIndex];
    const path = this.route.paths.get(step.pathId);
    if (!path) throw new Error(`step ${step.step} travels "${step.pathId}", which the route does not have`);
    const through = Math.min(1, this.stepElapsed / STEP_SECONDS);
    const from = path.fractions[step.first];
    const fraction = from + (path.fractions[step.last] - from) * through;
    const done = new Set(this.steps.slice(0, this.stepIndex).map((earlier) => earlier.pathId));
    for (const [id, other] of this.route.paths) {
      other.progress.value = id === step.pathId ? fraction : done.has(id) ? 1 : 0;
    }
    this.route.showDose(step.pathId, fraction);
  }

  private setOrder(part: Part | undefined, onTop: boolean): void {
    if (!part) return;
    // The selected part draws last, over everything, so it reads through the organs in front.
    const order = onTop ? DRAW_ORDER.length : part.order;
    part.object.traverse((child) => (child.renderOrder = order));
  }

  /** The organ or vessel under a point on the canvas, if any. */
  private partAt(coords: Vector2): Part | undefined {
    this.raycaster.setFromCamera(coords, this.camera);
    const [hit] = this.raycaster.intersectObjects(this.pickable, true);
    return hit ? this.partOfMesh.get(hit.object) : undefined;
  }

  private updateHover(time: number): void {
    let hover = this.pointerHover;
    if (!this.pointer || this.pressed.size > 0) {
      hover = null;
    } else if (this.pointerMoved || time - this.lastPick > PICK_INTERVAL_MS) {
      hover = this.partAt(this.pointer)?.id ?? null;
      this.pointerMoved = false;
      this.lastPick = time;
    }
    if (hover === this.pointerHover) return;
    this.pointerHover = hover;
    if (this.pressed.size === 0) this.renderer.domElement.style.cursor = hover ? 'pointer' : 'grab';
    this.options.onHover?.(hover);
  }

  /** Ease each part's highlight and fade toward where the hover and selection put them. */
  private updateLooks(dt: number): void {
    const hover = this.listHover ?? this.pointerHover;
    for (const part of this.parts.values()) {
      const lit = this.stepParts.has(part.id) ? STEP_HIGHLIGHT : HIGHLIGHT.none;
      const highlight = Math.max(
        lit,
        part.id === this.selected ? HIGHLIGHT.selected : part.id === hover ? HIGHLIGHT.hover : HIGHLIGHT.none,
      );
      // A selected part owns the view; otherwise the step being shown does,
      // until the journey has run out, when the whole body comes back.
      let fade = 1;
      if (this.selected !== null) fade = part.id === this.selected || part.kind === 'shell' ? 1 : FADED;
      else if (!this.journeyEnded() && part.kind !== 'shell' && !this.stepParts.has(part.id)) fade = JOURNEY_FADE;
      const { glass } = part;
      // A part wears its journey accent while the step that owns it is showing.
      const mark = lit > 0 ? 1 : 0;
      if (this.reducedMotion) {
        glass.highlight.value = highlight;
        glass.fade.value = fade;
        glass.mark.value = mark;
      } else {
        glass.highlight.value = approach(glass.highlight.value, highlight, dt, LOOK_SECONDS);
        glass.fade.value = approach(glass.fade.value, fade, dt, LOOK_SECONDS);
        glass.mark.value = approach(glass.mark.value, mark, dt, LOOK_SECONDS);
      }
    }
  }

  private frame(time: number): void {
    const dt = this.lastTime === null ? 0 : Math.min((time - this.lastTime) / 1000, 0.1);
    this.lastTime = time;
    if (this.tween) {
      this.stepTween(this.tween, time);
    } else {
      this.controls.enableDamping = !this.reducedMotion;
      this.controls.autoRotate = this.atHome && this.selected === null && !this.playing && !this.reducedMotion;
      this.controls.update(dt);
      this.applyZoomLift();
    }
    this.stepJourney(time);
    this.updateHover(time);
    this.updateLooks(dt);
    this.renderer.render(this.scene, this.camera);
    this.measure(time);
  }

  private measure(time: number): void {
    if (this.bodyInScene && this.firstBodyFrameMs === null) {
      this.firstBodyFrameMs = performance.mark(MARKS.firstBodyFrame).startTime;
    }
    const { onStats } = this.options;
    const frames = onStats && this.meter.tick(time);
    if (!frames) return;
    const { drawCalls, triangles } = this.renderer.info.render; // this frame's counts
    onStats({ ...frames, drawCalls, triangles, firstBodyFrameMs: this.firstBodyFrameMs });
  }
}

function cssHex(hex: number | undefined): string {
  if (hex === undefined) throw new Error('part has no hue');
  return `#${hex.toString(16).padStart(6, '0')}`;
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
