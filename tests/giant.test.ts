import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";
import { newRun, runStep } from "../src/run/run";
import { raiseGiant } from "../src/render/places/giant";
import { BIRD, Mould, POINTS } from "../src/render/places/mould";
import { flock } from "../src/render/places/raise";
import { EYES, newWalker, walk, type Walker } from "../src/walk/walker";
import { out } from "../src/world/couriers";
import { height } from "../src/world/dunes";
import { isGiant, REACH, type GiantPlace } from "../src/world/giant";
import { BOW, CABIN, DECK, DOOR, frameAt, HATCH, MAST, ribsOf, skinAt, STERN, WALL } from "../src/world/giant-form";
import { hull, lies, solidAt } from "../src/world/giant-ground";
import { rand2 } from "../src/world/noise";
import { nearestStone, NET, placeIn, placesNear } from "../src/world/places";
import { drifted, type Near } from "../src/world/rocks";

const all = placesNear(0, 0, 22000), giants = all.filter(isGiant);
const sand = (x: number, z: number): number => drifted(x, z, height(x, z));
/** The ground as the game has it. */
const world = (p: GiantPlace): { ground(x: number, z: number): number } => ({ ground: (x, z) => Math.max(sand(x, z) + p.mound(x, z), p.floor!(x, z)) });
const own = (p: GiantPlace, x: number, z: number): [number, number] => { const c = Math.cos(p.turn), s = Math.sin(p.turn), dx = x - p.x, dz = z - p.z; return [(c * dx + s * dz) * (p.mirror ? -1 : 1), c * dz - s * dx]; };
/** What of it is in somebody's way who stands there, as near as an arm is thick. */
function blocked(p: GiantPlace, x: number, y: number, z: number): boolean {
  const [a, b] = own(p, x, z), h = b > (p.giant.bow.o[2] + p.giant.stern.o[2]) / 2 ? p.giant.stern : p.giant.bow;
  return [0.6, 1.2, 1.7].some((up) => { const [s, u, v] = hull(h, a, y + up, b); return solidAt(p.giant.form, h, s, u, v); });
}
/** Every way in: the two torn ends, and a door in each flank. A place outside before it and one well inside, in the world. */
function ways(p: GiantPlace): { name: string; from: { x: number; z: number }; to: { x: number; z: number } }[] {
  const { bow, stern } = p.giant, at = (h: typeof bow, s: number, x: number): { x: number; z: number } => { const u = s - h.s0; return out(p, h.o[0] + u * h.way[0] + x * h.way[1], h.o[2] + u * h.way[1] - x * h.way[0]); };
  return [{ name: "the break of the bow", from: at(bow, BOW + 7, 2), to: at(bow, 48, 2.5) }, { name: "the side door", from: at(bow, DOOR, 14), to: at(bow, DOOR, 1.5) }, { name: "the break of the stern", from: at(stern, STERN - 6, 1.5), to: at(stern, 74, 1.8) }, { name: "the torn side", from: at(stern, frameAt(31), 13), to: at(stern, frameAt(31), 1.5) }];
}
const toward = (w: Walker, x: number, z: number): number => { const a = Math.atan2(x - w.x, -(z - w.z)) - w.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };

