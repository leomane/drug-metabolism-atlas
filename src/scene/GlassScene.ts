/**
 * GlassScene: the imperative three.js layer, kept out of Solid's reactivity.
 *
 * It starts the renderer (WebGPU on a hardware adapter, WebGL 2 otherwise),
 * loads the hero body, draws the dose's route through it (routeLine.ts),
 * opens on the torso and plays the journey (the clock is JourneyPlayer's).
 * The journey and its path are handed in when the scene is made.
 * The view holds still while the dose travels and starts to turn slowly once
 * a played journey is over. Drag turns the view, the wheel or a pinch zooms,
 * and a right-drag pans. Hovering an organ or vessel lights it; clicking
 * selects it and eases the camera to frame it. Clicking empty space, or
 * select(null), returns home. Under reduced motion the view holds still and
 * the camera cuts instead of easing. dispose() releases every GPU resource
 * and listener.
 *
 * The way down (src/waydown) borrows the scene for its first stop: lookInto()
 * moves the camera in on one part and holds it there at a given scale, in a
 * picture that may take only part of the canvas, and rest() stops the
 * drawing while another picture has the screen. Letting go returns the view
 * to the journey's.
 *
 * The loop runs on every frame the browser offers, but it draws a frame only
 * when the picture would not be the one already on the canvas: picture.ts
 * says why, and pictureState() lists what the picture is drawn from.
 *
 * The canvas's box says where the camera is, for a stylesheet or a check to
 * read (data-view): at the home view, moving to another, held by the way
 * down, or free, which is wherever the reader or a selection has left it.
 *
 * Each part's glass look and draw order come from bodyLook.ts; the camera
 * arithmetic is in cameraMath.ts. With onStats set, it reports frame rate,
 * frames drawn, draw calls and triangles twice a second, and it always sets
 * the User Timing marks in timing.ts.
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
import { type Glass, HUES, drawOrder, glassMaterial, glowMesh, glowShows, partLook } from './bodyLook';
import type { Journey } from '../journey/journey';
import type { JourneyPath } from '../journey/path';
import { JourneyPlayer, type JourneyState } from '../journey/player';
import { accentsOf, journeySteps } from '../journey/steps';
import {
  type Orbit,
  type Shift,
  approach,
  easeInOutCubic,
  fitDistance,
  lerpOrbit,
  listOrder,
  rotateSpeedFor,
  tapSlop,
  viewWithin,
} from './cameraMath';
import { type PartKind, loadHeroBody } from './heroBody';
import { Picture } from './picture';
import { type RouteLine, buildRouteLine } from './routeLine';
import { FrameMeter, type FrameWindow, MARKS } from './timing';

export type Backend = 'webgpu' | 'webgl2';

export type { JourneyState };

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
  /** Of the frame last drawn. */
  drawCalls: number;
  triangles: number;
  /** When the first frame with the body in it was drawn, in ms after navigation start; null until then. */
  firstBodyFrameMs: number | null;
}

