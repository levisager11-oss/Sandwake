import { afterEach, describe, expect, it } from "vitest";
import { createFlight, type Flight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { Mould } from "../src/render/places/mould";
import { raiseVillage } from "../src/render/places/village";
import { freeRun, runStep, standStep, type Run } from "../src/run/run";
import { CHEST, depthAt, draught, wading } from "../src/run/tide";
import { newWalker, walk, type Solid } from "../src/walk/walker";
import { BAR, BAYS, bayAt, ownOf, wayOut } from "../src/world/bays";
import { out } from "../src/world/couriers";
import { onCoast } from "../src/world/coast-spots";
import { pace, STARTS } from "../src/world/day";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { depthOf, floorAt, landAt, SEA, stackFar, stackIn, STACKS } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { moundAt, nearestStone, NET, placesNear, reachOf } from "../src/world/places";
import { flow, gullsAt, HIGH, level, levelAt, LOW, turnsAt } from "../src/world/tide";
import { isVillage, type VillagePlace } from "../src/world/village";
import { CLOCK, inHouse, LANE, NAVE, OUTER, POOL, STONE, topAt, TOWER, VAULT, villageOf } from "../src/world/village-form";
import { blocksIn, treadAt } from "../src/world/village-ground";
import type { Near } from "../src/world/rocks";

const all = BAYS.map((q) => placesNear(q.x, q.z, 60).find(isVillage)!), run = <T>(g: Generator<unknown, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const to = (p: VillagePlace, x: number, z: number): { x: number; z: number } => out(p, x, z);
/** What a walker stands on, as the app has it. */
const ground = (p: VillagePlace, x: number, z: number, y?: number): number => Math.max(height(x, z) + moundAt(x, z), p.floor!(x, z, y));
afterEach(() => flow(7));

describe("the bays", () => {
  it("lie in four places, one of them near where one comes to the coast, and each in one square of the net", () => {
    expect(all.length).toBe(4); expect(all.every((p) => p && p.finds.filter((f) => f.kind === "rare").length === 1 && p.finds.length >= 4)).toBe(true);
    expect(BAYS.some((q) => Math.hypot(q.x, q.z - 52000) < 9000)).toBe(true);
    for (const [n, q] of BAYS.entries()) { const j = Math.floor(q.z / NET), i = Math.floor(q.x / NET - (j & 1) * 0.5); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const z = q.z + b * (reachOf(all[n]) + 60), k = Math.floor(z / NET); expect(k).toBe(j); expect(Math.floor((q.x + a * (reachOf(all[n]) + 60)) / NET - (k & 1) * 0.5)).toBe(i); } expect(landAt(q.x, q.z)).toMatchObject({ land: "coast", share: 1 }); }
  });
  it("have moved no haven, and lie far from every one and from every place where one could stand", () => {
    let sum = 0, n = 0; for (let x = -100000; x <= 100000; x += 20000) for (let z = 45000; z <= 105000; z += 20000) for (const h of havensNear(x, z, 14200)) { sum += h.x * 3 + h.z * 7 + h.table.top * 11 + h.wall * 1000; n++; }
    expect(n).toBe(109); expect(sum).toBeCloseTo(47828768.10625942, 3); // (as it was before there were any bays)
    for (const q of BAYS) {
      for (const h of havensNear(q.x, q.z, 9000)) { expect(Math.hypot(h.x - q.x, h.z - q.z), h.name).toBeGreaterThan(3000); /* the way in, from both sides of the table */ const s = Math.sin(h.wall), c = Math.cos(h.wall); for (let t = -2400; t <= 2400; t += 200) expect(Math.hypot(h.x + s * t - q.x, h.z - c * t - q.z), h.name).toBeGreaterThan(900); }
      const i = Math.floor(q.x / 10800), j = Math.floor(q.z / 10800); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const spot = run(onCoast(i + a, j + b)); if (spot) expect(Math.hypot(spot.x - q.x, spot.z - q.z)).toBeGreaterThan(3000); }
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = stackIn(Math.floor(q.x / STACKS) + a, Math.floor(q.z / STACKS) + b); if (s) expect(stackFar(s, q.x, q.z)).toBeGreaterThan(900); }
    }
  }, 60000);
  it("have a level floor, a bar round it that no tide comes over, and the open sea outside", () => {
    for (const q of BAYS) {
      let low = 9, high = -9, level_ = 0, n = 0; for (let k = 0; k < 6000; k++) { const a = rand2(k, 1, 77) * 6.2832, r = Math.sqrt(rand2(k, 2, 77)) * 128, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, h = height(x, z); if (wayOut(q, x, z) > 135) continue; n++; low = Math.min(low, h); high = Math.max(high, h); if (Math.abs(h) < 1.6) level_++; }
      expect(low).toBeGreaterThan(-2.7); expect(level_ / n).toBeGreaterThan(0.88); expect(high).toBeLessThan(24);
      let least = 99, open = 0; for (let k = 0; k < 720; k++) { const c = Math.cos(k / 720 * 6.2832), s = Math.sin(k / 720 * 6.2832); let top = -9; for (let r = 110; r < 330; r += 1) top = Math.max(top, height(q.x + c * r, q.z + s * r)); least = Math.min(least, top); if (height(q.x + c * 420, q.z + s * 420) === SEA) open++; }
      expect(least).toBeGreaterThan(HIGH + 0.9); expect(open / 720).toBeGreaterThan(0.17);
      // Nowhere a step in it.
      for (let k = 0; k < 4000; k++) { const a = rand2(k, 3, 77) * 6.2832, r = 60 + rand2(k, 4, 77) * 480, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; expect(Math.abs(height(x, z) - height(x + 0.05, z + 0.05))).toBeLessThan(1.4); }
    }
  });
  it("are sand when the water has gone and water when it has come; the sea outside stays the sea", () => {
    const q = BAYS[1], [x, z] = [q.x + 90, q.z - 40], y = height(x, z);
    flow(7); expect(floorAt(x, z, y)).toBe("sand"); flow(13.5); expect(level()).toBeCloseTo(HIGH, 1); expect(floorAt(x, z, y)).toBe("water"); expect(floorAt(x, z, 6)).toBe("sand");
    expect(floorAt(q.x, q.z + 900, height(q.x, q.z + 900))).toBe("sea"); expect(bayAt(q.x, q.z + 900)).toBeNull(); expect(depthOf("coast", q.x, q.z)).toBeGreaterThan(2600);
  });
});

