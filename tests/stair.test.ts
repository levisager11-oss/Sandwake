// The stair in the sand beside Varrak: that it lies where one can see it and land beside it, that nobody gets stuck or falls in, and that it opens for whoever has the six tiles.
import { afterEach, describe, expect, it } from "vitest";
import { FIRST as OF_KIND, LAST, waves } from "../src/inside/trail";
import { onTable } from "../src/inside/table";
import { behind } from "../src/inside/kinds";
import { SHAFT } from "../src/inside/sea/plan";
import { BIRD, Mould, SAND } from "../src/render/places/mould";
import { raiseStair as build, SEEN } from "../src/render/places/stair";
import { ruinIn, RUINS } from "../src/render/scatter/place";
import { EYES, newWalker, walk, type Underfoot, type Walker } from "../src/walk/walker";
import { out } from "../src/world/couriers";
import { height } from "../src/world/dunes";
import { havenIn, havensNear } from "../src/world/havens";
import { rand2 } from "../src/world/noise";
import { lookAhead, moundAt, nearestStone, placesNear, reachOf, stairOpens } from "../src/world/places";
import { drifted, nearest, type Near } from "../src/world/rocks";
import { DOOR, FRAME, isStair, onSlab, PLACES, railAt, raiseStair, REACH, RING, SLAB, SPOT, STEP, UNDER, type StairPlace } from "../src/world/stair";
import { fresh, load, save, type Settings } from "../src/ui/settings";

const varrak = havenIn(-2, -2)!, near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
const open = (x: number, z: number): number => drifted(x, z, height(x, z), [varrak.table]), find = (): StairPlace => placesNear(SPOT.x, SPOT.z, 50).find(isStair)!;
const own = (x: number, z: number): [number, number] => { const c = Math.cos(SPOT.turn), s = Math.sin(SPOT.turn), dx = x - SPOT.x, dz = z - SPOT.z; return [c * dx + s * dz, c * dz - s * dx]; };
const under = (p: StairPlace): Underfoot => ({ ground: (x, z) => Math.max(open(x, z) + moundAt(x, z), p.floor!(x, z)), firm: (x, z) => p.firm!(x, z) });
/** How far the ground is from being level: its slope, and what is left over that (m). */
function level(x: number, z: number, r: number): { slope: number; off: number } {
  const N = 24, h = Array.from({ length: N }, (_, k) => open(x + Math.cos(k / N * 2 * Math.PI) * r, z + Math.sin(k / N * 2 * Math.PI) * r)), mean = h.reduce((a, b) => a + b, 0) / N; let gx = 0, gz = 0;
  h.forEach((y, k) => { gx += y * Math.cos(k / N * 2 * Math.PI) * 2 / N / r; gz += y * Math.sin(k / N * 2 * Math.PI) * 2 / N / r; });
  return { slope: Math.hypot(gx, gz), off: Math.max(Math.abs(open(x, z) - mean), ...h.map((y, k) => Math.abs(y - mean - (gx * Math.cos(k / N * 2 * Math.PI) + gz * Math.sin(k / N * 2 * Math.PI)) * r))) };
}
const TOWARD = Math.hypot(SPOT.x - varrak.x, SPOT.z - varrak.z);
afterEach(() => { stairOpens(false); });

