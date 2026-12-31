import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { viewFor } from "../src/cockpit";
import { CELLS } from "../src/render/craft/cells";
import { frame } from "../src/render/craft/frame";
import { CAST, FULL, Solid } from "../src/render/craft/solid";
import { CABINS } from "../src/render/cabin";
import { hanging, scale, swing, type CabinPlan, type Readings } from "../src/render/cabin/kit";
import { facing, strut, tube } from "../src/render/cabin/parts";
import { tubeThrough } from "../src/render/craft/parts";
import { openness } from "../src/render/cabin/shade";

const still: Readings = { speed: 45, high: 60, strain: 0.2, seized: false, ahead: 900, inside: 0, goal: 0.4, way: 3000, lock: 0, darts: 2, x: 0, y: 0, beat: 0, fold: 0, power: 0, phase: 0, pull: new Vector3(0, -1, 0), dark: 0, tremble: 0, t: 5 };
const built = (plan: CabinPlan, detail: number): Solid => { const s = new Solid(detail, detail === CAST ? 0.028 : 0, detail === CAST ? 0.012 : 0); for (const _ of plan.build(s, CELLS)) { /* on */ } return s; };

describe("what one sees from the pilot's place", () => {
  it("is wide on a phone held sideways, and shows all dials on one held upright", () => {
    expect(viewFor(20, 750 / 324)).toBeCloseTo(58, 5);
    expect(viewFor(120, 750 / 324)).toBeCloseTo(69, 5);
    const up = viewFor(40, 402 / 874);
    expect(Math.atan(Math.tan(up * Math.PI / 360) * 402 / 874) * 180 / Math.PI).toBeGreaterThan(29);
    expect(up).toBeLessThan(105);
  });
});

