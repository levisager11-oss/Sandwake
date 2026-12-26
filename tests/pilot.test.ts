import { describe, expect, it } from "vitest";
import { newOne, step, type One, type PilotPose } from "../src/render/pilot";
import { makeBody } from "../src/render/pilot/body";
import type { Deed } from "../src/render/pilot/deeds";
import { COLS, EACH, FOOT, HEAD, JOINTS, KNEE, ROWS, SHIN, SKIRT, TAIL, TAIL_COLS, TAIL_ROWS, THIGH, TOES } from "../src/render/pilot/form";
import { newWalker, walk, type Legs } from "../src/walk/walker";

const DT = 1 / 60, flat = { ground: () => 0 }, still: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 };
const pose = (w: object, more: Partial<PilotPose> = {}): PilotPose => ({ ...(w as PilotPose), wind: { x: 4, z: 1.5 }, deed: "none", done: 0, ...more });
/** Where a joint is, in the world. */
const joint = (o: One, j: number): number[] => { const s = o.bones.spots, c = Math.cos(o.yaw), q = Math.sin(o.yaw), x = s[j * 3], z = s[j * 3 + 2]; return [o.x + x * c - z * q, o.y + s[j * 3 + 1], o.z + x * q + z * c]; };
const far = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const node = (o: One, i: number): number[] => [o.swing.at[i * 3], o.swing.at[i * 3 + 1], o.swing.at[i * 3 + 2]];
/** How far a place is from the line between two joints. */
function off(p: readonly number[], a: readonly number[], b: readonly number[]): number {
  const d = b.map((v, k) => v - a[k]), t = Math.min(1, Math.max(0, d.reduce((n, v, k) => n + v * (p[k] - a[k]), 0) / d.reduce((n, v) => n + v * v, 0)));
  return far(p, a.map((v, k) => v + d[k] * t));
}
const SKIRTS = 2 * COLS * ROWS;

describe("the pilot's body", () => {
  const steps = makeBody(); let made = steps.next(); while (!made.done) made = steps.next();
  const { geometry: g, triangles, forms } = made.value;
  it("stays within what it may cost", () => {
    expect(triangles[0]).toBeLessThanOrEqual(7000); expect(triangles[1]).toBeLessThanOrEqual(1200); expect(triangles[2]).toBeLessThanOrEqual(180);
    expect(g.getAttribute("position").count).toBeLessThan(65536);
  });
  it("hangs on joints there are, and faces somewhere", () => {
    const how = g.getAttribute("aHow"), n = g.getAttribute("aNormal"), at = g.getAttribute("position");
    for (let k = 0; k < how.count; k++) {
      const a = how.getX(k), b = how.getY(k), loose = a >= SKIRT;
      expect(loose ? a <= TAIL : a < JOINTS && b < JOINTS).toBe(true);
      expect(Number.isFinite(at.getX(k) + at.getY(k) + at.getZ(k))).toBe(true);
      if (!loose) expect(Math.abs(Math.hypot(n.getX(k), n.getY(k), n.getZ(k)) - 1)).toBeLessThan(0.03);
    }
  });
  it("is as tall as a grown person, the same on both sides", () => {
    const at = g.getAttribute("position"), how = g.getAttribute("aHow"), index = g.index!; let top = 0, low = 9;
    for (let i = forms[0].from; i < forms[0].count; i++) { const k = index.getX(i); if (how.getX(k) >= SKIRT || how.getX(k) === 5) continue; top = Math.max(top, at.getY(k)); low = Math.min(low, at.getY(k)); }
    expect(top).toBeGreaterThan(1.74); expect(top).toBeLessThan(1.80); expect(low).toBeGreaterThan(-0.01); expect(low).toBeLessThan(0.02);
  });
});