describe("where the stair lies", () => {
  it("beside Varrak, the haven of the very first flight, at the foot of its dune and not under its table", () => {
    expect(varrak.name).toBe("Varrak"); expect(TOWARD).toBeGreaterThan(120); expect(TOWARD).toBeLessThan(220); expect(onTable(varrak, SPOT.x, SPOT.z)).toBe(false);
    // Down there one goes under the haven.
    const a = Math.atan2(varrak.x - SPOT.x, -(varrak.z - SPOT.z)) - SPOT.turn; expect(Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))).toBeLessThan(0.25); expect(UNDER.wall).toBe(SPOT.turn);
  });
  it("on level ground, with more of it round about than any aircraft needs to land", () => {
    for (const [r, slope, off] of [[6, 0.05, 0.1], [13, 0.05, 0.1], [30, 0.05, 0.25]] as const) { const l = level(SPOT.x, SPOT.z, r); expect(l.slope).toBeLessThan(slope); expect(l.off).toBeLessThan(off); }
    let good = 0; for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * Math.PI, l = level(SPOT.x + Math.cos(a) * 45, SPOT.z + Math.sin(a) * 45, 20); if (l.slope < 0.08 && l.off < 0.5) good++; } expect(good).toBeGreaterThan(8);
  });
  it("where nothing else stands: no rock, no ruin, nothing that belongs to a haven, no other place", () => {
    nearestStone(SPOT.x, open(SPOT.x, SPOT.z) + 2, SPOT.z, near); near.d = 200; nearest(SPOT.x, open(SPOT.x, SPOT.z) + 2, SPOT.z, near, [varrak.table]); expect(near.d).toBeGreaterThan(60);
    for (let i = -10; i <= -7; i++) for (let j = -8; j <= -5; j++) { const r = ruinIn(i, j); if (r) expect(Math.hypot(r.x - SPOT.x, r.z - SPOT.z)).toBeGreaterThan(300); } expect(Math.floor(SPOT.x / RUINS)).toBe(-9);
    const all = placesNear(SPOT.x, SPOT.z, 1200); expect(all.filter(isStair)).toHaveLength(1); expect(all).toHaveLength(1); expect(reachOf(all[0])).toBe(REACH);
  });
  it("in sight of its table: from the rim one looks down at it, and nothing lies between", () => {
    const k = (varrak.table.r - 1.3) / TOWARD, x0 = varrak.x + (SPOT.x - varrak.x) * k, z0 = varrak.z + (SPOT.z - varrak.z) * k, y0 = varrak.table.top + EYES, y1 = open(SPOT.x, SPOT.z) + 1;
    for (let t = 0.02; t < 1; t += 0.01) { const x = x0 + (SPOT.x - x0) * t, z = z0 + (SPOT.z - z0) * t, y = y0 + (y1 - y0) * t; expect(y).toBeGreaterThan(open(x, z)); if (t > 0.05) { near.d = 90; nearest(x, y, z, near, [varrak.table]); expect(near.d).toBeGreaterThan(0); } }
  });
  it("is known to whoever comes near, in no more than a moment, and moves nothing else in the world", () => {
    while (!lookAhead(SPOT.x + 3000, SPOT.z, 4000, 5)) { /* until all is known */ } expect(placesNear(SPOT.x, SPOT.z, 50, true)).toHaveLength(1);
    expect(placesNear(SPOT.x, SPOT.z, 2300).filter((p) => !isStair(p)).map((p) => [p.kind, p.x, p.z])).toEqual([["courier", -18448, -14319], ["cave", -17643, -11332], ["courier", -15036, -13694]].sort((a, b) => Math.hypot(a[1] as number - SPOT.x, a[2] as number - SPOT.z) - Math.hypot(b[1] as number - SPOT.x, b[2] as number - SPOT.z)));
    const from = performance.now(); for (let k = 0; k < 20; k++) raiseStair(true, open); expect((performance.now() - from) / 20).toBeLessThan(4);
  });
});