describe("the tide", () => {
  it("is low twice a day, never beyond its bounds, and never leaps", () => {
    let was = levelAt(0), lows = 0, low = false; for (let h = 0; h <= 24; h += 0.01) { const y = levelAt(h); expect(y).toBeGreaterThanOrEqual(LOW - 1e-9); expect(y).toBeLessThanOrEqual(HIGH + 1e-9); expect(Math.abs(y - was)).toBeLessThan(0.05); was = y; const now = y < LOW + 0.1; if (now && !low) lows++; low = now; }
    expect(lows).toBe(2); expect(levelAt(24)).toBeCloseTo(levelAt(0), 6);
  });
  it("finds most flights of the day at low or falling water", () => { expect(STARTS.filter((h) => levelAt(h) < LOW + 0.4 || turnsAt(h) < 0).length).toBeGreaterThanOrEqual(STARTS.length / 2 + 1); });
  it("comes slowly enough to get away from, and is announced long before: the gulls go up first", () => {
    let wet = 0, deep = 0, gulls = 0, t = 0; for (let h = 9; h < 13; h += pace(h) * 0.25) { t += 0.25; const y = levelAt(h); if (!gulls && gullsAt(h) > 0.4) gulls = t; if (!wet && y > LANE + 0.1) wet = t; if (!deep && y > LANE + CHEST) deep = t; }
    expect(deep - wet).toBeGreaterThan(55); expect(wet - gulls).toBeGreaterThan(35); expect(gullsAt(18)).toBe(0); expect(gullsAt(13.5)).toBe(1);
  });
});

