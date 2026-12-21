/**
 * How each part of the hero body looks: a placeholder hue, a glass material
 * by kind, and a fixed draw order.
 *
 * Hues come from the lavender and gold families plus neutrals. Coral and
 * teal are spent only by the journey: a part takes its accent while the
 * journey marks it, coral where the drug acts and teal where the body
 * clears it, and its own hue the rest of the time.
 *
 * Every layer is transparent with depth writes off, so the draw order alone
 * decides how layers blend. A fixed order per part (shells behind, organs
 * from back to front, vessels, then the skin) means nothing re-sorts as the
 * camera turns, so nothing flickers. The parts the view is about are drawn
 * after all the others, in that same order among themselves, so a kidney
 * reads through the gut in front of it.
 *
 * Each material also carries three uniforms the scene drives each frame:
 * `highlight` brightens a part that is hovered, selected or lit by the
 * journey, `fade` dims the parts the view is not about, and `mark` swaps a
 * part to its journey accent. partLook() says where each should be.
 *
 * A lit organ or vessel also has a soft glow around it: see glowMaterial().
 * It reads the same three uniforms, so it comes and goes with the light.
 */

import { BackSide, Mesh, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, type Node } from 'three/webgpu';
import { color, float, mix, modelScale, normalLocal, normalView, positionLocal, positionViewDirection, uniform } from 'three/tsl';
import { ACCENTS, type AccentName } from './accents';
import type { PartKind } from './heroBody';

/** Placeholder hue per part, keyed by group id from pipeline/anatomy_parts.json. */
export const HUES: Record<string, number> = {
  // Organs
  brain: 0xb8a6ff, // lavender
  lung: 0xd4cbff, // pale lavender
  trachea: 0xd4cbff,
  heart: 0x8f7cf0, // deep lavender
  spleen: 0x9a90c8, // lavender grey
  kidney: 0xa595ee, // mid lavender
  liver: 0xf5c451, // gold
  oesophagus: 0xf7dc94, // pale gold, with the stomach it leads to
  stomach: 0xf7dc94, // pale gold
  pancreas: 0xeee3c6, // ivory
  small_intestine: 0xdcc79c, // sand
  large_intestine: 0xd9a441, // amber
  // Vessels: one cool neutral. Arteries and veins look alike on purpose, because
  // the atlas has no red-and-blue colour code to explain and the accents are spoken
  // for. Step 2's moving dose shows which way the drug travels.
  hepatic_portal_vein: 0xc9d3e0,
  superior_mesenteric_vein: 0xc9d3e0,
  splenic_vein: 0xc9d3e0,
  hepatic_vein: 0xc9d3e0,
  inferior_vena_cava: 0xc9d3e0,
  aorta: 0xc9d3e0,
  brachiocephalic_artery: 0xc9d3e0,
  carotid_artery: 0xc9d3e0,
  vertebral_artery: 0xc9d3e0,
  renal_artery: 0xc9d3e0,
  // Shells
  skin: 0xe8ecf1,
  skeleton_axial: 0xe9e2d0, // bone
  skeleton_limbs: 0xe9e2d0,
};

/** Draw order, first to last. Organs run roughly from back to front. */
export const DRAW_ORDER: readonly string[] = [
  'skeleton_limbs',
  'skeleton_axial',
  'kidney',
  'spleen',
  'pancreas',
  'lung',
  'trachea',
  'brain',
  'heart',
  'liver',
  'oesophagus',
  'stomach',
  'large_intestine',
  'small_intestine',
  'aorta',
  'brachiocephalic_artery',
  'carotid_artery',
  'vertebral_artery',
  'renal_artery',
  'inferior_vena_cava',
  'hepatic_vein',
  'splenic_vein',
  'superior_mesenteric_vein',
  'hepatic_portal_vein',
  'skin',
];

interface GlassSettings {
  /** Opacity where the surface faces the camera, and at its rim. */
  face: number;
  rim: number;
  /** How bright the rim glows in the part's own hue. */
  glow: number;
  /** Clear-coat highlights; organs only, as they cost the most to shade. */
  clearcoat: number;
}

