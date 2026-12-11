import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Group, Mesh, Object3D } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import heroBodyFile from './hero-body.json';
import { collectParts, HERO_BODY_URL, parseHeroBody } from './heroBody';

const repoRoot = resolve(__dirname, '../..');
const partsList = JSON.parse(readFileSync(resolve(repoRoot, 'pipeline/anatomy_parts.json'), 'utf8')) as {
  groups: { id: string; label: string; kind: string }[];
};

function committedGlb(): ArrayBuffer {
  const bytes = readFileSync(resolve(repoRoot, 'public', HERO_BODY_URL.replace(/^\//, '')));
  // Copy into this realm's ArrayBuffer: GLTFLoader checks `instanceof ArrayBuffer`,
  // and Node's Buffer memory comes from a different realm under jsdom.
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

describe('hero body', () => {
  it('is served from a content-hashed file under /anatomy/', () => {
    expect(HERO_BODY_URL).toBe(`/anatomy/hero-body.${heroBodyFile.sha256.slice(0, 10)}.glb`);
    expect(committedGlb().byteLength).toBe(heroBodyFile.bytes);
  });

  it('decodes the committed GLB into one part per group in the parts list', async () => {
    const body = await parseHeroBody(committedGlb());

    expect(body.parts.map(({ id, label, kind }) => ({ id, label, kind }))).toEqual(partsList.groups.map(({ id, label, kind }) => ({ id, label, kind })));
    for (const part of body.parts) {
      const meshes: Mesh[] = [];
      part.object.traverse((object) => {
        if (object instanceof Mesh) meshes.push(object);
      });
      expect(meshes, part.id).toHaveLength(1);
      expect(meshes[0].geometry.index?.count ?? 0, part.id).toBeGreaterThan(0);
    }
    // Metres, Y up: a standing adult, feet at 0.
    expect(body.bounds.min.y).toBeCloseTo(0, 2);
    expect(body.bounds.max.y).toBeCloseTo(1.72, 1);
  });

  it('rejects a node without a label or kind', () => {
    const root = new Group();
    const node = new Object3D();
    node.name = 'liver';
    node.userData = { label: 'Liver' };
    root.add(node);
    expect(() => collectParts(root)).toThrow('node "liver" has no label or kind');
  });
});