describe("the village", () => {
  /** Everywhere one can walk to from the sand, in steps of a quarter of a metre: places in its own space and how high one stands. */
  const ways = (p: VillagePlace): { at(x: number, z: number, y?: number): boolean; many: number } => {
    const C = 0.25, seen = new Map<string, number>(), edge: [number, number, number][] = [], key = (i: number, j: number, y: number): string => i + "," + j + "," + Math.round(y / 1.5), from = to(p, 0, -56), y0 = ground(p, from.x, from.z);
    seen.set(key(0, -224, y0), y0); edge.push([0, -224, y0]);
    while (edge.length) { const [i, j, y] = edge.pop()!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (Math.abs(u) > 160 || v < -240 || v > 150) continue; const w = to(p, u * C, v * C), was = { ...w }; p.solid(w, y); if (Math.hypot(w.x - was.x, w.z - was.z) > 0.03) continue; const h = ground(p, w.x, w.z, y); if (Math.abs(h - y) > 0.42 || seen.has(key(u, v, h))) continue; seen.set(key(u, v, h), h); edge.push([u, v, h]); } }
    return { many: seen.size, at: (x, z, y) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const k of y === undefined ? [-1, 0, 1] : [Math.round(y / 1.5) - 1, Math.round(y / 1.5), Math.round(y / 1.5) + 1]) { const h = seen.get(Math.round(x / C) + a + "," + (Math.round(z / C) + b) + "," + k); if (h !== undefined && (y === undefined || Math.abs(h - y) < 0.6)) return true; } return false; } };
  };
  it("can be walked through: into every house, the church, the vault, down into the basin and up to the bell, and to all that lies there", () => {
    for (const p of all) {
      const w = ways(p), name = "village " + p.village.n; expect(w.many).toBeGreaterThan(40000);
      for (const [k, h] of p.village.houses.entries()) { const [x, z] = inHouse(h, 0.6, -0.2); expect(w.at(x, z) || w.at(...inHouse(h, -1.4, 0.4)), `${name}, house ${k}`).toBe(true); }
      expect(w.at(NAVE.x, NAVE.z - 2), name).toBe(true); expect(w.at(VAULT.x, VAULT.z + 3), name).toBe(true); expect(w.at(POOL.x, POOL.z + 1.6, -0.9), name).toBe(true); expect(w.at(QUAY_AT[0], QUAY_AT[1]), name).toBe(true);
      expect(w.at(TOWER.x - 1.8, TOWER.z - 1.6, TOWER.bell), `${name}: the bell`).toBe(true);
      for (const f of p.finds) { const [x, z] = ownOf(p.bay, f.x, f.z); let near = false; for (let a = 0; a < 24 && !near; a++) for (const r of [0.6, 1.1, 1.6]) near ||= w.at(x + Math.cos(a / 24 * 6.2832) * r, z + Math.sin(a / 24 * 6.2832) * r, f.y > 5 ? f.y : undefined); expect(near, `${name}: a ${f.kind}`).toBe(true); }
    }
  }, 60000);
  const QUAY_AT = [6, -42] as const;
  it("no walker gets into a wall, off the stair, or stuck, wherever they run", () => {
    for (const p of [all[1], all[0]]) {
      const solids: Solid[] = [(at, y) => p.solid(at, y)], blocks = blocksIn(p.village); let far = 0;
      for (let k = 0; k < 60; k++) {
        const up = k % 4 === 0, s = up ? to(p, TOWER.x - 1.9, TOWER.z - 1.8) : to(p, -30 + 60 * rand2(k, 1, 88), -50 + 78 * rand2(k, 2, 88)); let floorY = up ? TOWER.bell : 0;
        const w = newWalker(s.x, s.z, rand2(k, 3, 88) * 6.28, { ground: (x, z) => ground(p, x, z, up ? TOWER.bell : undefined) }); p.solid(w, w.y); w.y = ground(p, w.x, w.z, up ? TOWER.bell : undefined); floorY = w.y;
        for (let i = 0; i < 60 * 25; i++) {
          const turn = i % 45 === 0 ? (rand2(k * 100 + i, 4, 88) - 0.5) * 2.4 : 0; walk(w, { x: 0, y: 1, run: true, turn, tilt: 0 }, { ground: (x, z) => ground(p, x, z, w.y), firm: (x, z) => p.firm!(x, z, w.y) }, solids, 1 / 60);
          const [x, z] = ownOf(p.bay, w.x, w.z); expect(Number.isFinite(w.x + w.y + w.z)).toBe(true); expect(Math.abs(w.y - floorY), `leapt at ${x.toFixed(1)} ${z.toFixed(1)} ${w.y.toFixed(1)}`).toBeLessThan(0.75); floorY = w.y;
          for (const q of blocks) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx * q.ux + dz * q.uz) < q.a - 0.05 && Math.abs(dz * q.ux - dx * q.uz) < q.b - 0.05 && w.y + 0.45 < q.high && w.y + 1.7 > q.low) throw new Error(`in a wall at ${x.toFixed(2)} ${z.toFixed(2)}`); }
          if (w.pace > 0.6) far++;
        }
      }
      expect(far).toBeGreaterThan(60 * 60 * 25 * 0.3);
    }
  }, 60000);
  it("its stair has no gap: every step up is one that a leg can take", () => { let y = LANE, most = 0; const S = TOWER.in - 1.1, L = TOWER.in - 0.55, path: [number, number][] = [[-L, L], [L, L], [L, -L], [-L, -L], [-L, L], [0.8, L]]; for (let k = 0; k + 1 < path.length; k++) for (let t = 0; t <= 1; t += 0.01) { const h = treadAt(path[k][0] + (path[k + 1][0] - path[k][0]) * t, path[k][1] + (path[k + 1][1] - path[k][1]) * t, y); expect(Number.isFinite(h)).toBe(true); most = Math.max(most, Math.abs(h - y)); y = h; } expect(most).toBeLessThan(0.2); expect(y).toBeCloseTo(TOWER.bell, 1); expect(S).toBeGreaterThan(1); });
  it("stands out of the highest water with its tower and its gables, and its houses are under it", () => {
    for (const p of all) { let gables = 0, eaves = 0; for (const h of p.village.houses) { const top = Math.max(...h.walls.map((w) => { let y = -9; for (let t = 0.1; t < 9; t += 0.2) if (t < Math.hypot(w.bx - w.ax, w.bz - w.az)) y = Math.max(y, topAt(w, t)); return y; })); if (top > HIGH + 1) gables++; if (h.eaves < HIGH) eaves++; } expect(gables).toBeGreaterThan(5); expect(eaves).toBeGreaterThan(10); }
    expect(STONE.top).toBeGreaterThan(HIGH + 1); expect(villageOf(2)).toBe(villageOf(2));
  });
  it("stops whoever flies into it, and leaves the air over the lanes free", () => {
    const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    for (const p of all) { const at = (x: number, y: number, z: number): number => { const w = to(p, x, z); return nearestStone(w.x, y, w.z, near).d; }; expect(at(TOWER.x, 12, TOWER.z)).toBeLessThan(0); expect(at(TOWER.x, 27, TOWER.z)).toBeLessThan(0); expect(at(NAVE.x, 5, NAVE.z)).toBeLessThan(0); for (const h of p.village.houses) expect(at(h.x, 2, h.z)).toBeLessThan(0); expect(at(-3, 6, -20)).toBeGreaterThan(2); expect(at(0, 60, 0)).toBeGreaterThan(20); expect(at(TOWER.x - 14, 12, TOWER.z)).toBeGreaterThan(5); }
  });
  it("has a clock whose waves stand at the hours at which the lanes are under water, whichever way round it was built", () => {
    for (const p of [all[1], all[0]]) {
      const m = new Mould(); m.clear(p.turn, p.mirror); run(raiseVillage(m, p, height(p.x, p.z))); const dial = to(p, TOWER.x, TOWER.z - OUTER), before = to(p, TOWER.x, TOWER.z - 9), fx = dial.x - before.x, fz = dial.z - before.z, l = Math.hypot(fx, fz); let right = 0, left = 0;
      for (let k = 0; k < m.points; k++) { const y = m.at[k * 3 + 1] + height(p.x, p.z) - CLOCK.y, dx = m.at[k * 3] + p.x - dial.x, dz = m.at[k * 3 + 2] + p.z - dial.z, across = (dz * fx - dx * fz) / l, off = (dx * fx + dz * fz) / l; if (Math.hypot(across, y) < 1.05 && off > -0.105 && off < -0.075) { if (across > 0) right++; else left++; } }
      expect(p.mirror).toBe(p === all[0]); expect(right).toBeGreaterThan(100); expect(left).toBeLessThan(right * 0.5);
    }
  });
  it("finds room for all of its points, in small steps", () => {
    for (const p of all) {
      const m = new Mould(); m.clear(p.turn, p.mirror); const g = raiseVillage(m, p, height(p.x, p.z)); let steps = 0, r = g.next(); while (!r.done) { steps++; r = g.next(); }
      const { near, middle, far } = r.value, many = (a: readonly [number, number]): number => (a[1] - a[0]) / 3; expect(m.lost).toBe(0); expect(steps).toBeGreaterThan(500); expect(many(near)).toBeLessThan(40000); expect(many(middle!)).toBeLessThan(11000); expect(many(far)).toBeLessThan(3000);
      for (let k = 0; k < m.points * 3; k++) if (!Number.isFinite(m.at[k])) throw new Error("a point that is no number"); for (let k = 0; k < m.points * 4; k++) if (!Number.isFinite(m.on[k])) throw new Error("a point without its numbers");
      let wide = 0; for (let k = 0; k < m.body; k++) wide = Math.max(wide, Math.hypot(m.at[k * 3], m.at[k * 3 + 2])); expect(wide).toBeLessThan(reachOf(p));
    }
  }, 60000);
});