describe("the ring and what lies in it", () => {
  it("stands where it stood when it opens, but is another place, so that whoever shows it begins anew", () => {
    const shut = find(); expect(shut.stair.open).toBe(false); stairOpens(true); const now = find(); expect(now).not.toBe(shut); expect(now.stair.open).toBe(true); expect([now.x, now.z, now.turn]).toEqual([shut.x, shut.z, shut.turn]); expect(now.stair.stones).toEqual(shut.stair.stones);
    stairOpens(true); expect(find()).toBe(now);
  });
  it("is as large as told: stones that stand, one that has fallen, and nothing outside its reach", () => {
    const { stones } = find().stair, of = (k: string): number => stones.filter((s) => s.of === k).length; expect(RING * 2).toBeGreaterThan(9); expect(RING * 2).toBeLessThan(11); expect(of("standing")).toBe(6); expect(of("lying")).toBe(1); expect(of("ring")).toBeGreaterThan(12);
    for (const s of stones) expect(Math.hypot(s.x, s.z) + Math.hypot(s.a, s.of === "lying" ? s.h : s.b)).toBeLessThan(REACH); for (const h of find().heaps) expect(Math.hypot(h.x - SPOT.x, h.z - SPOT.z) + h.swept).toBeLessThan(REACH + 0.6);
  });
  it("has six places in two rows on the slab, clear of each other and of its edges; shut it covers the way in, open it does not", () => {
    expect(PLACES).toHaveLength(6); for (const [k, a] of PLACES.entries()) { expect(Math.abs(a.u) + 0.2).toBeLessThan(SLAB.half - 0.3); expect(a.t).toBeGreaterThan(1); expect(a.t).toBeLessThan(SLAB.long - 0.6); for (const b of PLACES.slice(k + 1)) expect(Math.max(Math.abs(a.u - b.u), Math.abs(a.t - b.t))).toBeGreaterThan(0.40); }
    // (The first three are the upper row, from left to right for whoever stands before it.)
    expect(PLACES[0].u).toBeLessThan(PLACES[2].u); expect(PLACES[0].t).toBeGreaterThan(PLACES[3].t);
    expect(onSlab(false, -SLAB.half, 1, 0)[0]).toBeLessThan(FRAME.hole[0] - 0.15); expect(onSlab(false, SLAB.half, 1, 0)[0]).toBeGreaterThan(FRAME.hole[1] + 0.15); for (const t of [0, SLAB.long]) expect(onSlab(true, SLAB.half, t, 0)[0]).toBeLessThan(FRAME.hole[0]);
    expect(onSlab(false, 0, SLAB.long, 0)[2]).toBeCloseTo(FRAME.back, 6); expect(FRAME.hole[1] - FRAME.hole[0]).toBeCloseTo(SHAFT.gate * 2, 6); expect(STEP.tall).toBeGreaterThan(2.2);
  });
  it("has no sand in the way in: all of it lies lower than the edge of the frame", () => {
    const p = find(); for (let x = FRAME.hole[0]; x <= FRAME.hole[1]; x += 0.15) for (let z = FRAME.back; z <= FRAME.foot; z += 0.1) { const w = out(p, x, z); expect(railAt(z) - 0.115 - (open(w.x, w.z) + p.mound(w.x, w.z) - p.stair.level), z.toFixed(2)).toBeGreaterThan(0.10); }
  });
  it("throws an aircraft out that rolls into it", () => {
    const p = find(), y = p.stair.level + 0.9, w = out(p, 0, -0.6); nearestStone(w.x, y, w.z, near); expect(near.d).toBeLessThan(0); const far = out(p, 0, 40); nearestStone(far.x, y, far.z, near); expect(near.d).toBeGreaterThan(20); nearestStone(w.x, y + 60, w.z, near); expect(near.d).toBeGreaterThan(50);
  });
});