describe("walking", () => {
  for (const [name, legs, seconds] of [["walks", { y: 1 }, 6], ["runs", { y: 1, run: true }, 6], ["goes aside", { x: 1 }, 5], ["goes back", { y: -1 }, 5], ["goes in a bow", { y: 1, turn: 0.012 }, 6]] as const) it(`a foot that is down does not slide: ${name}`, () => {
    const o = newOne(0), w = newWalker(0, 0, 0.3, flat); let worst = 0, down = 0; const was: (number[] | null)[] = [null, null];
    for (let i = 0; i < seconds * 60; i++) {
      walk(w, { ...still, ...legs }, flat, [], DT); w.steps.length = 0; step(o, pose(w), 1, flat.ground, DT, false);
      [joint(o, TOES), joint(o, TOES + EACH)].forEach((p, k) => {
        const there = !o.gait.feet[k].up; if (i > 120) expect(p[1]).toBeGreaterThan(-0.03);
        if (i > 120 && there && was[k]) { down++; worst = Math.max(worst, Math.hypot(p[0] - was[k]![0], p[2] - was[k]![2])); }
        was[k] = there ? p : null;
      });
    }
    expect(down).toBeGreaterThan(seconds * 20); expect(worst).toBeLessThan(0.016);
  });
  it("carries its hips level and its knees forward", () => {
    const o = newOne(1), w = newWalker(0, 0, 0, flat); let low = 9, high = 0;
    for (let i = 0; i < 400; i++) {
      walk(w, { ...still, y: 1 }, flat, [], DT); w.steps.length = 0; step(o, pose(w), 1, flat.ground, DT, false);
      if (i < 120) continue;
      const y = o.bones.spots[1]; low = Math.min(low, y); high = Math.max(high, y);
      for (const e of [0, EACH]) { const s = o.bones.spots, k = (SHIN + e) * 3, h = (THIGH + e) * 3, f = (FOOT + e) * 3; expect(s[k + 2]).toBeLessThan((s[h + 2] + s[f + 2]) / 2 + 0.01); }
    }
    expect(high - low).toBeLessThan(0.08); expect(low).toBeGreaterThan(0.84);
  });
  it("stands on a slope with both feet on the sand", () => {
    const slope = { ground: (x: number, z: number): number => 0.35 * x - 0.1 * z }, o = newOne(2), w = newWalker(4, 7, 0.8, slope);
    for (let i = 0; i < 200; i++) step(o, pose(w), 1, slope.ground, DT, false);
    for (const e of [0, EACH]) { const p = joint(o, TOES + e); expect(Math.abs(p[1] - slope.ground(p[0], p[2]) - 0.03)).toBeLessThan(0.035); }
  });
});

const ALL: readonly (readonly [Deed, number, Partial<PilotPose>])[] = [["none", 0, {}], ["mend", 0, {}], ["flare", 0, {}], ["wave", 0, {}], ["board", 1.5, {}], ["sit", 0, { y: 0.42 }], ["lie", 0, {}], ["rise", 2.5, {}]];
describe("what it does", () => {
  it("goes from one thing to the next without a jump", () => {
    for (const [a] of ALL) for (const [b, lasts, more] of ALL) {
      if (a === b) continue;
      const o = newOne(0), w = newWalker(0, 0, 0, flat), from = ALL.find((q) => q[0] === a)!; let was: number[] | null = null, quick = 0;
      for (let i = 0; i < 150; i++) {
        const now = i < 60 ? a : b, done = now === a && i < 60 ? Math.min(1, i / 60) : lasts ? Math.min(1, (i - 60) * DT / lasts) : 0;
        step(o, pose(w, { ...(i < 60 ? from[2] : more), deed: now, done }), 1, flat.ground, DT, false);
        const head = joint(o, HEAD); if (was && i > 5) quick = Math.max(quick, far(head, was) / DT); was = head;
      }
      expect(quick, `${a} to ${b}`).toBeLessThan(7);
    }
  });
  it("keeps its limbs as long as they are", () => {
    for (const [deed, , more] of ALL) for (const done of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      const o = newOne(3); for (let i = 0; i < 5; i++) step(o, pose(newWalker(0, 0, 0, flat), { ...more, deed, done }), 1, flat.ground, DT, false);
      for (const e of [0, EACH]) { expect(far(joint(o, THIGH + e), joint(o, SHIN + e))).toBeCloseTo(0.428, 2); expect(far(joint(o, SHIN + e), joint(o, FOOT + e))).toBeCloseTo(0.404, 2); expect(far(joint(o, KNEE + e), joint(o, SHIN + e))).toBeLessThan(1e-6); }
      const low = Math.min(...Array.from({ length: JOINTS }, (_, j) => j === 5 ? 9 : joint(o, j)[1])); expect(low, deed + done).toBeGreaterThan(deed === "sit" ? -0.45 : -0.03);
    }
  });
});

