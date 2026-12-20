import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Box3, Mesh, type TubeGeometry, Vector3 } from 'three/webgpu';
import { beforeAll, describe, expect, it } from 'vitest';
import { HERO_BODY_URL, parseHeroBody } from '../scene/heroBody';
import { AFTER_PARTS } from '../scene/bodyLook';
import { buildRouteLine, curveOf } from '../scene/routeLine';
import { CODEINE, CODEINE_PATH } from './codeine';
import { drawFrom, legFor, type RoutePath, runs } from './path';

const repoRoot = resolve(__dirname, '../..');

/** The committed hero body, in this realm's ArrayBuffer (GLTFLoader checks the type). */
function committedGlb(): ArrayBuffer {
  const bytes = readFileSync(resolve(repoRoot, 'public', HERO_BODY_URL.replace(/^\//, '')));
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function pathNamed(id: string): RoutePath {
  const path = CODEINE_PATH.paths.find((candidate) => candidate.id === id);
  if (!path) throw new Error(`no path "${id}"`);
  return path;
}

const point = (path: RoutePath, index: number) => new Vector3().fromArray(path.points[index]);

/** How far `p` lies from the segment from `a` to `b`. */
function distanceToSegment(p: Vector3, a: Vector3, b: Vector3): number {
  const line = new Vector3().subVectors(b, a);
  const length = line.lengthSq();
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, new Vector3().subVectors(p, a).dot(line) / length));
  return p.distanceTo(a.clone().addScaledVector(line, t));
}

describe('the codeine path', () => {
  it('is made of points with three finite coordinates each', () => {
    for (const path of CODEINE_PATH.paths) {
      expect(path.points.length, path.id).toBeGreaterThan(2);
      for (const value of path.points.flat()) expect(Number.isFinite(value)).toBe(true);
      for (const candidate of path.points) expect(candidate, path.id).toHaveLength(3);
    }
  });

  it('covers every route step once, in the order the dose travels', () => {
    const legs = CODEINE_PATH.paths.flatMap((path) => path.legs);
    expect(legs.map((leg) => leg.step)).toEqual(CODEINE.route.map((step) => step.step));
    for (const leg of legs) {
      const step = CODEINE.route.find((candidate) => candidate.step === leg.step);
      expect(step?.id, `step ${leg.step}`).toBe(leg.id);
    }
  });

  it('forks at the aortic arch, not at the heart', () => {
    const brain = pathNamed('to_brain');
    const kidney = pathNamed('to_kidney');
    expect(brain.branches_from).toBe('trunk');
    expect(kidney.branches_from).toBe('trunk');
    // The two share the stretch from the heart to the arch, so it is drawn once.
    const shared = kidney.shares_start_with;
    expect(shared?.path).toBe('to_brain');
    expect(shared?.points).toBeGreaterThan(4);
    for (let i = 0; i < (shared?.points ?? 0); i += 1) {
      expect(kidney.points[i], `point ${i}`).toEqual(brain.points[i]);
    }
    // They part where the brachiocephalic trunk leaves the arch, above the heart.
    expect(point(kidney, (shared?.points ?? 1) - 1).y).toBeGreaterThan(1.35);
    expect(drawFrom(kidney)).toBe((shared?.points ?? 1) - 1);
    expect(drawFrom(brain)).toBe(0);
  });

  it('says why at every stretch it has to bridge, and nowhere else', () => {
    expect(CODEINE_PATH.bridges.length).toBeGreaterThan(0);
    for (const bridge of CODEINE_PATH.bridges) {
      expect(bridge.why, `${bridge.from} to ${bridge.to}`).toMatch(/\S/);
      const path = pathNamed(bridge.path);
      expect(path.bridged_after, bridge.why).toContain(bridge.after_point);
    }
    const bridged = CODEINE_PATH.paths.flatMap((path) => path.bridged_after.map((after) => `${path.id}:${after}`));
    const explained = CODEINE_PATH.bridges.map((bridge) => `${bridge.path}:${bridge.after_point}`);
    expect(bridged.sort()).toEqual(explained.sort());
  });

  it('bridges the missing stretch of carotid, and calls it that', () => {
    const carotid = CODEINE_PATH.bridges.find((bridge) => bridge.why.includes('carotid'));
    expect(carotid?.gap_mm).toBeGreaterThan(50);
    expect(carotid?.step).toBe(8);
  });

  it('cuts a path into runs that meet, with the bridges ghosted', () => {
    const brain = pathNamed('to_brain');
    const pieces = runs(brain);
    expect(pieces.filter((run) => run.ghost).length).toBe(brain.bridged_after.length);
    expect(pieces[0].points[0]).toEqual(brain.points[0]);
    for (let i = 1; i < pieces.length; i += 1) {
      const before = pieces[i - 1].points;
      expect(pieces[i].points[0], 'runs meet end to end').toEqual(before[before.length - 1]);
    }
    expect(pieces[pieces.length - 1].points.at(-1)).toEqual(brain.points.at(-1));
  });

  it('cuts a shared path at the fork, and marks the stretch an earlier path draws', () => {
    const kidney = pathNamed('to_kidney');
    const fork = drawFrom(kidney);
    const pieces = runs(kidney);
    expect(pieces[0]).toMatchObject({ first: 0, last: fork, shared: true, ghost: false });
    expect(pieces[1].first).toBe(fork);
    expect(pieces.slice(1).some((run) => run.shared)).toBe(false);
    // The dose still travels the shared stretch, so the runs cover the whole path.
    expect(pieces.at(-1)?.last).toBe(kidney.points.length - 1);
    // A path that shares nothing has nothing marked.
    for (const id of ['trunk', 'to_brain']) expect(runs(pathNamed(id)).some((run) => run.shared), id).toBe(false);
  });

  it('knows which stretch of a path belongs to a route step', () => {
    const leg = legFor(pathNamed('trunk'), 1);
    expect(leg?.id).toBe('swallow');
    expect(leg?.first).toBe(0);
    expect(legFor(pathNamed('trunk'), 9)).toBeUndefined();
  });
});

describe('the codeine path against the body it is drawn through', () => {
  let bounds: Box3;
  let partBounds: Map<string, Box3>;

  beforeAll(async () => {
    const body = await parseHeroBody(committedGlb());
    bounds = body.bounds;
    partBounds = new Map(body.parts.map((part) => [part.id, new Box3().setFromObject(part.object)]));
  });

  it('stays inside the body', () => {
    for (const path of CODEINE_PATH.paths) {
      for (const [index, values] of path.points.entries()) {
        expect(bounds.containsPoint(new Vector3().fromArray(values)), `${path.id} point ${index}`).toBe(true);
      }
    }
  });

  it('puts every step inside the parts that step lights up', () => {
    // A step's points must all sit in one of its own parts, give or take the
    // tolerance below: the path crosses tissue between organs, and a vessel's
    // centreline sits inside a bounding box that the quantised GLB rounds out.
    const slack = 0.03;
    for (const path of CODEINE_PATH.paths) {
      for (const leg of path.legs) {
        const step = CODEINE.route.find((candidate) => candidate.step === leg.step);
        const boxes = (step?.parts ?? []).map((id) => {
          const box = partBounds.get(id);
          if (!box) throw new Error(`step ${leg.step} names part "${id}", which the body does not have`);
          return box.clone().expandByScalar(slack);
        });
        const own = path.points
          .slice(leg.first, leg.last + 1)
          .filter((values) => boxes.some((box) => box.containsPoint(new Vector3().fromArray(values))));
        const total = leg.last + 1 - leg.first;
        expect(own.length / total, `step ${leg.step} (${leg.id}) points inside its own parts`).toBeGreaterThan(0.7);
      }
    }
  });

  it('ends the brain leg in the brain and the kidney leg in a kidney', () => {
    const brain = pathNamed('to_brain');
    expect(partBounds.get('brain')?.containsPoint(point(brain, brain.points.length - 1))).toBe(true);
    const kidney = pathNamed('to_kidney');
    expect(partBounds.get('kidney')?.containsPoint(point(kidney, kidney.points.length - 1))).toBe(true);
  });
});

describe('the route line', () => {
  it('draws one tube per run, after every part, and no stretch of the body twice', () => {
    const line = buildRouteLine(CODEINE_PATH);
    const drawn = CODEINE_PATH.paths.flatMap((path) =>
      runs(path)
        .filter((run) => !run.shared)
        .map((run) => ({ path, run })),
    );
    expect(line.meshes).toHaveLength(drawn.length);
    for (const [index, mesh] of line.meshes.entries()) {
      const { path, run } = drawn[index];
      expect(mesh).toBeInstanceOf(Mesh);
      expect(mesh.name).toBe(`route:${path.id}`);
      expect(mesh.renderOrder).toBeGreaterThanOrEqual(AFTER_PARTS); // over every part, a lit one included
      // The tube starts where its run does. A tube's first ring of vertices is
      // centred on its curve's first point, and the ring's last vertex repeats its first.
      const { radialSegments } = (mesh.geometry as TubeGeometry).parameters;
      const positions = mesh.geometry.getAttribute('position');
      const centre = new Vector3();
      for (let i = 0; i < radialSegments; i += 1) centre.add(new Vector3().fromBufferAttribute(positions, i));
      centre.divideScalar(radialSegments);
      expect(centre.distanceTo(point(path, run.first)), `${path.id} from point ${run.first}`).toBeLessThan(0.0005);
    }
    // So the kidney path's line begins at the arch, where it leaves the brain's, and not back at the heart.
    const kidney = pathNamed('to_kidney');
    expect(drawn.find((entry) => entry.path === kidney)?.run.first).toBe(drawFrom(kidney));
    const triangles = line.meshes.reduce((total, mesh) => total + (mesh.geometry.index?.count ?? 0) / 3, 0);
    expect(triangles, 'the line is a rounding error beside the body').toBeLessThan(12_000);
    // The tubes and the dose all hang off one object, which the scene frees with the body.
    expect(line.object.children).toHaveLength(line.meshes.length + 1);
  });

  it('smooths the corners without swinging out of the vessels', () => {
    // A curve through bunched points can overshoot and leave the vessel it is
    // meant to follow; a uniform Catmull-Rom swings out by centimetres. The
    // centripetal one keeps every drawn point within a centimetre of the
    // straight line through the points.
    const allowed = 0.01;
    for (const path of CODEINE_PATH.paths) {
      for (const run of runs(path)) {
        const corners = run.points.map((values) => new Vector3().fromArray(values));
        for (const drawn of curveOf(run).getSpacedPoints(400)) {
          const away = Math.min(...corners.slice(1).map((end, i) => distanceToSegment(drawn, corners[i], end)));
          expect(away, `${path.id} at ${drawn.toArray().join(', ')}`).toBeLessThan(allowed);
        }
      }
    }
  });
});