describe("on foot at the stair", () => {
  const inside = (x: number, z: number): boolean => { const [a, b] = own(x, z); return a > FRAME.left && a < FRAME.right && b > FRAME.rear && b < FRAME.front; };
  it.each([false, true])("nobody gets into the frame or falls in, wherever they come from (open: %s)", (yes) => {
    stairOpens(yes); const p = find(), g = under(p);
    for (let k = 0; k < 40; k++) { const a = k / 40 * 2 * Math.PI, w = newWalker(SPOT.x + Math.cos(a) * 14, SPOT.z + Math.sin(a) * 14, 0, g); for (let i = 0; i < 60 * 9; i++) { w.yaw = Math.atan2(SPOT.x - w.x, -(SPOT.z - w.z)); walk(w, { x: 0, y: 1, run: k % 2 === 0, turn: 0, tilt: 0 }, g, [p.solid], 1 / 60); expect(inside(w.x, w.z)).toBe(false); expect(w.y - open(w.x, w.z)).toBeGreaterThan(-0.6); } }
  });
  it("one walks up to where one goes down, from the front and from any gap in the ring, and away again", () => {
    stairOpens(true); const p = find(), g = under(p), { door } = p.stair, go = (w: Walker, x: number, z: number, most: number): boolean => { let aside = 0; /* (Whoever comes up against a stone steps round it.) */ for (let i = 0; i < 60 * most; i++) { if (Math.hypot(x - w.x, z - w.z) < 0.4) return true; if (w.pace < 0.5 && i > 30) aside = 40; w.yaw = Math.atan2(x - w.x, -(z - w.z)) + (aside-- > 0 ? 1.3 : 0); walk(w, { x: 0, y: 1, run: false, turn: 0, tilt: 0 }, g, [p.solid], 1 / 60); } return false; };
    for (const a of [-1.2, -0.6, -0.35, -0.2, 0, 0.2, 0.35, 0.6, 1.2]) { const from = out(p, Math.sin(a) * 25, Math.cos(a) * 25), w = newWalker(from.x, from.z, 0, g); expect(go(w, door.x, door.z, 40), "in " + a).toBe(true); expect(Math.hypot(w.x - door.x, w.z - door.z)).toBeLessThan(0.4); expect(go(w, from.x, from.z, 40), "out " + a).toBe(true); }
    // One stands before it with all of the way in before one's eyes, and nothing solid is there.
    const at = { x: door.x, z: door.z }; p.solid(at, p.stair.level); expect(at).toEqual({ x: door.x, z: door.z }); expect(own(door.x, door.z)[0]).toBeCloseTo(DOOR.x, 6); expect(door.yaw).toBe(SPOT.turn); expect(DOOR.z - FRAME.front).toBeLessThan(1.6);
  });
  it("whoever wanders about in the ring always gets out again", () => {
    stairOpens(true); const p = find(), g = under(p);
    for (let n = 0; n < 24; n++) {
      const from = out(p, (rand2(n, 1, 7) - 0.5) * 9, 1.9 + rand2(n, 2, 7) * 2.6), w = newWalker(from.x, from.z, rand2(n, 3, 7) * 6.28, g); let turn = 0;
      for (let k = 0; k < 60 * 20; k++) { if (k % 45 === 0) turn = (rand2(n, k, 8) - 0.5) * 4; walk(w, { x: 0, y: 1, run: n % 2 === 0, turn: turn / 60, tilt: 0 }, g, [p.solid], 1 / 60); expect(inside(w.x, w.z)).toBe(false); }
      // Then they want to leave: straight on, a few steps aside where there is a stone.
      let out_ = false; for (let k = 0; k < 60 * 30 && !out_; k++) { const [a, b] = own(w.x, w.z), l = Math.hypot(a, b); out_ = l > RING + 3; const slow = w.pace < 0.6 && k > 30; w.yaw = Math.atan2(w.x - SPOT.x, -(w.z - SPOT.z)) + (slow ? 1.2 : 0); walk(w, { x: 0, y: 1, run: false, turn: 0, tilt: 0 }, g, [p.solid], 1 / 60); } expect(out_, "walker " + n).toBe(true);
    }
  });
  it("one stands on the flags as on stone, and nowhere under the sand", () => {
    const p = find(), flag = out(p, 0.84, 1.72); expect(p.firm!(flag.x, flag.z)).toBe(1); expect(p.floor!(flag.x, flag.z) - p.stair.level).toBeCloseTo(0.07, 2); const bare = out(p, -2, 3.4); expect(p.firm!(bare.x, bare.z)).toBe(0); expect(p.floor!(bare.x, bare.z)).toBe(-Infinity);
    for (let k = 0; k < 400; k++) { const a = rand2(k, 1, 9) * 6.28, r = rand2(k, 2, 9) * REACH, x = SPOT.x + Math.cos(a) * r, z = SPOT.z + Math.sin(a) * r, y = p.floor!(x, z); if (y > -Infinity) { const over = y - open(x, z) - p.mound(x, z); expect(over).toBeGreaterThan(-0.12); expect(over).toBeLessThan(0.45); } }
  });
});