const GLASS: Record<PartKind | 'skin', GlassSettings> = {
  organ: { face: 0.12, rim: 0.85, glow: 0.55, clearcoat: 1 },
  vessel: { face: 0.22, rim: 0.9, glow: 0.45, clearcoat: 0 },
  shell: { face: 0.012, rim: 0.2, glow: 0.25, clearcoat: 0 }, // the skeleton: very faint
  skin: { face: 0, rim: 0.16, glow: 0.3, clearcoat: 0 }, // a silhouette glow only
};

/**
 * Highlight levels: a hovered part, one the journey step on show lights, and
 * the selected one. A step lights its parts as fully as a selection does.
 */
export const HIGHLIGHT = { none: 0, hover: 0.55, step: 1, selected: 1 } as const;
/** Strength of the other organs and vessels while one part is selected. */
export const FADED = 0.3;
/**
 * Strength of the organs and vessels a journey step is not about, while that
 * step is on show. As low as a selection takes them: any higher and the brain
 * and the airways, which are dense with edges, draw the eye from a lit gut.
 */
export const JOURNEY_FADE = 0.3;

/** At full highlight: added face opacity, an even glow over the surface, and extra rim glow. */
export const LIFT = { face: 0.25, fill: 0.45, rim: 0.8 } as const;

/**
 * The glow around a lit part. `reach` is how far it stands off the part's
 * surface, in metres: a centimetre or so round an organ, less round a
 * vessel, which is not much wider than that itself. `strength` is its
 * opacity where it is strongest, at full highlight. It is kept low: a
 * folded organ lays many layers of it over one another.
 */
export const GLOW = { reach: { organ: 0.012, vessel: 0.004 }, strength: 0.0375 } as const;
/** Below this highlight the glow is too faint to see, and is not drawn. */
const GLOW_FLOOR = 0.004;

/** A part's material and the uniforms that change its look at run time. */
export interface Glass {
  material: MeshPhysicalNodeMaterial;
  /** 0 at rest, up to 1 when selected: one of the HIGHLIGHT levels. */
  highlight: { value: number };
  /** 1 at full strength; FADED or JOURNEY_FADE while the view is about other parts. */
  fade: { value: number };
  /** 0 for the part's own hue, 1 for its journey accent; 0 for a part with no accent. */
  mark: { value: number };
  /** The glow round the part while it is lit, for a second mesh of the same shape. The skeleton and the skin have none. */
  glow: MeshBasicNodeMaterial | null;
}

/**
 * A Fresnel glass material: nearly clear facing the camera, bright at the rim.
 *
 * `accent` is the hue the part takes while the journey marks it, from
 * ACCENTS. A part with no accent keeps its own hue whatever `mark` says.
 */
export function glassMaterial(id: string, kind: PartKind, accent?: AccentName): Glass {
  const hue = HUES[id];
  if (hue === undefined) throw new Error(`no hue for part "${id}"`);
  const settings = GLASS[id === 'skin' ? 'skin' : kind];
  const facing = normalView.dot(positionViewDirection).clamp(0, 1);
  const fresnel = float(1).sub(facing).pow(2.4);
  const material = new MeshPhysicalNodeMaterial({
    color: hue,
    roughness: 0.2,
    metalness: 0,
    clearcoat: settings.clearcoat,
    clearcoatRoughness: 0.08,
    transparent: true,
    depthWrite: false,
  });
  material.name = id;
  const highlight = uniform(HIGHLIGHT.none);
  const fade = uniform(1);
  const mark = uniform(0);
  const face = float(settings.face).add(highlight.mul(LIFT.face));
  material.opacityNode = mix(face, float(settings.rim), fresnel).mul(fade);
  const glow = fresnel.mul(float(settings.glow).add(highlight.mul(LIFT.rim))).add(highlight.mul(LIFT.fill));
  const shown = accent ? mix(color(hue), color(ACCENTS[accent]), mark) : color(hue);
  material.emissiveNode = shown.mul(glow);
  return { material, highlight, fade, mark, glow: kind === 'shell' ? null : glowMaterial(id, kind, shown, highlight.mul(fade)) };
}