export interface GlassSceneOptions {
  /** The journey the scene plays: its steps, and the parts that wear the accents of where the drug acts and is cleared. */
  journey: Journey;
  /** The path drawn for that journey through the body: the line, and where the dose travels at each step. */
  path: JourneyPath;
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
  /**
   * Called with how much of its time the step on show has had, from 0 to 1,
   * whenever that changes: each frame while a played step runs, and before
   * onJourney when the step changes. See JourneyPlayer.spent.
   */
  onStepTime?: (spent: number) => void;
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
/** With the pointer resting, re-check what is under it this often (the view may be turning). */
const PICK_INTERVAL_MS = 120;

interface Part {
  id: string;
  label: string;
  kind: PartKind;
  object: Object3D;
  glass: Glass;
  /** True while the part is drawn in front of the parts the view is not about: see partLook(). */
  front: boolean;
  /** The part's shape again, for the glow round it while it is lit: one for each of its meshes, none for a shell. */
  glows: Mesh[];
  /** World-space bounds, after the body is centred. */
  bounds: Box3;
}

/** A view that is not slid across its canvas: every view but one held in part of it. */
const CENTRED: Shift = { x: 0, y: 0 };

interface Tween {
  from: Orbit;
  to: Orbit;
  fromTarget: Vector3;
  toTarget: Vector3;
  fromShift: Shift;
  toShift: Shift;
  /** True while the camera moves in on a held view. Where that ends is read again each frame, since the view asked for may change on the way. */
  toHeld: boolean;
  /** Seconds of the travel shown so far: see stepTween(). */
  spent: number;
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
  /** Which route step is on show and how far the dose has got along it: see JourneyPlayer. */
  private readonly player: JourneyPlayer;
  /** The step's time as last reported to onStepTime, so a resting scene reports nothing. */
  private reportedSpent: number | null = null;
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
  /** Set while the way down holds the view on one part: where it looks, how many metres across, and in which box. See lookInto(). */
  private held: { target: Vector3; span: number; within: HTMLElement | null } | null = null;
  /** How far the view is slid across the canvas, so that what it looks at is in the middle of a held view's box. */
  private shift: Shift = CENTRED;
  private resting = false;
  /** Where the camera was last said to be, on the canvas's box: see sayView(). */
  private view = '';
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
  /** What the frame last drawn took, for the stats overlay. */
  private lastDrawn = { drawCalls: 0, triangles: 0 };
  private readonly meter = new FrameMeter();
  /** What is on the canvas, so that a frame that would change nothing is not drawn: see picture.ts. */
  private readonly picture = new Picture();
  /** The list pictureState() fills, kept so that a frame makes no new one. */
  private readonly state: number[] = [];

  /** Builds the scene and waits for the GPU backend. Rejects if neither WebGPU nor WebGL 2 is available. */
  static async create(host: HTMLElement, options: GlassSceneOptions): Promise<GlassScene> {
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
    this.player = new JourneyPlayer(
      journeySteps(options.journey, options.path),
      () => this.reducedMotion,
      (state) => {
        this.applyJourney();
        // First, so the step bar never shows the new step with the old step's time.
        this.reportStepTime();
        this.options.onJourney?.(state);
      },
    );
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
    const part = id === null ? undefined : this.partOf(id);
    if (id === null && this.selected === null && (this.atHome || this.tween)) return; // already home, or going there
    this.selected = id;
    if (part) {
      // Looking at one organ and following the dose are two different things to watch.
      if (this.player.playing) this.player.pause();
      this.atHome = false;
      this.frameBox(part.bounds);
    } else {
      this.goHome(false);
    }
    this.options.onSelect?.(id);
  }

  /**
   * Start or resume the journey. Does nothing once it has ended
   * (restartJourney() goes back to the top) or where the browser asks for
   * reduced motion, where the journey is stepped by hand instead.
   */
  playJourney(): void {
    this.player.play();
  }

  pauseJourney(): void {
    this.player.pause();
  }

  /**
   * Show a route step by hand, by its number in the journey's data file. The dose
   * travels that step's stretch once and rests; a playing journey stops.
   */
  goToStep(step: number): void {
    this.player.goTo(step);
  }

  /** Back to the first step, playing unless the browser asks for reduced motion. */
  restartJourney(): void {
    this.player.restart();
  }