describe("coat and scarf", () => {
  const ways: readonly (readonly [string, Partial<Legs>, Partial<PilotPose>])[] = [["standing", {}, {}], ["walking", { y: 1 }, {}], ["running", { y: 1, run: true }, {}], ["in a storm", { y: 1 }, { wind: { x: 24, z: -9 } }], ["turning", { y: 1, turn: 0.05 }, {}], ["sitting", {}, { deed: "sit", y: 0.42 }], ["on the sand", {}, { deed: "sit", seat: 0 }], ["lying", {}, { deed: "lie" }]];
  for (const [name, legs, more] of ways) it(`keep out of legs and ground: ${name}`, () => {
    const o = newOne(0), w = newWalker(9000, -21000, 0.4, flat); let long = 0;
    for (let i = 0; i < 420; i++) {
      walk(w, { ...still, ...legs }, flat, [], DT); w.steps.length = 0; step(o, pose(w, more), 1, flat.ground, DT, true);
      if (i < 90) continue;
      const floor = more.deed === "sit" && more.seat !== 0 ? -0.42 : 0;
      for (let k = 0; k < SKIRTS + TAIL_COLS * TAIL_ROWS; k++) { const p = node(o, k); expect(p.every(Number.isFinite)).toBe(true); expect(p[1]).toBeGreaterThan(floor - 0.03); }
      for (let k = 0; k < SKIRTS; k++) if (k % ROWS > 1) for (const e of [0, EACH]) { expect(off(node(o, k), joint(o, THIGH + e), joint(o, SHIN + e))).toBeGreaterThan(0.055); expect(off(node(o, k), joint(o, SHIN + e), joint(o, FOOT + e))).toBeGreaterThan(0.045); }
      let l = 0; for (let r = 1; r < TAIL_ROWS; r++) l += far(node(o, SKIRTS + r * TAIL_COLS), node(o, SKIRTS + (r - 1) * TAIL_COLS)); long = Math.max(long, l);
    }
    expect(long).toBeLessThan(1.15);
  });
  it("ride along on a seat that flies, turns and leans", () => {
    const o = newOne(1), w = newWalker(0, 0, 0, flat);
    for (let i = 0; i < 600; i++) {
      const t = i * DT, way = 0.5 * t, roll = 0.9 * Math.sin(t * 0.7), up = 0.3 * Math.sin(t * 0.5); w.x += Math.sin(way) * 42 * DT; w.z -= Math.cos(way) * 42 * DT; w.y = 80 + 10 * Math.sin(t * 0.5);
      step(o, pose(w, { deed: "sit", faces: way + Math.PI, yaw: way + Math.PI, up, roll, wind: { x: 3, z: 0 } }), 1, flat.ground, DT, true);
      expect(o.aloft).toBe(true); if (i < 60) continue;
      const T = o.turn, hips = [0, 1, 2].map((k) => [o.x, o.y, o.z][k] + T[k] * o.bones.spots[0] + T[k + 3] * o.bones.spots[1] + T[k + 6] * o.bones.spots[2]);
      for (let k = 0; k < SKIRTS; k++) { const p = node(o, k), high = (p[0] - o.x) * T[3] + (p[1] - o.y) * T[4] + (p[2] - o.z) * T[5]; expect(far(p, hips)).toBeLessThan(1); expect(high).toBeGreaterThan(-0.45); }
      for (let k = SKIRTS; k < SKIRTS + TAIL_COLS * TAIL_ROWS; k++) expect(far(node(o, k), hips)).toBeLessThan(2);
    }
  });
  it("bear pictures that come late, twice at once, or from somewhere else", () => {
    const o = newOne(0), w = newWalker(0, 0, 0, flat);
    [DT, 0, 0.4, DT, 0, 0, 1e-4, 2, DT].forEach((dt, i) => { if (i === 4) { w.x += 500; w.z -= 80; } step(o, pose(w), 1, flat.ground, dt, true); for (const v of o.swing.at) expect(Number.isFinite(v)).toBe(true); for (const v of o.bones.m) expect(Number.isFinite(v)).toBe(true); });
    for (let k = 0; k < SKIRTS; k++) expect(far(node(o, k), joint(o, 0))).toBeLessThan(1.2);
  });
});

it("is quick enough for four of them", () => {
  const four = [0, 1, 2, 3].map((n) => ({ o: newOne(n), w: newWalker(n * 3, 0, n, flat) })); let took = 0; const n = 1500;
  for (let i = 0; i < n * 2; i++) {
    for (const { w } of four) { walk(w, { ...still, y: 1, run: i % 400 > 200, turn: 0.004 }, flat, [], DT); w.steps.length = 0; }
    const from = performance.now(); for (const { o, w } of four) step(o, pose(w), 1, flat.ground, DT, true); if (i >= n) took += performance.now() - from;
  }
  // (0.1 ms on the machine this was written on; other tests run beside it.)
  expect(took / n).toBeLessThan(0.6);
});