describe("the stranded giant", () => {
  it("is rare, never near another one, on ground where one can land beside it", () => {
    expect(giants.length).toBeGreaterThan(20);
    expect(all.length / giants.length).toBeGreaterThan(4.5); expect(all.length / giants.length).toBeLessThan(7.5);
    for (const p of giants) {
      for (const o of giants) if (o !== p) expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeGreaterThan(NET);
      for (const h of p.heaps) expect(Math.hypot(h.x - p.x, h.z - p.z) + h.swept).toBeLessThan(REACH);
      // Somewhere between forty and ninety metres from its hull the sand is level enough for an aircraft.
      let best = Infinity;
      for (let q = 0; q < 32; q++) for (const far of [60, 80, 100]) { const a = q / 32 * Math.PI * 2, x = p.x + Math.cos(a) * far, z = p.z + Math.sin(a) * far, [, b] = own(p, x, z); if (Math.abs(b) > 40 && far < 100) continue; best = Math.min(best, Math.hypot(sand(x + 14, z) - sand(x - 14, z), sand(x, z + 14) - sand(x, z - 14)) / 28); }
      expect(best, `${p.i},${p.j}`).toBeLessThan(0.12);
    }
  }, 60000);

  it("can be walked into from every side, in the dark as in the light", () => {
    for (const p of giants.slice(0, 10)) for (const way of ways(p)) {
      const w = newWalker(way.from.x, way.from.z, 0, world(p)), name = `${p.i},${p.j}: ${way.name}`;
      expect(p.shelter!(w.x, w.z), name).toBe(0); expect(p.dark!(w.x, w.z), name).toBe(0);
      let t = 0;
      for (; t < 30 && Math.hypot(w.x - way.to.x, w.z - way.to.z) > 0.8; t += 1 / 30) walk(w, { x: 0, y: 1, run: false, turn: toward(w, way.to.x, way.to.z) * 0.2, tilt: 0 }, world(p), [p.solid], 1 / 30);
      expect(t, name).toBeLessThan(16);
      expect(p.shelter!(way.to.x, way.to.z), name).toBeGreaterThan(0.1);
    }
  }, 60000);

  it("nobody gets stuck in it, through a wall or under a beam, however they walk", () => {
    let minutes = 0;
    for (const [n, p] of giants.slice(0, 6).entries()) for (const [m, way] of ways(p).entries()) for (let who = 0; who < 3; who++) {
      const dice = (k: number): number => rand2(n * 97 + m * 13 + who, k, 777), g = world(p), w = newWalker(who ? way.to.x : way.from.x, who ? way.to.z : way.from.z, dice(0) * 6.28, g), name = `${p.i},${p.j}: ${way.name} ${who}`;
      let heading = dice(1) * 6.28, held = 0, last = { x: w.x, z: w.z }, high = w.y;
      for (let t = 0; t < 60; t += 1 / 30) {
        const beat = Math.floor(t / 2.5);
        // Everybody goes their own way for a while, and turns when a wall is there.
        heading = beat * 2.4 + dice(2 + beat) * 6.28;
        if (who === 2 && beat % 3) heading = Math.atan2(way.to.x - w.x, -(way.to.z - w.z));
        const a = heading - w.yaw;
        walk(w, { x: 0, y: 1, run: dice(100 + beat) < 0.5, turn: Math.atan2(Math.sin(a), Math.cos(a)) * 0.25, tilt: 0 }, g, [p.solid], 1 / 30);
        if (Math.hypot(w.x - p.x, w.z - p.z) > REACH + 5) { w.x = way.to.x; w.z = way.to.z; w.y = g.ground(w.x, w.z); high = w.y; last = { x: w.x, z: w.z }; }
        expect(blocked(p, w.x, g.ground(w.x, w.z), w.z), `${name} at ${t.toFixed(1)} s, ${own(p, w.x, w.z).map((v) => v.toFixed(2))}`).toBe(false);
        // Nor does the floor jump under one's feet.
        expect(Math.abs(w.y - high), `${name} at ${t.toFixed(1)} s, ${own(p, w.x, w.z).map((v) => v.toFixed(2))}`).toBeLessThan(0.22); high = w.y;
        // In four seconds one is somewhere else, or could be: from everywhere there is a way on.
        if (t - held > 4) {
          let free = 0;
          if (Math.hypot(w.x - last.x, w.z - last.z) < 0.5) { for (let q = 0; q < 12; q++) { const at = { x: w.x + Math.sin(q / 12 * 6.28) * 0.5, z: w.z - Math.cos(q / 12 * 6.28) * 0.5 }, to = { ...at }; p.solid(to, w.y); if (Math.hypot(to.x - at.x, to.z - at.z) < 0.1) free++; } expect(free, `${name} at ${t.toFixed(1)} s, ${own(p, w.x, w.z).map((v) => v.toFixed(2))}`).toBeGreaterThan(2); }
          held = t; last = { x: w.x, z: w.z };
        }
      }
      minutes++;
    }
    expect(minutes).toBe(72);
  }, 110000);

  it("has room for a head and two shoulders wherever one can go", () => {
    for (const p of giants.slice(0, 6)) {
      const g = world(p); let inside = 0;
      for (let k = 0; k < 6000; k++) {
        const x = p.x + (rand2(k, 1, 778) - 0.5) * 150, z = p.z + (rand2(k, 2, 778) - 0.5) * 150, at = { x, z };
        p.solid(at, 0);
        if (p.shelter!(at.x, at.z) <= 0) continue;
        inside++;
        const y = g.ground(at.x, at.z), [a, b] = own(p, at.x, at.z), h = b > (p.giant.bow.o[2] + p.giant.stern.o[2]) / 2 ? p.giant.stern : p.giant.bow, [s, u, v] = hull(h, a, y + 2.1, b);
        expect(solidAt(p.giant.form, h, s, u, v), `${p.i},${p.j} at ${s.toFixed(1)}, ${u.toFixed(1)}`).toBe(false);
      }
      expect(inside).toBeGreaterThan(150);
    }
  }, 60000);

  it("is light at its ends and dark in its cabin, and shelters whoever is well inside", () => {
    for (const p of giants.slice(0, 10)) {
      const { bow, stern } = p.giant, at = (h: typeof bow, s: number, x: number): [number, number] => { const [X, , Z] = lies(h, s, x, h.stern ? 1 : DECK), w = out(p, X, Z); return [w.x, w.z]; }, name = `${p.i},${p.j}`;
      expect(p.dark!(...at(bow, 52, 1)), name).toBeLessThan(0.1);
      expect(p.dark!(...at(bow, (CABIN + WALL) / 2, HATCH.x + 1.4)), name).toBeGreaterThan(0.97);
      expect(p.shelter!(...at(bow, 44, 0.8 + 1)), name).toBe(1); expect(p.shelter!(...at(bow, 16, -1)), name).toBe(1); expect(p.shelter!(...at(stern, 92, 0)), name).toBeGreaterThan(0.9);
      expect(p.shelter!(p.x, p.z), name).toBe(0);
      // Neither ever jumps from one step to the next.
      for (let s = CABIN + 1; s < BOW + 6; s += 0.2) { const [x, z] = at(bow, s, HATCH.x), [q, r] = at(bow, s + 0.2, HATCH.x); expect(Math.abs(p.dark!(x, z) - p.dark!(q, r)), `${name} at ${s.toFixed(1)}`).toBeLessThan(0.25); expect(Math.abs(p.shelter!(x, z) - p.shelter!(q, r)), `${name} at ${s.toFixed(1)}`).toBeLessThan(0.2); }
    }
  }, 60000);

  it("keeps three to five things within reach, the rare one where it is darkest", () => {
    let rare = 0;
    for (const p of giants) {
      expect(p.finds.length).toBeGreaterThan(2); expect(p.finds.length).toBeLessThan(6);
      for (const f of p.finds.slice(0, giants.indexOf(p) < 8 ? 9 : 0)) {
        const name = `${p.i},${p.j}: ${f.kind}`, g = world(p), at = { x: f.x, z: f.z };
        expect(f.y - g.ground(f.x, f.z), name).toBeGreaterThan(0.03); expect(f.y - g.ground(f.x, f.z), name).toBeLessThan(0.3);
        p.solid(at, 0); expect(Math.hypot(Math.hypot(at.x - f.x, at.z - f.z), EYES), name).toBeLessThan(2.1);
        if (f.kind === "rare") expect(p.dark!(f.x, f.z), name).toBeGreaterThan(0.97);
      }
      if (p.finds.some((f) => f.kind === "rare")) rare++;
    }
    expect(rare / giants.length).toBeGreaterThan(0.35); expect(rare / giants.length).toBeLessThan(0.85);
  }, 60000);

  it("is as solid as rock for whoever flies, and open between its two halves", () => {
    const o: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    for (const p of giants.slice(0, 8)) {
      const { bow, stern, form } = p.giant, name = `${p.i},${p.j}`, near = (h: typeof bow, s: number, x: number, y: number): number => { const [X, Y, Z] = lies(h, s, x, y), w = out(p, X, Z); return p.stone!(w.x, Y, w.z); };
      for (const h of [bow, stern]) for (const s of h.stern ? [72, 90, 108] : [12, 30, 50]) for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2, [x, y] = skinAt(s, a);
        expect(Math.abs(near(h, s, x, y)), `${name} at ${s}, ${k}`).toBeLessThan(0.6); expect(near(h, s, x * 0.6, y * 0.6), name).toBeLessThan(-0.4);
        // (Not where a wing stands off from it.)
        if (Math.cos(a) < 0.2 && s !== 50) expect(near(h, s, x * 2.2, y * 2.2), name).toBeGreaterThan(0.3);
      }
      for (const m of MAST.slice(1)) expect(near(bow, m[2], m[0], m[1]), name).toBeLessThan(0);
      for (const r of ribsOf(form.seed)) expect(near(bow, r.from[2], r.from[0], r.from[1]), name).toBeLessThan(0.2);
      // Through the gap, across both: always some metres to either side.
      const [ax, , az] = lies(bow, BOW, 0, 0), [bx, , bz] = lies(stern, STERN, 0, 0), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      for (let t = -30; t <= 30; t += 0.5) { const w = out(p, mx + t, mz + t * 0.10); if (t > 9 && t < 32) continue; expect(p.stone!(w.x, sand(w.x, w.z) + 6, w.z), `${name}: ${t} in the gap`).toBeGreaterThan(2.5); }
      // Nor does it seem nearer from afar than it is, on the way there from any side.
      for (let q = 0; q < 24; q++) { const a = q / 24 * Math.PI * 2, y = sand(p.x, p.z) + 6; let was = p.stone!(p.x + Math.sin(a) * 220, y, p.z + Math.cos(a) * 220); expect(was, name).toBeGreaterThan(120); for (let r = 218; r > 100; r -= 2) { const d = p.stone!(p.x + Math.sin(a) * r, y, p.z + Math.cos(a) * r); expect(Math.abs(d - was), `${name} ${q} at ${r}`).toBeLessThan(6); was = d; } }
      // It never leaps, and points away from what is near.
      for (let k = 0; k < 400; k++) {
        const x = p.x + (rand2(k, 1, 781) - 0.5) * 180, z = p.z + (rand2(k, 2, 781) - 0.5) * 180, y = sand(p.x, p.z) + rand2(k, 3, 781) * 30 - 2, d = p.stone!(x, y, z), e = 0.3;
        // (Some 25 m off it changes over from exactly to roughly: then it may seem nearer than it is, but never farther away.)
        const slack = d < 18 ? 1 : 10; expect(Math.abs(p.stone!(x + e, y, z) - d), name).toBeLessThan(slack); expect(Math.abs(p.stone!(x, y + e, z) - d), name).toBeLessThan(slack);
        if (Math.hypot(x - p.x, z - p.z) < REACH) { placeIn(p.i, p.j); nearestStone(x, y, z, o); if (d < 6) { expect(o.d).toBeLessThanOrEqual(d); expect(Math.hypot(o.nx, o.ny, o.nz)).toBeCloseTo(1, 3); } }
      }
    }
  }, 60000);

  it("whoever flies into its flank is broken by it, and does not come out on the other side", () => {
    for (const p of giants.slice(0, 5)) {
      placeIn(p.i, p.j);
      const { bow } = p.giant, at = (x: number): { x: number; y: number; z: number } => { const [X, Y, Z] = lies(bow, 28, x, 0), w = out(p, X, Z); return { x: w.x, y: Y, z: w.z }; }, from = at(-90), to = at(0), f = createFlight(HERON, { x: from.x, z: from.z, y: to.y, heading: Math.atan2(to.x - from.x, -(to.z - from.z)), speed: 45 }), run = newRun(f, f.heading, 1, 5000);
      let least = 1, through = false;
      for (let i = 0; i < 700 && !run.end; i++) { runStep(run, f, { x: 0, y: 0, beat: 0, fold: 0 }, 1 / 120); if (least > 0.99) f.y = to.y; least = Math.min(least, run.hull); const [, b] = own(p, f.x, f.z), [a] = own(p, f.x, f.z); if (a > 9 && b > -50 && b < -15 && least > 0.99) through = true; }
      expect(through, `${p.i},${p.j}`).toBe(false); expect(run.end === "crashed" || least < 0.99, `${p.i},${p.j}`).toBe(true);
    }
  }, 60000);

  it("is built within its budget, whole and sound, its plainest form first", () => {
    for (const p of giants.slice(0, 5)) {
      const name = `${p.i},${p.j}`, zero = sand(p.x, p.z) + p.mound(p.x, p.z), m = new Mould(), on = (x: number, z: number): number => sand(p.x + x, p.z + z) + p.mound(p.x + x, p.z + z) - zero;
      m.clear(p.turn, p.mirror); m.lie(on, on);
      const work = raiseGiant(m, p, zero, flock); let steps = 0, early = Infinity, r = work.next();
      for (; !r.done; r = work.next()) { steps++; if (m.first && early === Infinity) early = steps; }
      const { near, middle, far, birds, cast } = r.value, many = (a: readonly [number, number]): number => (a[1] - a[0]) / 3;
      expect(m.lost, name).toBe(0); expect(m.points, name).toBeLessThan(POINTS - 600);
      expect(many(near), name).toBeLessThan(60000); expect(many(near), name).toBeGreaterThan(30000); expect(many(middle!), name).toBeLessThan(12000); expect(many(far), name).toBeLessThan(5000);
      // The far form is there long before the rest, and needs nothing that comes later.
      expect(early / steps, name).toBeLessThan(0.15); expect(m.first!.corners).toBe(far[1]);
      for (let i = far[0]; i < far[1]; i++) expect(m.index[i]).toBeLessThan(m.first!.points);
      // Every one of them has the birds with it.
      const flying = (a: readonly [number, number]): number => { let n = 0; for (let i = a[0]; i < a[1]; i++) if ((m.how[m.index[i] * 4] & 15) === BIRD) n++; return n; };
      for (const form of [near, middle!, far]) expect(flying(form), name).toBe(birds[1] - birds[0]);
      expect(flying(cast), name).toBe(0);
      for (let k = 0; k < m.points; k++) { for (let c = 0; c < 3; c++) if (!Number.isFinite(m.at[k * 3 + c])) throw new Error(name + ": a place that is no number"); for (let c = 0; c < 4; c++) if (!Number.isFinite(m.on[k * 4 + c])) throw new Error(name + ": a point without its numbers"); }
    }
  }, 60000);

  it("is worked out in small steps", () => {
    const far = placesNear(130000, 0, 9000).find(isGiant)!; let steps = 0;
    for (const _ of far.giant.ready()) steps++;
    expect(steps).toBeGreaterThan(800);
  }, 60000);
});