  /**
   * Hold the view on one part, seen from the front, with `span` metres across
   * the shorter side of the picture at the part's middle; or let it go
   * (null), which returns to the home view.
   *
   * The picture is the whole canvas unless `within` names a box on the page
   * that lies over part of it: the part is then held in the middle of that
   * box, at that box's scale, and the canvas keeps its size. The box is read
   * when the view is asked for, so ask again when the box changes. With
   * `ease` the camera travels to the first view asked for, and back home
   * when the view is let go, as it does to a selected organ. Otherwise it
   * cuts, as it always does where the browser asks for reduced motion.
   * `arrived` is told once the camera is there: at the end of its travel,
   * or at once where it cuts. It is told once, for the first view asked for,
   * and never if the view is let go on the way. A caller with heavy work to
   * start can wait for it: work begun while the camera travels shows as a
   * stutter in the travel.
   *
   * While the view is held the camera is the caller's: nothing turns, no
   * part answers the pointer, and each new span is shown at once. The part
   * is lit by the step on show, as on the journey, so show that step first.
   */
  lookInto(id: string | null, span = 0, { within, ease = false, arrived }: { within?: HTMLElement; ease?: boolean; arrived?: () => void } = {}): void {
    if (this.disposed) return;
    if (id === null) {
      if (!this.held) return;
      this.held = null;
      this.goHome(!ease);
      return;
    }
    const part = this.partOf(id);
    if (!(span > 0)) throw new Error('a view needs a span');
    const arriving = this.held === null;
    this.held = { target: part.bounds.getCenter(new Vector3()), span, within: within ?? null };
    this.atHome = false;
    if (this.tween?.toHeld) return; // on its way in: the camera ends wherever the view now asked for is
    const { orbit, shift } = this.heldView(this.held);
    if (arriving && ease && !this.resting) {
      // It travels, and says so when it is there. Under reduced motion it cuts instead, and says so at once.
      this.moveCamera(this.held.target, orbit, false, () => arrived?.(), shift, true);
    } else if (!this.tween) {
      this.placeCamera(this.held.target, orbit, shift);
      if (arriving) arrived?.();
    }
    // A camera that has cut is the reader's to turn, by moveCamera()'s lights. A held view is not.
    if (!this.tween) this.controls.enabled = false;
    this.sayView();
  }

  /** How big a part is in the model: its width, height and depth in metres. */
  partSize(id: string): { x: number; y: number; z: number } {
    const { x, y, z } = this.partOf(id).bounds.getSize(new Vector3());
    return { x, y, z };
  }

  /** Stop drawing while something else has the screen (true), or start again (false). Nothing is released. */
  rest(on: boolean): void {
    if (this.disposed || on === this.resting) return;
    this.resting = on;
    this.lastTime = null;
    void this.renderer.setAnimationLoop(on ? null : (time) => this.frame(time));
  }

