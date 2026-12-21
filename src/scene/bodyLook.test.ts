import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BackSide, BoxGeometry, Color, Mesh, NormalBlending, Raycaster, SRGBColorSpace, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { ACCENTS } from './accents';
import { AFTER_PARTS, DRAW_ORDER, FADED, GLOW, HIGHLIGHT, HUES, JOURNEY_FADE, LIFT, type View, drawOrder, glassMaterial, glowMesh, glowShows, partLook } from './bodyLook';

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

  it('starts every part in its own hue, whether or not it has an accent to take', () => {
    expect(glassMaterial('brain', 'organ', 'coral').mark.value).toBe(0);
    expect(glassMaterial('liver', 'organ').mark.value).toBe(0);
  });

  it('keeps the accents the canvas wears in step with the ones the page wears', () => {
    const css = readFileSync(resolve(__dirname, '../index.css'), 'utf8');
    for (const [name, hex] of Object.entries(ACCENTS)) {
      expect(css, name).toContain(`--${name}: #${hex.toString(16).padStart(6, '0')};`);
    }
  });

  it('draws the skeleton first, then organs, then vessels, then the skin', () => {
    const kindOf = (id: string) => (id === 'skin' ? 'skin' : groups.find((g) => g.id === id)?.kind);
    const sequence = DRAW_ORDER.map(kindOf).filter((kind, i, all) => kind !== all[i - 1]);
    expect(sequence).toEqual(['shell', 'organ', 'vessel', 'skin']);
    expect(drawOrder('skeleton_limbs')).toBe(0);
    expect(drawOrder('skin')).toBe(DRAW_ORDER.length - 1);
  });

  it('draws a part brought to the front after every part that is not, and the route line after them all', () => {
    // The kidneys are drawn first of the organs, behind the gut; in front, they come after even the skin.
    expect(drawOrder('kidney', true)).toBeGreaterThan(drawOrder('skin'));
    // Two parts in front keep their own order, so they never re-sort as the camera turns.
    expect(drawOrder('aorta', true) - drawOrder('kidney', true)).toBe(drawOrder('aorta') - drawOrder('kidney'));
    for (const id of DRAW_ORDER) expect(AFTER_PARTS).toBeGreaterThan(drawOrder(id, true));
  });

  it('makes see-through glass that never writes depth', () => {
    const { material } = glassMaterial('liver', 'organ');
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.opacityNode).not.toBeNull();
    material.dispose();
  });

  it('gives every organ and vessel a glow to wear while it is lit, and the skeleton and the skin none', () => {
    for (const { id, kind } of groups) {
      const { material, glow } = glassMaterial(id, kind);
      if (kind === 'shell') {
        expect(glow, id).toBeNull();
      } else {
        // The part's shape again, a little larger and seen from behind. Like the glass it is see-through and writes no depth.
        expect(glow!.name, id).toBe(`${id} glow`);
        expect(glow!.side, id).toBe(BackSide);
        expect(glow!.transparent, id).toBe(true);
        expect(glow!.depthWrite, id).toBe(false);
        expect(glow!.positionNode, id).not.toBeNull();
        expect(glow!.opacityNode, id).not.toBeNull();
        // Laid on like paint, not added like light: layers of it over a folded organ settle on its colour and go no brighter.
        expect(glow!.blending, id).toBe(NormalBlending);
        glow!.dispose();
      }
      material.dispose();
    }
  });

  it('keeps the glow soft: a centimetre or so round an organ, less round a vessel, and faint', () => {
    // The kidney is about 5 cm across and the portal vein about 1: the glow is a fringe on either, not a second organ.
    expect(GLOW.reach.organ).toBeGreaterThan(0.005);
    expect(GLOW.reach.organ).toBeLessThanOrEqual(0.015);
    expect(GLOW.reach.vessel).toBeLessThan(GLOW.reach.organ / 2);
    expect(GLOW.strength).toBeGreaterThan(0);
    expect(GLOW.strength).toBeLessThan(0.1);
    // The lit glass itself stays glass: mostly see-through where it faces the camera.
    expect(LIFT.face).toBeLessThanOrEqual(0.3);
    expect(LIFT.fill).toBeLessThanOrEqual(0.5);
  });

  it('draws the glow only while the part has light for it to show', () => {
    expect(glowShows(HIGHLIGHT.none)).toBe(false);
    expect(glowShows(HIGHLIGHT.hover)).toBe(true);
    expect(glowShows(HIGHLIGHT.step)).toBe(true);
    // On the way out it is drawn until it is too faint to see, and not for ever after.
    expect(glowShows(0.01)).toBe(true);
    expect(glowShows(0.001)).toBe(false);
  });

  it('hangs the glow on the mesh it repeats, unseen until the part is lit, where a pointer never finds it', () => {
    const { material, glow } = glassMaterial('liver', 'organ');
    const liver = new Mesh(new BoxGeometry(1, 1, 1), material);
    const worn = glowMesh(liver, glow!);
    expect(worn.geometry).toBe(liver.geometry);
    expect(worn.material).toBe(glow);
    expect(worn.parent).toBe(liver);
    expect(worn.visible).toBe(false);
    // A pointer's ray goes through the part and out of the far side, where the glow shows its back. Only the part is found,
    // lit or not: a glow that could be picked would hide whatever lies behind its rim.
    const pointer = new Raycaster(new Vector3(0, 0, 5), new Vector3(0, 0, -1));
    for (const lit of [false, true]) {
      worn.visible = lit;
      const found = pointer.intersectObject(liver, true);
      expect(found.length).toBeGreaterThan(0);
      expect(found.every((hit) => hit.object === liver)).toBe(true);
    }
    liver.geometry.dispose();
    material.dispose();
    glow!.dispose();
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

describe('what a part looks like, given what the view is about', () => {
  const liver = { id: 'liver', kind: 'organ' } as const;
  const stomach = { id: 'stomach', kind: 'organ' } as const;
  const portal = { id: 'hepatic_portal_vein', kind: 'vessel' } as const;
  const skin = { id: 'skin', kind: 'shell' } as const;
  /** The journey on a step that lights the liver, with nothing picked. */
  const onLiver: View = { selected: null, hover: null, stepParts: ['liver'], journeyOver: false };

  it('lights the parts of the step on show, in their accent and in front, and steps the rest back', () => {
    expect(partLook(liver, onLiver)).toEqual({ highlight: HIGHLIGHT.step, fade: 1, mark: 1, front: true });
    expect(partLook(stomach, onLiver)).toEqual({ highlight: HIGHLIGHT.none, fade: JOURNEY_FADE, mark: 0, front: false });
    expect(partLook(portal, onLiver).fade).toBe(JOURNEY_FADE);
  });

  it('lights a step part as fully as a selected one, and steps the rest back as far', () => {
    // Any less and the lit organ is hard to tell from the ones around it.
    expect(HIGHLIGHT.step).toBe(HIGHLIGHT.selected);
    expect(JOURNEY_FADE).toBeLessThanOrEqual(FADED);
    expect(JOURNEY_FADE).toBeGreaterThan(0.2); // the rest of the body is still there to place the organ in
  });

  it('never fades the skeleton or the skin, which frame the body', () => {
    expect(partLook(skin, onLiver).fade).toBe(1);
    expect(partLook(skin, { ...onLiver, selected: 'stomach' }).fade).toBe(1);
  });

  it('gives the view to a selected part, over the step', () => {
    const picked = { ...onLiver, selected: 'stomach' };
    expect(partLook(stomach, picked)).toEqual({ highlight: HIGHLIGHT.selected, fade: 1, mark: 0, front: true });
    // The step's own part stays lit and in its accent, but fades like any other and gives up the front.
    expect(partLook(liver, picked)).toEqual({ highlight: HIGHLIGHT.step, fade: FADED, mark: 1, front: false });
  });

  it('never brings the skeleton or the skin to the front', () => {
    expect(partLook(skin, onLiver).front).toBe(false);
    expect(partLook(skin, { ...onLiver, selected: 'liver' }).front).toBe(false);
  });

  it('lifts a hovered part a little, and never dims a lit one by hovering it', () => {
    expect(partLook(stomach, { ...onLiver, hover: 'stomach' }).highlight).toBe(HIGHLIGHT.hover);
    expect(partLook(liver, { ...onLiver, hover: 'liver' }).highlight).toBe(HIGHLIGHT.step);
    expect(partLook(liver, { ...onLiver, selected: 'liver' }).highlight).toBe(HIGHLIGHT.selected);
  });

  it('brings the whole body back once a played journey is over, with its last parts still marked', () => {
    const over = { ...onLiver, journeyOver: true };
    expect(partLook(stomach, over).fade).toBe(1);
    expect(partLook(liver, over)).toEqual({ highlight: HIGHLIGHT.step, fade: 1, mark: 1, front: true });
  });
});