/**
 * The glow round a lit part: the part's own shape again, pushed out along
 * its normals by GLOW.reach and drawn from behind, in the colour the part
 * is showing. It is clear where it faces the camera and clear again at its
 * own outline, and strongest between the two, so what is seen is a soft
 * band that begins at the part's edge and fades away from it.
 *
 * It is laid on like paint, not added like light: where a folded organ puts
 * many layers of it over one another they settle on the part's colour and
 * go no brighter, so the brain's folds and the gut's coils stay readable.
 * Like the glass it writes no depth.
 */
function glowMaterial(id: string, kind: Exclude<PartKind, 'shell'>, shown: Node<'vec3'> | Node<'color'>, lit: Node<'float'>): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: BackSide });
  material.name = `${id} glow`;
  // The model's coordinates are quantised, so a metre in the world is not a unit in the mesh: the node's scale says how many.
  material.positionNode = positionLocal.add(normalLocal.normalize().mul(float(GLOW.reach[kind]).div(modelScale.x)));
  const facing = normalView.dot(positionViewDirection).abs().clamp(0, 1);
  // 0 at the outline and where the skin faces the camera, 1 halfway between.
  const band = facing.mul(float(1).sub(facing)).mul(4).pow(1.5);
  material.colorNode = shown;
  material.opacityNode = lit.mul(GLOW.strength).mul(band);
  return material;
}

/**
 * A mesh to wear a part's glow: the geometry of one of the part's meshes
 * again, hung on that mesh so that it goes where the mesh goes. It is not
 * drawn until the part is lit (see glowShows), and a pointer never finds
 * it: what is picked is the part itself, or whatever lies behind the glow's
 * rim.
 */
export function glowMesh(of: Mesh, glow: MeshBasicNodeMaterial): Mesh {
  const mesh = new Mesh(of.geometry, glow);
  mesh.visible = false;
  mesh.raycast = () => {};
  of.add(mesh);
  return mesh;
}

/** Whether a part's glow is worth drawing at this highlight: not at rest, when it would be drawn for nothing. */
export function glowShows(highlight: number): boolean {
  return highlight > GLOW_FLOOR;
}

/** What the look of every part depends on, beyond the part itself. */
export interface View {
  /** The part the reader picked, which owns the view while it is picked. */
  selected: string | null;
  /** The part under the pointer, or the one focused in the organ list. */
  hover: string | null;
  /** The parts the journey step on show lights up. */
  stepParts: readonly string[];
  /** True once a played journey has run out, when the whole body comes back. */
  journeyOver: boolean;
}

/** Where a part's three uniforms should be, and whether it is drawn in front of the parts the view is not about. */
export interface Look {
  highlight: number;
  fade: number;
  mark: number;
  front: boolean;
}

/**
 * How a part should look, given what the view is about.
 *
 * A part the step on show lights is bright and wears its accent. A selected
 * part owns the view and fades every other organ and vessel; with nothing
 * selected the step does the same until a played journey is over. Whichever
 * parts the view is about are drawn in front. The skeleton and the skin
 * never fade: they are the frame.
 */
export function partLook(part: { id: string; kind: PartKind }, view: View): Look {
  const inStep = view.stepParts.includes(part.id);
  const picked = part.id === view.selected ? HIGHLIGHT.selected : part.id === view.hover ? HIGHLIGHT.hover : HIGHLIGHT.none;
  let fade = 1;
  if (part.kind !== 'shell') {
    if (view.selected !== null) fade = part.id === view.selected ? 1 : FADED;
    else if (!view.journeyOver && !inStep) fade = JOURNEY_FADE;
  }
  return {
    highlight: Math.max(inStep ? HIGHLIGHT.step : HIGHLIGHT.none, picked),
    fade,
    mark: inStep ? 1 : 0,
    front: view.selected === null ? inStep : part.id === view.selected,
  };
}

/**
 * The fixed renderOrder for a part. One brought to the front draws after
 * every part that is not, and the front parts keep their own order among
 * themselves, so two of them never re-sort as the camera turns.
 */
export function drawOrder(id: string, front = false): number {
  const index = DRAW_ORDER.indexOf(id);
  if (index < 0) throw new Error(`no draw order for part "${id}"`);
  return front ? DRAW_ORDER.length + index : index;
}

/** The first renderOrder after every part, in front or not: where the route line draws. */
export const AFTER_PARTS = 2 * DRAW_ORDER.length;
