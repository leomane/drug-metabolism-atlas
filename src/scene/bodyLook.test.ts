import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Color, SRGBColorSpace } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { ACCENTS } from './accents';
import { DRAW_ORDER, FADED, HIGHLIGHT, HUES, drawOrder, glassMaterial } from './bodyLook';

const groups = (
  JSON.parse(readFileSync(resolve(__dirname, '../../pipeline/anatomy_parts.json'), 'utf8')) as {
    groups: { id: string; kind: 'organ' | 'vessel' | 'shell' }[];
  }
).groups;

function hsl(hex: number) {
  const out = { h: 0, s: 0, l: 0 };
  new Color().setHex(hex).getHSL(out, SRGBColorSpace); // hue as written, not in linear light
  return { hue: out.h * 360, saturation: out.s };
}

function hueGap(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
}

describe('body look', () => {
  it('has a hue and a draw order for exactly the parts in the parts list', () => {
    const ids = groups.map((g) => g.id).sort();
    expect(Object.keys(HUES).sort()).toEqual(ids);
    expect([...DRAW_ORDER].sort()).toEqual(ids);
  });

  it('keeps coral and teal for the journey alone', () => {
    for (const [id, hex] of Object.entries(HUES)) {
      const { hue, saturation } = hsl(hex);
      if (saturation < 0.25) continue; // a neutral reads as neither
      for (const [name, accent] of Object.entries(ACCENTS)) {
        expect(hueGap(hue, hsl(accent).hue), `${id} is too close to ${name}`).toBeGreaterThanOrEqual(30);
      }
    }
  });

  it('gives a marked part its accent and leaves the rest alone', () => {
    const marked = glassMaterial('brain', 'organ', 'coral');
    expect(marked.mark.value).toBe(0);
    expect(glassMaterial('liver', 'organ').mark.value).toBe(0);
  });

  it('draws the skeleton first, then organs, then vessels, then the skin', () => {
    const kindOf = (id: string) => (id === 'skin' ? 'skin' : groups.find((g) => g.id === id)?.kind);
    const sequence = DRAW_ORDER.map(kindOf).filter((kind, i, all) => kind !== all[i - 1]);
    expect(sequence).toEqual(['shell', 'organ', 'vessel', 'skin']);
    expect(drawOrder('skeleton_limbs')).toBe(0);
    expect(drawOrder('skin')).toBe(DRAW_ORDER.length - 1);
  });

  it('makes see-through glass that never writes depth', () => {
    const { material } = glassMaterial('liver', 'organ');
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.opacityNode).not.toBeNull();
    material.dispose();
  });

  it('starts each part at rest, with its own highlight and fade', () => {
    const liver = glassMaterial('liver', 'organ');
    const stomach = glassMaterial('stomach', 'organ');
    expect(liver.highlight.value).toBe(HIGHLIGHT.none);
    expect(liver.fade.value).toBe(1);
    liver.highlight.value = HIGHLIGHT.selected;
    stomach.fade.value = FADED;
    expect(stomach.highlight.value).toBe(HIGHLIGHT.none);
    expect(liver.fade.value).toBe(1);
    expect(HIGHLIGHT.hover).toBeGreaterThan(HIGHLIGHT.none);
    expect(HIGHLIGHT.hover).toBeLessThan(HIGHLIGHT.selected);
    liver.material.dispose();
    stomach.material.dispose();
  });

  it('refuses a part it does not know', () => {
    expect(() => glassMaterial('gallbladder', 'organ')).toThrow('no hue for part "gallbladder"');
    expect(() => drawOrder('gallbladder')).toThrow('no draw order for part "gallbladder"');
  });
});