  /** Light a part from outside the canvas (the organ list), or stop (null). */
  highlight(id: string | null): void {
    if (id !== null) this.partOf(id);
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
    disposeTree(this.scene); // the body, and the route line that hangs off it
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
        if (this.pressed.size > 1 || (start && movedFrom(start, event) >= tapSlop(event.pointerType))) {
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
    // A page that comes back into view is drawn once whether or not anything changed. It is one frame, and it means
    // the picture does not rest on every browser keeping a hidden page's canvas as it was.
    document.addEventListener(
      'visibilitychange',
      () => {
        if (!document.hidden) this.picture.spoil();
      },
      { signal },
    );
    const release = (event: PointerEvent) => {
      this.pressed.delete(event.pointerId);
      const start = this.pressStart;
      this.pressStart = null;
      canvas.style.cursor = this.pointerHover ? 'pointer' : 'grab';
      if (event.type !== 'pointerup' || !start || this.held) return;
      if (movedFrom(start, event) >= tapSlop(event.pointerType)) {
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
    const accents = accentsOf(this.options.journey);
    for (const { id, label, kind, object } of body.parts) {
      const glass = glassMaterial(id, kind, accents[id]);
      const part: Part = { id, label, kind, object, glass, front: false, glows: [], bounds: new Box3() };
      part.bounds.setFromObject(object);
      const meshes: Mesh[] = [];
      object.traverse((child) => {
        if (child instanceof Mesh) {
          (child.material as Material).dispose(); // GLTFLoader's default material
          child.material = glass.material;
          this.partOfMesh.set(child, part);
          meshes.push(child);
        }
      });
      if (glass.glow) {
        for (const mesh of meshes) part.glows.push(glowMesh(mesh, glass.glow));
      }
      drawInOrder(part);
      this.parts.set(id, part);
      if (kind !== 'shell') this.pickable.push(object);
      if (kind === 'organ') this.torso.union(part.bounds);
    }
    this.torso.expandByVector(new Vector3(0, TORSO_PAD, 0));
    this.route = buildRouteLine(this.options.path);
    body.root.add(this.route.object); // the path is in the body's own coordinates
    this.scene.add(body.root);
    this.player.restart();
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
    this.controls.rotateSpeed = rotateSpeedFor(height); // a swipe turns the body no further on a phone's short stage
    // At home the torso stays framed as the stage changes shape. A held view is its caller's to ask for again: see lookInto().
    if (this.atHome && !this.tween) {
      const orbit = this.currentOrbit();
      this.placeCamera(this.torso.getCenter(new Vector3()), { ...orbit, radius: this.homeRadius() });
    }
    this.renderer.setSize(width, height, false); // false: leave the CSS size to the stage
    this.picture.spoil(); // a canvas that is given a size is cleared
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

  private moveCamera(target: Vector3, to: Orbit, cut: boolean, done: () => void = () => {}, shift: Shift = CENTRED, toHeld = false): void {
    // Settle any damping still running, so the ease starts from where the camera really is.
    const damping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = damping;

    if (cut || this.reducedMotion) {
      this.tween = null;
      this.controls.enabled = true;
      this.placeCamera(target, to, shift);
      done();
      this.sayView();
      return;
    }
    this.controls.enabled = false;
    this.tween = {
      from: this.currentOrbit(),
      to,
      fromTarget: this.controls.target.clone(),
      toTarget: target.clone(),
      fromShift: this.shift,
      toShift: shift,
      toHeld,
      spent: 0,
      done,
    };
    this.sayView();
  }

  /** Say on the canvas's box where the camera is. A scene at rest draws no frame, so this is also called where the answer changes. */
  private sayView(): void {
    const view = this.tween ? 'moving' : this.held ? 'held' : this.atHome ? 'home' : 'free';
    if (view === this.view) return;
    this.view = view;
    this.host.dataset.view = view;
  }

  /**
   * Where a held view puts the camera: in front of its part, as far back as
   * its span needs in its box, with the view slid so that the part is in the
   * box's middle. Measured on the page each time it is asked for.
   */
  private heldView({ span, within }: NonNullable<GlassScene['held']>): { orbit: Orbit; shift: Shift } {
    const canvas = this.host.getBoundingClientRect();
    const box = within?.getBoundingClientRect();
    const { distance, shift } = viewWithin(span, FOV_DEG, canvas, box && box.width > 0 && box.height > 0 ? box : canvas);
    return { orbit: { radius: distance, phi: HOME_PHI, theta: 0 }, shift };
  }

  /** A part by its id, which has to be one of the hero body's. */
  private partOf(id: string) {
    const part = this.parts.get(id);
    if (!part) throw new Error(`no part "${id}" in the hero body`);
    return part;
  }

  private currentOrbit(): Orbit {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const { radius, phi, theta } = new Spherical().setFromVector3(offset);
    return { radius, phi, theta };
  }

  private placeCamera(target: Vector3, orbit: Orbit, shift: Shift = CENTRED): void {
    this.controls.target.copy(target);
    const offset = new Vector3().setFromSphericalCoords(orbit.radius, orbit.phi, orbit.theta);
    this.camera.position.copy(target).add(offset);
    this.camera.lookAt(target);
    this.zoomLift = this.liftFor(orbit.radius); // already part of `target`
    this.slideView(shift);
  }

  /** Slide the camera's view across the canvas, so that what it looks at is drawn `shift` from the canvas's middle. */
  private slideView(shift: Shift): void {
    this.shift = shift;
    if (shift.x === 0 && shift.y === 0) {
      if (this.camera.view?.enabled) this.camera.clearViewOffset();
      return;
    }
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    // The canvas shows the part of a same-sized picture that starts this far from its corner: the other way from the shift.
    this.camera.setViewOffset(width, height, -shift.x, -shift.y, width, height);
  }

  /**
   * Move the camera one frame further along its travel. The travel is counted
   * in what has been drawn: each frame adds the time since the last one, and
   * never more than a tenth of a second. Counted by the clock alone, a page
   * that is busy for a second as the travel begins (shutting the molecule
   * viewer down does that where graphics are drawn in software) would have
   * spent all of it before one frame of it was shown.
   */
  private stepTween(tween: Tween, dt: number): void {
    if (tween.toHeld && this.held) {
      const { orbit, shift } = this.heldView(this.held);
      Object.assign(tween, { to: orbit, toTarget: this.held.target, toShift: shift });
    }
    const t = Math.min(1, tween.spent / EASE_SECONDS);
    tween.spent += dt;
    const eased = easeInOutCubic(t);
    const target = tween.fromTarget.clone().lerp(tween.toTarget, eased);
    const shift = { x: tween.fromShift.x + (tween.toShift.x - tween.fromShift.x) * eased, y: tween.fromShift.y + (tween.toShift.y - tween.fromShift.y) * eased };
    this.placeCamera(target, lerpOrbit(tween.from, tween.to, eased), t < 1 ? shift : tween.toShift);
    if (t < 1) return;
    this.tween = null;
    this.controls.enabled = !tween.toHeld; // a held view is not the reader's to turn
    tween.done();
  }

  /** Put the dose and the lit part of the line where the step on show says. */
  private applyJourney(): void {
    if (!this.route) return;
    const { step, through } = this.player;
    const path = this.route.paths.get(step.pathId);
    if (!path) throw new Error(`step ${step.step} travels "${step.pathId}", which the route does not have`);
    const from = path.fractions[step.first];
    const fraction = from + (path.fractions[step.last] - from) * through;
    for (const [id, other] of this.route.paths) {
      other.progress.value = id === step.pathId ? fraction : this.player.travelled(id) ? 1 : 0;
    }
    this.route.showDose(step.pathId, fraction);
  }

  private reportStepTime(): void {
    const { spent } = this.player;
    if (spent === this.reportedSpent) return;
    this.reportedSpent = spent;
    this.options.onStepTime?.(spent);
  }

  /** The organ or vessel under a point on the canvas, if any. */
  private partAt(coords: Vector2): Part | undefined {
    // The camera as it is now, which may not be as it was last drawn. A drag moves it on the pointer's own event,
    // and until a frame is drawn its matrix has the new place and the old direction: a finger that rolls a little
    // and lifts before the next frame would find nothing under it.
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(coords, this.camera);
    const [hit] = this.raycaster.intersectObjects(this.pickable, true);
    return hit ? this.partOfMesh.get(hit.object) : undefined;
  }

  private updateHover(time: number): void {
    let hover = this.pointerHover;
    if (!this.pointer || this.pressed.size > 0 || this.held) {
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

  /** Ease each part's highlight, fade and accent toward where partLook() puts them, and draw it in front if it says so. */
  private updateLooks(dt: number): void {
    const view = {
      selected: this.selected,
      hover: this.listHover ?? this.pointerHover,
      stepParts: this.player.step.parts,
      journeyOver: this.player.over,
    };
    for (const part of this.parts.values()) {
      const { highlight, fade, mark, front } = partLook(part, view);
      const { glass } = part;
      if (front !== part.front) {
        part.front = front;
        drawInOrder(part);
      }
      if (this.reducedMotion) {
        glass.highlight.value = highlight;
        glass.fade.value = fade;
        glass.mark.value = mark;
      } else {
        glass.highlight.value = approach(glass.highlight.value, highlight, dt, LOOK_SECONDS);
        glass.fade.value = approach(glass.fade.value, fade, dt, LOOK_SECONDS);
        glass.mark.value = approach(glass.mark.value, mark, dt, LOOK_SECONDS);
      }
      // The glow is drawn only while there is light for it to show. (It follows the highlight, which pictureState() lists.)
      const lit = glowShows(glass.highlight.value);
      for (const glow of part.glows) glow.visible = lit;
    }
  }

  private frame(time: number): void {
    const dt = this.lastTime === null ? 0 : Math.min((time - this.lastTime) / 1000, 0.1);
    this.lastTime = time;
    if (this.tween) {
      this.stepTween(this.tween, dt);
    } else if (!this.held) {
      // (A held view needs nothing here: the camera is already where lookInto() put it.)
      this.controls.enableDamping = !this.reducedMotion;
      // The slow turn waits for the journey to be over: before that it would carry the dose out of view.
      this.controls.autoRotate = this.atHome && this.selected === null && this.player.over && !this.reducedMotion;
      this.controls.update(dt);
      this.applyZoomLift();
    }
    if (this.player.tick(time)) this.applyJourney();
    this.reportStepTime();
    this.updateHover(time);
    this.updateLooks(dt);
    const drawn = this.picture.needsDrawing(this.pictureState());
    if (drawn) this.renderer.render(this.scene, this.camera);
    this.sayView();
    this.measure(time, drawn);
  }

  /**
   * The numbers the picture is drawn from: where the camera is, which way it
   * looks and how it projects (its shape and any slide across the canvas);
   * each part's light, fade, accent and place in the draw order; how far the
   * dose has gone along each path, and where the dose is.
   *
   * Whatever else comes to change the picture has to be listed here too. A
   * change that is not listed is not drawn until something listed moves.
   */
  private pictureState(): readonly number[] {
    const { state } = this;
    const { position, quaternion, projectionMatrix } = this.camera;
    state.length = 0;
    state.push(position.x, position.y, position.z, quaternion.x, quaternion.y, quaternion.z, quaternion.w, ...projectionMatrix.elements);
    for (const { glass, front } of this.parts.values()) {
      state.push(glass.highlight.value, glass.fade.value, glass.mark.value, front ? 1 : 0);
    }
    if (this.route) {
      for (const path of this.route.paths.values()) state.push(path.progress.value);
      const { dose } = this.route;
      state.push(dose.visible ? 1 : 0, dose.position.x, dose.position.y, dose.position.z);
    }
    return state;
  }

  private measure(time: number, drawn: boolean): void {
    if (drawn && this.bodyInScene && this.firstBodyFrameMs === null) {
      this.firstBodyFrameMs = performance.mark(MARKS.firstBodyFrame).startTime;
    }
    const { onStats } = this.options;
    if (!onStats) return;
    if (drawn) {
      // The renderer starts its counts again with every frame, drawn or not, so they are kept from the frame that was.
      const { drawCalls, triangles } = this.renderer.info.render;
      this.lastDrawn = { drawCalls, triangles };
    }
    const frames = this.meter.tick(time, drawn);
    if (frames) onStats({ ...frames, ...this.lastDrawn, firstBodyFrameMs: this.firstBodyFrameMs });
  }
}

/** How far a pointer has moved from where it was pressed, in CSS pixels. */
function movedFrom(start: { x: number; y: number }, event: PointerEvent): number {
  return Math.hypot(event.clientX - start.x, event.clientY - start.y);
}

function cssHex(hex: number | undefined): string {
  if (hex === undefined) throw new Error('part has no hue');
  return `#${hex.toString(16).padStart(6, '0')}`;
}

/**
 * Give a part's meshes their place in the fixed draw order, in front or not.
 * The glow round it is drawn straight after the part itself, before any
 * other part: left to the renderer, two meshes at one place would be sorted
 * by which was made first.
 */
function drawInOrder(part: Part): void {
  const order = drawOrder(part.id, part.front);
  part.object.traverse((child) => (child.renderOrder = order));
  for (const glow of part.glows) glow.renderOrder = order + 0.5;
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
