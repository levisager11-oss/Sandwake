import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { CRAFTS, HERON, SPECS, type Craft } from "../src/flight/spec";
import { BIRD, Mould, POINTS } from "../src/render/places/mould";
import { looms, raiseObservatory, SEEN } from "../src/render/places/observatory";
import { flock } from "../src/render/places/raise";
import { newRun, runStep } from "../src/run/run";
import { EYES, newWalker, walk, type Underfoot, type Walker } from "../src/walk/walker";
import { heading, out } from "../src/world/couriers";
import { height } from "../src/world/dunes";
import { lies } from "../src/world/giant-ground";
import { crackAt, height as landHeight, LEVELLED, LOOKOUT, VOLCANO } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { isObservatory, REACH } from "../src/world/observatory";
import { angleOf, CRACK, crackAt as partedAt, deg, DOOR, FOOT, GALLERY, HIGH, houseAt, HOUSE, INNER, OPEN, outer, roomAt, STAIR, stairAt, STEPS, stepsAt, tubeAt } from "../src/world/observatory-form";
import { solidAt } from "../src/world/observatory-ground";
import { landmark, nearestStone, NET, placeIn, placesNear } from "../src/world/places";
import type { Near } from "../src/world/rocks";

/** How high the ground was before anybody built there: x, z, m. */
const WAS = [[80500, 3000, 641.3437547774598], [80300, 3100, 620.2509737587384], [80010, 3020, 745.1244664730143], [79000, 2500, 555.7298166967697], [76000, 5000, 187.10918206738233]] as const;
const all = placesNear(LOOKOUT.x, LOOKOUT.z, 200), p = all.find(isObservatory)!, { level } = p.home;
/** The ground as the game has it for somebody who walks: the floor under their feet. */
const under = (w: { y: number } | null): Underfoot => ({ ground: (x, z) => Math.max(height(x, z), p.floor!(x, z, w?.y)), firm: (x, z) => p.firm!(x, z, w?.y) });
const own = (x: number, z: number): [number, number] => { const c = Math.cos(p.turn), s = Math.sin(p.turn), dx = x - p.x, dz = z - p.z; return [c * dx + s * dz, c * dz - s * dx]; };
const toward = (w: Walker, x: number, z: number): number => { const a = Math.atan2(x - w.x, -(z - w.z)) - w.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
type Way = readonly (readonly [number, number])[];
const from = (x: number, z: number): Walker => { const a = out(p, x, z); return newWalker(a.x, a.z, 0, under(null)); };
/** Walks from spot to spot; gives back how long it took, or Infinity. */
function go(w: Walker, way: Way, seen?: (w: Walker) => void): number {
  const g = under(w); let t = 0;
  for (const [x, z] of way) {
    const to = out(p, x, z), since = t;
    for (; Math.hypot(w.x - to.x, w.z - to.z) > 0.35; t += 1 / 30) { if (t - since > 40) return Infinity; walk(w, { x: 0, y: 1, run: false, turn: toward(w, to.x, to.z) * 0.25, tilt: 0 }, g, [p.solid], 1 / 30); seen?.(w); }
  }
  return t;
}
/** Whether something of it is in somebody's way who stands there. */
const blocked = (x: number, y: number, z: number): boolean => { const [a, b] = own(x, z); return [0.6, 1.1, 1.7].some((up) => solidAt(p.home, a, y - level + up, b)); };
const round = (a: number, r: number): [number, number] => [Math.sin(a) * r, -Math.cos(a) * r];
const UP: Way = [[STEPS.x, -36], [STEPS.x, STEPS.z1 + 1]], IN: Way = [[-2.9, -9], round(DOOR.a, 4.3), [-0.6, -2.4]], STAIRS: Way = [[-0.2, -4.6], ...Array.from({ length: 24 }, (_, k) => round(STAIR.from + (STAIR.to - STAIR.from) * (k + 0.5) / 24, 4.66)), round(STAIR.to + deg(9), 4.6)], OUT: Way = [[-2.6, 1.6], [-1.6, 3.8], [0, 4.6], round(GALLERY.door, 7.05), round(deg(150), 7.05), round(deg(214), 7.05), round(GALLERY.door, 7.05)];
const door = lies(houseAt(0), -HOUSE.z - 0.9, 0.9, 0), hall = lies(houseAt(0), -1.6, 0.2, 0), end = lies(houseAt(0), 1.3, -0.6, 0), HOME: Way = [[12.6, -1.5], [12.8, 3.4], [door[0], door[2]], [hall[0], hall[2]], [end[0], end[2]]];

describe("the observatory on the volcano", () => {
  it("is there once, on the rim, and nothing else has changed there but the ground it stands on", () => {
    expect(all.filter(isObservatory).length).toBe(1); expect(p.x).toBe(LOOKOUT.x); expect(p.z).toBe(LOOKOUT.z);
    expect(placesNear(VOLCANO.x, VOLCANO.z, 9000).filter(isObservatory).length).toBe(1); expect(placesNear(0, 0, 9000).some(isObservatory)).toBe(false);
    // (Well inside its square of the net, or an aircraft would fly through its wall.)
    const mx = (p.i + 0.5 + (p.j & 1) * 0.5) * NET, mz = (p.j + 0.5) * NET; expect(NET / 2 - Math.abs(p.x - mx)).toBeGreaterThan(REACH + 60); expect(NET / 2 - Math.abs(p.z - mz)).toBeGreaterThan(REACH + 60);
    expect(landmark(p.x + 9000, p.z)).toBe(p); expect(landmark(p.x - 12000, p.z)).toBeNull();
    for (const [x, z, was] of WAS) expect(landHeight("black", x, z)).toBe(was);
    for (let q = 0; q < 40; q++) expect(crackAt(p.x + Math.cos(q) * q, p.z + Math.sin(q) * q).hot).toBe(0);
    // It looks out to where the sun goes down.
    expect(Math.sin(p.turn)).toBeLessThan(-0.98);
  });

  it("has a level ledge to land on, and no step in the ground round it", () => {
    const [ledge] = LEVELLED, h: number[] = [];
    for (let q = 0; q < 300; q++) { const r = 22.4 * Math.sqrt(q / 300); h.push(height(ledge.x + Math.cos(q * 2.4) * r, ledge.z + Math.sin(q * 2.4) * r)); }
    expect(Math.max(...h) - Math.min(...h)).toBeLessThan(0.01);
    for (let x = -60; x < 60; x += 1.5) for (let z = -100; z < 13; z += 1.5) { const a = out(p, x, z), b = out(p, x + 0.5, z), c = out(p, x, z + 0.5), y = height(a.x, a.z); expect(Math.abs(height(b.x, b.z) - y)).toBeLessThan(0.62); expect(Math.abs(height(c.x, c.z) - y)).toBeLessThan(0.62); }
  });

  it("can be explored: up the steps, in, up the stair, out onto the gallery, and all the way back", () => {
    const w = from(-2.6, -44);
    expect(p.shelter!(w.x, w.z, w.y)).toBe(0); expect(p.dark!(w.x, w.z, w.y)).toBe(0);
    let slid = 0; expect(go(w, UP, (v) => { slid = Math.max(slid, v.slide); })).toBeLessThan(35); expect(slid).toBeLessThan(0.02); expect(w.y - level).toBeCloseTo(0.07, 1);
    expect(go(w, IN), "in").toBeLessThan(20); expect(p.shelter!(w.x, w.z, w.y)).toBeGreaterThan(0.5); expect(p.dark!(w.x, w.z, w.y)).toBeGreaterThan(0.3);
    let slow = 9; expect(go(w, STAIRS, (v) => { if (v.y - level > 1 && v.y - level < 8) slow = Math.min(slow, v.pace); }), "up").toBeLessThan(40); expect(w.y - level).toBeCloseTo(HIGH, 1); expect(slow).toBeGreaterThan(0.9);
    expect(go(w, OUT), "out").toBeLessThan(30); expect(w.y - level).toBeCloseTo(HIGH - 0.05, 1); expect(p.shelter!(w.x, w.z, w.y)).toBe(0); expect(p.dark!(w.x, w.z, w.y)).toBe(0);
    expect(go(w, [...OUT].reverse()), "in again").toBeLessThan(30); expect(go(w, [...STAIRS].reverse()), "down").toBeLessThan(45); expect(w.y - level).toBeCloseTo(FOOT, 1);
    expect(go(w, [...IN].reverse()), "out again").toBeLessThan(20);
    expect(go(w, HOME), "to the house").toBeLessThan(40); expect(w.y - level).toBeLessThan(-0.3); expect(p.shelter!(w.x, w.z, w.y)).toBeGreaterThan(0.3);
    expect(go(w, [...HOME].reverse()), "back").toBeLessThan(40); expect(go(w, [[-2.55, -18], ...[...UP].reverse(), [-2.6, -44]]), "down to the ledge").toBeLessThan(50); expect(w.y - level).toBeLessThan(-7);
  });

  it("nobody gets stuck there, through a wall or off its floors, however they walk", () => {
    for (const [m, start] of ([UP, [...UP, ...IN], [...UP, ...IN, ...STAIRS], [...UP, ...IN, ...STAIRS, ...OUT], [...UP, [-2.9, -9], ...HOME]] as Way[]).entries()) for (let who = 0; who < 4; who++) {
      const dice = (k: number): number => rand2(m * 13 + who, k, 877), w = from(-2.6, -44), g = under(w), name = `${m} ${who}`;
      expect(go(w, start), name).toBeLessThan(200);
      let held = 0, last = { x: w.x, z: w.z }, high = w.y;
      for (let t = 0; t < 45; t += 1 / 30) {
        const beat = Math.floor(t / 2.5), turn = beat * 2.4 + dice(2 + beat) * 6.28 - w.yaw;
        walk(w, { x: 0, y: 1, run: dice(100 + beat) < 0.5, turn: Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.25, tilt: 0 }, g, [p.solid], 1 / 30);
        const [X, Z] = own(w.x, w.z), where = `${name} at ${t.toFixed(1)} s: ${X.toFixed(2)}, ${Z.toFixed(2)}, ${(w.y - level).toFixed(2)} up`;
        if (Math.hypot(X, Z) > REACH - 3 || Math.abs(X) > 19 || Z > 19) break;
        expect(blocked(w.x, g.ground(w.x, w.z), w.z), where).toBe(false);
        // Nor does the floor jump under one's feet: nobody falls from the platform or down a hollow stair.
        expect(Math.abs(w.y - high), where).toBeLessThan(0.24); high = w.y;
        if (t - held > 4) {
          let free = 0;
          if (Math.hypot(w.x - last.x, w.z - last.z) < 0.5) { for (let q = 0; q < 12; q++) { const b = { x: w.x + Math.sin(q / 12 * 6.28) * 0.5, z: w.z - Math.cos(q / 12 * 6.28) * 0.5 }, to = { ...b }; p.solid(to, w.y); if (Math.hypot(to.x - b.x, to.z - b.z) < 0.1) free++; } expect(free, where).toBeGreaterThan(1); }
          held = t; last = { x: w.x, z: w.z };
        }
      }
    }
  }, 60000);

  it("nobody walks over the edge into the crater from there", () => {
    for (const x of [-7, -5, -3, 0, 4]) { const w = from(x, 9.5), g = under(w); let t = 0; for (; t < 20; t += 1 / 30) { const to = out(p, x, 60); walk(w, { x: 0, y: 1, run: true, turn: toward(w, to.x, to.z) * 0.25, tilt: 0 }, g, [p.solid], 1 / 30); } expect(own(w.x, w.z)[1], String(x)).toBeLessThan(19); expect(w.y - level, String(x)).toBeGreaterThan(-3); }
  });

  it("is dark in the room and light under the open dome, and neither ever leaps", () => {
    const dark = (x: number, z: number, y: number): number => { const a = out(p, x, z); return p.dark!(a.x, a.z, level + y); }, deep = (x: number, z: number, y: number): number => { const a = out(p, x, z); return p.shelter!(a.x, a.z, level + y); };
    expect(dark(-2.6, 2.4, FOOT)).toBeGreaterThan(0.6); expect(dark(0, 3.8, HIGH)).toBeLessThan(0.3); expect(dark(-3, -9, 0.07)).toBe(0);
    expect(deep(2, 2, FOOT)).toBe(1); expect(deep(2, -3, HIGH)).toBeGreaterThan(0.6); expect(deep(0, 7, HIGH)).toBe(0);
    for (const y of [FOOT, HIGH]) for (let a = 0; a < 6.28; a += 0.05) { const [x, z] = round(a, 2.6), [u, v] = round(a + 0.05, 2.6); if ([[x, z], [u, v]].some(([c, d]) => { const q = out(p, c, d), to = { ...q }; p.solid(to, level + y); return Math.hypot(to.x - q.x, to.z - q.z) > 0.01; })) continue; // (where one can stand)
      expect(Math.abs(dark(x, z, y) - dark(u, v, y)), `${a.toFixed(2)} ${y}`).toBeLessThan(0.25); expect(Math.abs(deep(x, z, y) - deep(u, v, y)), `${a.toFixed(2)} ${y}`).toBeLessThan(0.25); }
  });

  it("holds five things within reach, one of them rare", () => {
    expect(p.finds.length).toBe(5); expect(p.finds.filter((f) => f.kind === "rare").length).toBe(1);
    for (const f of p.finds) {
      const on = p.floor!(f.x, f.z, f.y), base = on > -1e9 ? on : height(f.x, f.z), to = { x: f.x, z: f.z }, name = `${f.kind} at ${own(f.x, f.z).map((v) => v.toFixed(1))}`;
      expect(f.y - base, name).toBeGreaterThan(0.03); expect(f.y - base, name).toBeLessThan(1.15);
      p.solid(to, base); expect(Math.hypot(to.x - f.x, to.z - f.z, base + EYES - f.y), name).toBeLessThan(2.1);
      // It lies on something, and not in it.
      const [x, z] = own(f.x, f.z); expect(solidAt(p.home, x, f.y - level + 0.02, z), name).toBe(false);
    }
  });

  it("is as solid as rock for whoever flies", () => {
    const o: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, near = (x: number, y: number, z: number): number => { const a = out(p, x, z); return p.stone!(a.x, level + y, a.z); };
    for (let q = 0; q < 24; q++) for (const y of [0.5, 3, 6]) { const a = q / 24 * 6.283, [x, z] = round(a, outer(y)); expect(Math.abs(near(x, y, z)), `${q} ${y}`).toBeLessThan(0.1); expect(near(x * 0.6, y, z * 0.6)).toBeLessThan(-1.5); if (z < 0) expect(near(x * 2.4, y, z * 2.4)).toBeGreaterThan(3); }
    expect(near(0, 16, 0)).toBeLessThan(0); expect(near(0, 19, 0)).toBeGreaterThan(1.5); { const [x, y, z] = tubeAt(5.7); expect(near(x, y, z)).toBeLessThan(0); }
    { const [x, y, z] = lies(houseAt(0), 0, 0, 1.5); expect(near(x, y, z)).toBeLessThan(-1); }
    placeIn(p.i, p.j);
    for (let k = 0; k < 900; k++) {
      const x = p.x + (rand2(k, 1, 881) - 0.5) * 90, z = p.z + (rand2(k, 2, 881) - 0.5) * 90, y = level + rand2(k, 3, 881) * 26, d = p.stone!(x, y, z), e = 0.3;
      for (const [a, b, c] of [[e, 0, 0], [0, e, 0], [0, 0, e]]) expect(Math.abs(p.stone!(x + a, y + b, z + c) - d), `${own(x, z)} ${y - level}`).toBeLessThan(d > 12 ? 3 : d > 0 ? 0.75 : 1.8);
      nearestStone(x, y, z, o); if (d < 6) { expect(o.d).toBeLessThanOrEqual(d); expect(Math.hypot(o.nx, o.ny, o.nz)).toBeCloseTo(1, 3); }
    }
    // Whoever flies into the tower is broken by it.
    const a = out(p, 0, -100), f = createFlight(HERON, { x: a.x, z: a.z, y: level + 6, heading: heading(p, Math.PI), speed: 45 }), run = newRun(f, f.heading, 1, 5000); let least = 1;
    for (let i = 0; i < 700 && !run.end; i++) { runStep(run, f, { x: 0, y: 0, beat: 0, fold: 0 }, 1 / 120); if (least > 0.99) f.y = level + 6; least = Math.min(least, run.hull); if (least > 0.99) expect(own(f.x, f.z)[1]).toBeLessThan(8); }
    expect(run.end === "crashed" || least < 0.99).toBe(true);
  }, 30000);

  it("is built within its budget, whole and sound, its plainest form first", () => {
    const m = new Mould(); m.clear(p.turn, p.mirror); m.lie(() => 0, () => 0);
    const work = raiseObservatory(m, p, level, flock); let steps = 0, early = Infinity, r = work.next();
    for (; !r.done; r = work.next()) { steps++; if (m.first && early === Infinity) early = steps; }
    const { near, middle, far, birds, cast } = r.value, many = (a: readonly [number, number]): number => (a[1] - a[0]) / 3;
    expect(m.lost).toBe(0); expect(m.points).toBeLessThan(POINTS - 600);
    expect(many(near)).toBeLessThan(62000); expect(many(near)).toBeGreaterThan(35000); expect(many(middle!)).toBeLessThan(12000); expect(many(far)).toBeLessThan(3000);
    expect(early / steps).toBeLessThan(0.05); expect(m.first!.corners).toBe(far[1]);
    for (let i = far[0]; i < far[1]; i++) expect(m.index[i]).toBeLessThan(m.first!.points);
    const flying = (a: readonly [number, number]): number => { let n = 0; for (let i = a[0]; i < a[1]; i++) if ((m.how[m.index[i] * 4] & 15) === BIRD) n++; return n; };
    for (const form of [near, middle!, far]) expect(flying(form)).toBe(birds[1] - birds[0]);
    expect(flying(cast)).toBe(0);
    let bad = 0; for (let k = 0; k < m.points; k++) { if (!Number.isFinite(m.at[k * 3] + m.at[k * 3 + 1] + m.at[k * 3 + 2] + m.on[k * 4] + m.on[k * 4 + 1] + m.on[k * 4 + 2] + m.on[k * 4 + 3])) bad++; if ((m.how[k * 4] & 15) !== BIRD && Math.hypot(m.at[k * 3], m.at[k * 3 + 2]) > REACH) throw new Error(`too far out: ${m.own(k)}`); }
    expect(bad).toBe(0);
  }, 30000);

  it("only ever grows as one comes nearer, and is itself where one could land", () => {
    for (let d = SEEN; d > 20; d -= 20) for (const c of [0, 1]) expect(looms(d - 20)[c] / (d - 20), String(d)).toBeGreaterThan(looms(d)[c] / d);
    expect(looms(500)).toEqual([1, 1]);
  });

  it("agrees with itself: rooms, stair, crack", () => {
    expect(roomAt(p.home, 0, 2, 0)).toBe("hall"); expect(roomAt(p.home, 0, HIGH + 1, 0)).toBe("dome"); expect(roomAt(p.home, 0, 2, -9)).toBeNull(); expect(roomAt(p.home, 0, HIGH + 1, 7.2)).toBeNull();
    expect(stairAt(STAIR.from)).toBeCloseTo(FOOT, 6); expect(stairAt(STAIR.to)).toBeCloseTo(HIGH, 6); expect(HIGH - 0.3 - stairAt(OPEN)).toBeGreaterThan(2.0); expect(INNER - STAIR.in).toBeGreaterThan(1.4);
    expect(stepsAt(STEPS.z0)).toBeCloseTo(LEVELLED[0].y - level + 0.04, 1); for (let y = 0; y < 9; y += 0.05) { const c = partedAt(y); expect(c.half).toBeLessThan(0.25); expect(Math.abs(c.a - CRACK.a)).toBeLessThan(0.15); } expect(angleOf(1, 0)).toBeCloseTo(Math.PI / 2, 9);
  });
});

describe("the ledge below the observatory", () => {
  const [ledge] = LEVELLED;
  /** Comes in from `from` degrees, some 40 m above the ledge, holds towards it, and pulls up over it. */
  function comeIn(c: Craft, from: number): { stands: boolean; far: number; harm: number } {
    const a = deg(from), x = ledge.x + Math.cos(a) * 330, z = ledge.z + Math.sin(a) * 330, spec = SPECS[c], f = createFlight(spec, { x, z, y: Math.max(height(x, z) + 34, ledge.y + 42), heading: Math.atan2(ledge.x - x, -(ledge.z - z)), speed: 40 }), run = newRun(f, f.heading, 1, 9000);
    for (let t = 0; t < 60 && !run.end && !(f.onSand && f.rest > 0.9); t += 1 / 120) {
      const dx = ledge.x - f.x, dz = ledge.z - f.z, d = Math.hypot(dx, dz), way = Math.atan2(dx, -dz) - f.heading, off = Math.atan2(Math.sin(way), Math.cos(way)), sinks = (ledge.y + spec.stand + 8 - f.y) / Math.max(30, d - 60), low = d < 80 || f.onSand;
      runStep(run, f, { x: d > 45 ? Math.max(-1, Math.min(1, off * 2.5)) : 0, y: low ? 0.8 : Math.max(-0.7, Math.min(0.6, (sinks - f.vy / Math.max(10, Math.hypot(f.vx, f.vz))) * 3)), beat: !low && f.vy / 40 < sinks - 0.05 ? 0.6 : 0, fold: 0 }, 1 / 120);
    }
    return { stands: f.onSand && f.rest > 0.9 && !f.crashed, far: Math.hypot(f.x - ledge.x, f.z - ledge.z), harm: 1 - run.hull };
  }
  it("has room for every aircraft, from all sides on which there is air", () => {
    for (const c of CRAFTS) {
      const all = [100, 130, 160, 180, 200, 230, 260].map((from) => comeIn(c, from)), good = all.filter((q) => q.stands && q.far < 60 && q.harm < 0.3);
      expect(good.length, `${c}: ${all.map((q) => `${q.stands ? "stands" : "-"} ${q.far.toFixed(0)} m ${q.harm.toFixed(2)}`).join(", ")}`).toBeGreaterThan(3);
    }
  }, 30000);
});
