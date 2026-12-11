/**
 * How each part of the hero body looks: a placeholder hue, a glass material
 * by kind, and a fixed draw order.
 *
 * Hues come from the lavender and gold families plus neutrals. Coral and
 * teal are kept free: from Step 2 they mark a drug's site of action (coral)
 * and its site of clearance (teal).
 *
 * Every layer is transparent with depth writes off, so the draw order alone
 * decides how layers blend. A fixed order per part (shells behind, organs
 * from back to front, vessels, then the skin) means nothing re-sorts as the
 * camera turns, so nothing flickers.
 */

import { MeshPhysicalNodeMaterial } from 'three/webgpu';
import { color, float, mix, normalView, positionViewDirection } from 'three/tsl';
import type { PartKind } from './heroBody';

/** Accents kept free for Step 2; keep in step with --coral and --teal in index.css. */
export const RESERVED = { coral: 0xff7a6b, teal: 0x2dd4bf } as const;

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
  stomach: 0xf7dc94, // pale gold
  pancreas: 0xeee3c6, // ivory
  small_intestine: 0xdcc79c, // sand
  large_intestine: 0xd9a441, // amber
  // Vessels: one cool neutral for the portal route and the liver's outflow
  hepatic_portal_vein: 0xc9d3e0,
  superior_mesenteric_vein: 0xc9d3e0,
  splenic_vein: 0xc9d3e0,
  hepatic_vein: 0xc9d3e0,
  inferior_vena_cava: 0xc9d3e0,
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
  'stomach',
  'large_intestine',
  'small_intestine',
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

/** A Fresnel glass material: nearly clear facing the camera, bright at the rim. */
export function glassMaterial(id: string, kind: PartKind): MeshPhysicalNodeMaterial {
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
  material.opacityNode = mix(float(settings.face), float(settings.rim), fresnel);
  material.emissiveNode = color(hue).mul(fresnel.mul(settings.glow));
  return material;
}

/** The fixed renderOrder for a part. */
export function drawOrder(id: string): number {
  const index = DRAW_ORDER.indexOf(id);
  if (index < 0) throw new Error(`no draw order for part "${id}"`);
  return index;
}