describe("what the water does", () => {
  const STEP = 1 / 120, none = { x: 0, y: 0, beat: 0, fold: 0 }, q = BAYS[1], spot = out({ x: q.x, z: q.z, turn: q.turn, mirror: false }, 80, -40);
  const down = (hour: number, seconds: number): { f: Flight; r: Run } => { flow(hour); const f = createFlight(SPECS.heron, { x: spot.x, z: spot.z, y: Math.max(height(spot.x, spot.z), level()) + SPECS.heron.stand + 3, heading: 0, speed: 8 }), r = freeRun(f, false); for (let i = 0; i < seconds * 120 && !f.crashed; i++) runStep(r, f, none, STEP); return { f, r }; };
  it("one can set down on the sand it has left, and in a hand of water, but not on the full bay", () => {
    expect(down(7, 6).f).toMatchObject({ crashed: false, onSand: true }); expect(down(13.5, 6).f.crashed).toBe(true);
    let h = 9.2; while (levelAt(h) < height(spot.x, spot.z) + 0.4) h += 0.02; expect(down(h, 6).f.crashed).toBe(false);
  });
  it("what stands there when it comes floats up, loses something, and can still be flown away", () => {
    const { f, r } = down(7, 6), hull = r.hull; let y = f.y, most = 0;
    for (let h = 9; h < 13.4; h += 0.002) { flow(h); for (let i = 0; i < 3; i++) standStep(r, f, { x: f.x, y: f.y, z: f.z }, 1, STEP); most = Math.max(most, Math.abs(f.y - y)); y = f.y; }
    expect(most).toBeLessThan(0.1); expect(f.crashed).toBe(false); expect(f.y - f.spec.stand).toBeCloseTo(HIGH - draught(f), 0); expect(r.tide.afloat).toBeGreaterThan(0.9); expect(r.hull).toBeLessThan(hull); expect(r.hull).toBeGreaterThan(0.29);
    for (let i = 0; i < 120 * 8; i++) runStep(r, f, { ...none, beat: 1, y: 0.3 }, STEP); expect(f.crashed).toBe(false); expect(f.y).toBeGreaterThan(HIGH + 6); expect(r.tide.afloat).toBe(0);
  });
  it("somebody on foot wades slower the deeper it is, and nowhere but in a bay", () => {
    flow(13.5); expect(depthAt(q.x, LANE, q.z)).toBeGreaterThan(CHEST * 2); expect(depthAt(q.x, TOWER.bell, q.z)).toBe(0); expect(depthAt(q.x, 0, q.z + 3000)).toBe(0); expect(depthAt(0, 0, 0)).toBe(0);
    expect(wading(0)).toBe(1); expect(wading(0.6)).toBeLessThan(0.8); expect(wading(1.2)).toBeLessThan(wading(0.6)); expect(wading(3)).toBeGreaterThan(0.2); expect(BAR).toBeGreaterThan(150);
  });
});
