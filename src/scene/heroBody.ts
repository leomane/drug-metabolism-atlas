/**
 * The hero body: one GLB built by pipeline/build_anatomy.py from
 * BodyParts3D meshes (CC BY 4.0). It is quantised and meshopt-compressed,
 * with one named node per organ, vessel and shell. Each node's glTF extras
 * carry its on-screen label and its kind.
 *
 * The file name holds the start of its SHA-256, so it is cached for a year;
 * hero-body.json (written by the build) says which file is current.
 */

import { Box3, type Object3D } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import heroBodyFile from './hero-body.json';

export const HERO_BODY_URL = heroBodyFile.url;

export type PartKind = 'organ' | 'vessel' | 'shell';
const KINDS: readonly string[] = ['organ', 'vessel', 'shell'] satisfies PartKind[];

export interface BodyPart {
  /** Group id from pipeline/anatomy_parts.json, e.g. "liver" or "hepatic_portal_vein". */
  id: string;
  label: string;
  kind: PartKind;
  object: Object3D;
}

export interface HeroBody {
  root: Object3D;
  parts: BodyPart[];
  /** World-space bounds in metres, Y up. */
  bounds: Box3;
}

/** The named parts under a loaded hero-body scene. Throws if a node lacks its label or kind. */
export function collectParts(root: Object3D): BodyPart[] {
  return root.children.map((node) => {
    const { label, kind } = node.userData as { label?: unknown; kind?: unknown };
    if (!node.name || typeof label !== 'string' || typeof kind !== 'string' || !KINDS.includes(kind)) {
      throw new Error(`hero body: node "${node.name}" has no label or kind`);
    }
    return { id: node.name, label, kind: kind as PartKind, object: node };
  });
}

function loader(): GLTFLoader {
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
}

function toHeroBody(root: Object3D): HeroBody {
  const parts = collectParts(root);
  root.updateMatrixWorld(true);
  return { root, parts, bounds: new Box3().setFromObject(root) };
}

/** Fetch and decode the hero body. `onProgress` gets the share loaded, 0 to 1. */
export async function loadHeroBody(onProgress?: (share: number) => void): Promise<HeroBody> {
  const gltf = await loader().loadAsync(HERO_BODY_URL, (event) => {
    onProgress?.(Math.min(1, event.loaded / heroBodyFile.bytes));
  });
  return toHeroBody(gltf.scene);
}

/** Decode a hero-body GLB that is already in memory (used by tests). */
export async function parseHeroBody(data: ArrayBuffer): Promise<HeroBody> {
  const gltf = await loader().parseAsync(data, '');
  return toHeroBody(gltf.scene);
}