describe("what moves in a cabin", () => {
  it("a scale runs straight between its marks and stops at its ends", () => {
    const s = scale([0, -1], [10, 0], [100, 2]);
    expect([s(-5), s(5), s(10), s(55), s(1e9), s(Infinity)]).toEqual([-1, -0.5, 0, 1, 2, 2]);
  });
  it("a hand begins where it belongs, swings a little too far and comes to rest", () => {
    const h = swing(9);
    expect(h.to(0.3, 0)).toBe(0.3);
    let most = 0;
    for (let i = 0; i < 240; i++) most = Math.max(most, h.to(1.3, 1 / 60));
    expect(most).toBeGreaterThan(1.32); expect(most).toBeLessThan(1.6);
    expect(h.at).toBeCloseTo(1.3, 3);
  });
  it("what hangs keeps its length and ends up along the pull", () => {
    const h = hanging(), pull = new Vector3(1.2, -1.5, 0.3);
    for (let i = 0; i < 900; i++) expect(h.step(pull, 1 / 60).length()).toBeCloseTo(1, 6);
    expect(h.way.dot(pull.clone().normalize())).toBeGreaterThan(0.999);
  });
  it("what is to be read looks at the eye", () => {
    const f = facing(frame(), [0.2, -0.3, -0.6]);
    expect(f[6] * 0.2 + f[7] * -0.3 + f[8] * -0.6).toBeCloseTo(-0.7, 6);
    expect(f[4]).toBeGreaterThan(0.5);
  });
  it("bars and tubes are seen from outside", () => {
    for (const make of [(s: Solid) => strut(s, [0, 0, 0], [0, 0, 1], 0.1, 8), (s: Solid) => tube(s, [[0, 0, 0], [0, 0, 1]], 0.1, 8), (s: Solid) => tubeThrough(s, [[0, 0, 0], [0, 0, 1]], () => 0.1, 8)]) {
      const s = new Solid(FULL); make(s);
      const g = s.geometry(), p = g.getAttribute("position").array, n = g.getAttribute("normal").array, ix = g.index!.array, v = (k: number): Vector3 => new Vector3(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
      let sides = 0;
      for (let i = 0; i < g.drawRange.count; i += 3) {
        const [a, b, c] = [v(ix[i]), v(ix[i + 1]), v(ix[i + 2])], out = a.clone().add(b).add(c).setZ(0), way = b.clone().sub(a).cross(c.clone().sub(a)).normalize().dot(out.normalize());
        if (Math.abs(way) > 0.5) { sides++; expect(way).toBeGreaterThan(0); }
      }
      expect(sides).toBeGreaterThan(14);
      for (let i = 0; i < p.length; i += 3) expect(n[i] * p[i] + n[i + 1] * p[i + 1]).toBeGreaterThan(-1e-6);
    }
  });
  it("a corner is darker than the open", () => {
    const open = openness([[[-1, -1, -1], [1, 0, 1]], [[0.1, 0, -1], [1, 1, 1]]]);
    expect(open(0.05, 0.001, 0, 0, 1, 0)).toBeLessThan(open(-0.8, 0.001, 0, 0, 1, 0) - 0.1);
    expect(open(-0.8, 0.5, 0, 0, 1, 0)).toBeGreaterThan(0.95);
  });
});

for (const [kind, plan] of Object.entries(CABINS)) describe("the cabin of the " + kind, () => {
  const full = built(plan, FULL);
  it("is made of sound points, not too many of them, each on a joint that exists", () => {
    const g = full.geometry(), p = g.getAttribute("position").array, b = g.getAttribute("skinIndex").array;
    expect(p.every(Number.isFinite)).toBe(true); expect(g.getAttribute("normal").array.every(Number.isFinite)).toBe(true);
    expect(full.triangles).toBeGreaterThan(3000); expect(full.triangles).toBeLessThan(30000);
    expect(Math.max(...Array.from(b).filter((_, i) => i % 4 === 0))).toBeLessThan(plan.joints);
  });
  it("throws a shadow that costs little", () => { const s = built(plan, CAST); expect(s.triangles).toBeGreaterThan(50); expect(s.triangles).toBeLessThan(4000); });
  it("every joint has a sound place, whatever the instruments are told", () => {
    const move = plan.mechanism(), put = new Set<number>();
    for (const [r, dt] of [[still, 0], [still, 1 / 60], [{ ...still, ahead: Infinity, goal: Math.PI, pull: new Vector3(3, -6, 2) }, 0.1], [{ ...still, ahead: 0, inside: 1, strain: 1, seized: true, speed: 190, high: 4000, lock: 1, darts: 0, dark: 1, tremble: 1.5, x: -1, y: 1, beat: 1, fold: 1, power: 1, phase: 0.8, goal: -Math.PI, t: 9999 }, 1 / 30]] as const)
      move(r, (j, f) => { put.add(j); expect(j).toBeGreaterThan(0); expect(j).toBeLessThan(plan.joints); expect(f.every(Number.isFinite)).toBe(true); }, dt);
    expect(put.size).toBe(plan.joints - 1);
  });
  it("has no end behind one's shoulder: as far as a head turns to look back at the whale, below the rim one sees its wall", () => {
    const g = full.geometry(), p = g.getAttribute("position").array, ix = g.index!.array, open: string[] = [];
    // (Leaning out over the edge as src/cockpit.ts does it. Only what faces one is drawn.)
    const seen = (o: Vector3, d: Vector3): boolean => { for (let i = 0; i < g.drawRange.count; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromArray(p, ix[i + k] * 3)), e1 = b.sub(a), e2 = c.sub(a), n = new Vector3().crossVectors(e1, e2), k = -d.dot(n); if (k < 1e-9) continue; const ao = o.clone().sub(a), t = ao.dot(n) / k, q = new Vector3().crossVectors(ao, d), u = e2.dot(q) / k, v = -e1.dot(q) / k; if (t > 0 && t < 3 && u >= -1e-3 && v >= -1e-3 && u + v <= 1.001) return true; } return false; };
    for (const way of [1, -1]) for (const yaw of [100, 120, 140, 160, 175]) for (const down of [...(yaw > 150 ? [40] : []), ...(kind === "swift" ? [] : [52, 66])]) { /* (The Swift is open below, in front as well.) */ const a = yaw * Math.PI / 180, b = down * Math.PI / 180; if (!seen(new Vector3(0.2 * way, 0.17, 0), new Vector3(way * Math.sin(a) * Math.cos(b), -Math.sin(b), -Math.cos(a) * Math.cos(b)))) open.push(`${way * yaw}/${down}`); }
    expect(open).toEqual([]);
  });
});