describe("the stair as it is drawn", () => {
  const made = (yes: boolean): { m: Mould; parts: ReturnType<typeof build> extends Generator<void, infer P> ? P : never; steps: number } => { const p = raiseStair(yes, open), m = new Mould(); m.clear(p.turn, p.mirror); m.lie((x, z) => open(p.x + x, p.z + z) + p.mound(p.x + x, p.z + z) - p.stair.level, (x, z) => open(p.x + x, p.z + z)); const work = build(m, p, p.stair.level); for (let steps = 1; ; steps++) { const r = work.next(); if (r.done) return { m, parts: r.value, steps }; } };
  it.each([false, true])("in one draw, small enough, in small steps, simple from afar (open: %s)", (yes) => {
    const { m, parts, steps } = made(yes); expect(m.lost).toBe(0); expect((parts.near[1] - parts.near[0]) / 3).toBeLessThan(8900); expect((parts.far[1] - parts.far[0]) / 3).toBeLessThan(800); expect(steps).toBeGreaterThan(12); expect(SEEN).toBeLessThanOrEqual(2500); expect(parts.birds[0]).toBe(parts.birds[1]);
    for (let k = 0; k < m.points; k++) { expect(m.how[k * 4] & 15).not.toBe(BIRD); for (let c = 0; c < 3; c++) expect(Number.isFinite(m.at[k * 3 + c])).toBe(true); }
  });
  it("nothing of it hangs over the way in, from no side", () => {
    // (All that lies higher than the sheet through which one looks belongs to the frame round it, or to a stone that leans over it.)
    const { m, parts } = made(true); for (let c = parts.near[0]; c < parts.near[1]; c += 3) { let x = 0, y = 0, z = 0; for (let q = 0; q < 3; q++) { const [a, b, d] = m.own(m.index[c + q]); x += a / 3; y += b / 3; z += d / 3; } if (x > FRAME.hole[0] + 0.03 && x < FRAME.hole[1] - 0.03 && z < FRAME.foot - 0.05 && z > FRAME.back + 0.05) { expect(y, [x, y, z].map((v) => v.toFixed(2)).join()).toBeLessThan(railAt(z) - 0.115); expect(m.how[m.index[c] * 4] & 15).not.toBe(SAND); } }
  });
});

describe("what leads there", () => {
  const some = [[0, 0], [5200, 50600], [-51900, 5400]].flatMap(([x, z]) => havensNear(x, z, 16000)), six = [0, 1, 2, 3, 4, 5], last = { name: "the stair", ...LAST };
  it("the wave stands there once all six are found, and nowhere else; from far beyond the edge of the map as well", () => {
    for (const at of [[0, 0], [58000, 5000], [-17000, -13300]]) expect(waves(some, at[0], at[1], six, undefined, last)).toEqual([last]);
    // With five it still leads to the haven one lacks; and once one has been out on the water, nowhere.
    expect(waves([], 0, 0, [0, 1, 2, 3, 4], undefined, last).map((w) => w.name)).toEqual([OF_KIND.coast.name]); expect(waves(some, 0, 0, six, undefined, null)).toEqual([]); expect(waves(some, 0, 0, [], undefined, last)).toEqual([]);
    expect([LAST.x, LAST.z]).toEqual([SPOT.x, SPOT.z]);
  });
  it("what lies under it is the last sea", () => { const house = behind(UNDER, 0); expect(house.kind).toBe("sea"); expect(house.parts[0].room.gate).toBeTruthy(); });
  it("that somebody has stood before it is kept", () => { const s: Settings = { ...fresh(), tiles: six, stood: true }; expect(fresh().stood).toBe(false); expect(load(JSON.stringify(s)).stood).toBe(true); expect(load(JSON.stringify({ ...s, stood: 3 })).stood).toBe(false); save(s); });
});
