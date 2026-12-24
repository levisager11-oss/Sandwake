import { describe, expect, it } from "vitest";
import { ACROSS, survey, type Site } from "../src/render/havens/site";
import { CLOTH, CORNERS, Kit, LAMP, POINTS, POLE, ROPE, SAND, STARES, TURN, WOOD } from "../src/render/havens/kit";
import { CROWD } from "../src/render/havens/people";
import { plan } from "../src/render/havens/plan";
import { Soft } from "../src/render/havens/soft";
import { createHavens } from "../src/render/havens";
import { havensNear, type Haven } from "../src/world/havens";
import { drifted, nearest, type Near } from "../src/world/rocks";
import { height } from "../src/world/dunes";
import { Vector3 } from "three";

const all = havensNear(0, 0, 40000);
const run = <T>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const seedOf = (h: Haven): number => (h.i * 7919 + h.j * 104729) | 0;
const raise = (h: Haven, fine: number): { k: Kit; s: Site; soft: Soft } => {
  const s = run(survey(h)), k = new Kit(0), soft = new Soft();
  k.clear(seedOf(h), fine); k.use(0, 0, 0.5); run(plan(k, s)); run(k.light()); k.close(); run(soft.raise(k, s));
  return { k, s, soft };
};
// (Rock is measured for each of them: that takes some seconds in all.)
const built = all.map((h) => ({ h, ...raise(h, 1) }));

describe("the havens", () => {
  it("are of all three tempers, and each is built", () => {
    expect(all.length).toBeGreaterThan(15);
    for (const t of ["warm", "cold", "left"]) expect(all.filter((h) => h.temper === t).length).toBeGreaterThan(3);
    for (const { k, soft } of built) {
      expect(k.big).toBeGreaterThan(4000);
      expect(k.points).toBeLessThan(POINTS); expect(k.big + k.small).toBeLessThan(CORNERS); expect(soft.points).toBeLessThan(9000); expect(soft.corners).toBeLessThan(48000);
      for (let i = 0; i < k.points * 3; i++) if (!Number.isFinite(k.places[i])) throw new Error("a place that is no number");
      for (let i = 0; i < k.points * 4; i++) if (!Number.isFinite(k.on[i])) throw new Error("a point without its numbers");
    }
  });

  it("keep the budget", () => {
    for (const { h, k, soft } of built) {
      const living = k.people.length * 570 + k.beasts.length * 760 + k.perches.length * 60;
      expect((k.big + k.small + k.holeCorners + soft.corners) / 3 + living, h.name).toBeLessThan(60000);
    }
    // The lowest level is clearly cheaper.
    let plain = 0, usual = 0;
    for (const b of built.slice(0, 12)) { const { k } = raise(b.h, 0); plain += k.big + k.small; usual += b.k.big + b.k.small; }
    expect(plain).toBeLessThan(usual);
    for (const h of all) { const { k, soft } = raise(h, 2); expect((k.big + k.small + k.holeCorners + soft.corners) / 3 + k.people.length * 570 + k.beasts.length * 760, h.name).toBeLessThan(90000); }
  }, 60000);

  it("are the same every time, and nowhere alike", () => {
    const one = raise(all[3], 1), two = raise(all[3], 1);
    expect(two.k.points).toBe(one.k.points);
    const same = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return a.length === b.length; };
    expect(same(two.k.places, one.k.places) && same(two.k.on, one.k.on) && same(two.k.index, one.k.index)).toBe(true);
    // Finer or coarser, the same people stand in the same places.
    const fine = raise(all[3], 2);
    expect(fine.k.people).toEqual(one.k.people);
    expect(new Set(built.map((b) => `${b.k.points} ${b.k.big} ${b.k.small} ${b.k.holePoints}`)).size).toBe(built.length);
  });

  it("know where the wall really is", () => {
    const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    let off = 0, n = 0;
    for (const { s } of built) for (const x of [-9, 0, 8]) for (const y of [-4, 3, 12]) {
      const z = s.wall(x, y), [wx, wz] = s.world(x, z);
      if (z < -40) continue;
      nearest(wx, s.y + y, wz, near); off += Math.abs(near.d); n++;
    }
    expect(off / n).toBeLessThan(1.2);
    for (const { s } of built) { expect(s.far).toBeGreaterThan(60); expect(s.far).toBeLessThan(176); expect(s.right - s.left).toBeGreaterThan(18); }
  });

  it("stand on the ground and at the wall: nothing floats", () => {
    for (const { h, k, s } of built) {
      // All along the front the lowest points of what is built reach into the sand under them.
      for (let bin = -40; bin < 40; bin += 8) {
        let low = Infinity, lx = 0, lz = 0;
        for (let i = 0; i < k.points; i++) if (k.how[i * 4] !== SAND && k.how[i * 4] !== ROPE && k.how[i * 4] !== POLE && k.how[i * 4] !== CLOTH && k.how[i * 4] !== WOOD && k.places[i * 3] >= bin && k.places[i * 3] < bin + 8 && k.places[i * 3 + 2] > s.wall(k.places[i * 3], k.places[i * 3 + 1]) - 0.5 && k.places[i * 3 + 2] < 34 && k.places[i * 3 + 1] < low) { low = k.places[i * 3 + 1]; lx = k.places[i * 3]; lz = k.places[i * 3 + 2]; }
        if (low === Infinity || low > 6 || lz < -9) continue; // (deep in the rock it stands on that)
        // (Or into the rock, which often comes forward below.)
        if ([2, 5, 9, 14, 18].some((d) => s.wall(lx, low - d) > lz - 3.5)) continue;
        const [wx, wz] = s.world(lx, lz);
        expect(low, `${h.name} at ${lx.toFixed(0)}, ${lz.toFixed(0)}`).toBeLessThan(drifted(wx, wz, height(wx, wz)) - s.y + 0.5);
      }
      // Everybody has something under their feet: a surface that looks up, close below them.
      for (const p of [...k.people, ...k.beasts]) {
        // (A caravan goes over the open sand.)
        if (p.run[3] < 0) { const [wx, wz] = s.world(p.x, p.z); expect(Math.abs(drifted(wx, wz, height(wx, wz)) - s.y - p.y)).toBeLessThan(0.3); continue; }
        let best = Infinity;
        for (let i = 0; i < k.big; i += 3) {
          const [a, b, c] = [k.index[i] * 3, k.index[i + 1] * 3, k.index[i + 2] * 3], P = k.places;
          if (Math.min(P[a], P[b], P[c]) > p.x || Math.max(P[a], P[b], P[c]) < p.x || Math.min(P[a + 2], P[b + 2], P[c + 2]) > p.z || Math.max(P[a + 2], P[b + 2], P[c + 2]) < p.z) continue;
          const d = (P[b + 2] - P[c + 2]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 2] - P[c + 2]); if (Math.abs(d) < 1e-6) continue;
          const u = ((P[b + 2] - P[c + 2]) * (p.x - P[c]) + (P[c] - P[b]) * (p.z - P[c + 2])) / d, v = ((P[c + 2] - P[a + 2]) * (p.x - P[c]) + (P[a] - P[c]) * (p.z - P[c + 2])) / d;
          if (u < -0.01 || v < -0.01 || u + v > 1.01) continue;
          best = Math.min(best, Math.abs(u * P[a + 1] + v * P[b + 1] + (1 - u - v) * P[c + 1] - p.y));
        }
        const onTable = Math.hypot(p.x, p.z - s.far) < 33 && Math.abs(p.y - s.deck) < 0.3;
        // (Whoever crosses a bridge starts on the step before it.)
        expect(onTable ? 0 : best, `${h.name}: somebody at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`).toBeLessThan(p.run[3] > 0 ? 0.6 : 0.45);
      }
    }
  }, 60000);

  it("leave the approach free, and nothing high on the table but thin masts on the wall's side", () => {
    for (const { h, k, s } of built) {
      let worst = 0;
      for (let i = 0; i < k.points; i++) {
        const x = k.places[i * 3], y = k.places[i * 3 + 1] - s.deck, z = k.places[i * 3 + 2] - s.far, r = Math.hypot(x, z);
        // Behind the middle of the table, seen from the wall, there is nothing at all.
        if (z > -8) worst = Math.max(worst, y + 40);
        const thin = k.how[i * 4] === ROPE || k.how[i * 4] === POLE || k.how[i * 4] === CLOTH || k.how[i * 4] === LAMP;
        if (r < 34 && y > 6 && !thin) worst = Math.max(worst, y);
        // The circle one lands in is free.
        if (r < 24 && y > 0.1 && !(thin && y > 5)) worst = Math.max(worst, 100 + y);
      }
      expect(worst, h.name).toBe(0);
      expect(Math.abs(k.places.subarray(0, k.points * 3).reduce((m, v, i) => i % 3 === 0 ? Math.max(m, Math.abs(v)) : m, 0))).toBeLessThan(ACROSS + 14);
    }
  });

  it("show their faces the right way round", () => {
    for (const { h, k } of built) {
      let wrong = 0, many = 0;
      const P = k.places, N = k.faces;
      for (let i = 0; i < k.big + k.small; i += 3) {
        const a = k.index[i], b = k.index[i + 1], c = k.index[i + 2], stuff = k.how[a * 4];
        if (stuff === ROPE || stuff === CLOTH || stuff === TURN) continue;
        const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
        if (l < 1e-3) continue;
        many++;
        if ((nx * (N[a * 4] + N[b * 4] + N[c * 4]) + ny * (N[a * 4 + 1] + N[b * 4 + 1] + N[c * 4 + 1]) + nz * (N[a * 4 + 2] + N[b * 4 + 2] + N[c * 4 + 2])) / l < -40) wrong++;
      }
      expect(wrong / many, h.name).toBeLessThan(0.004);
    }
  });

  it("burn many lamps where people live, white ones in the cold, and one where they have left", () => {
    for (const { h, k } of built) {
      const stars = k.lamps.filter((l) => l.star > 0).length;
      if (h.temper === "warm") { expect(stars, h.name).toBeGreaterThan(20); expect(k.people.length).toBeGreaterThanOrEqual(6); expect(k.people.length).toBeLessThanOrEqual(CROWD); expect(k.perches.length).toBeGreaterThan(15); expect(k.beasts.length).toBeGreaterThan(1); }
      else if (h.temper === "cold") { expect(stars).toBeGreaterThan(8); expect(k.people.length).toBeLessThanOrEqual(6); expect(k.people.every((p) => p.does === STARES)).toBe(true); expect(k.beasts.length + k.perches.length).toBe(0); }
      else { expect(k.lamps.length, h.name).toBe(1); expect(k.people.length).toBeLessThanOrEqual(1); expect(k.perches.length).toBeGreaterThan(10); }
    }
  });

  it("are built a little in every picture, and let go of again", () => {
    const uniforms = { uLamp: { value: new Vector3(0.5, 0.5, 0.2) }, uNight: { value: 0 } }, model = createHavens(uniforms, { level: 1 }), a = all[0], b = all.find((h) => Math.hypot(h.x - a.x, h.z - a.z) > 6900)!, origin = { x: 0, z: 0 };
    let n = 0;
    do { model.update(a, null, a.x, a.z, origin, n / 60, 1 / 60, a.table.top + 3); n++; } while (model.numbers.waiting && n < 20000);
    expect(n).toBeGreaterThan(20); expect(n).toBeLessThan(20000);
    for (let i = 0; i < 30; i++) model.update(a, null, a.x, a.z, origin, 9 + i / 60, 1 / 60, a.table.top + 3);
    expect(model.numbers.triangles).toBeGreaterThan(5000); expect(model.numbers.calls).toBeLessThanOrEqual(8);
    expect(Math.abs(Math.atan2(Math.sin(model.facing(a) - a.wall), Math.cos(model.facing(a) - a.wall)))).toBeLessThan(1.2);
    n = 0; do { model.update(b, a, a.x, a.z, origin, 20, 1 / 60, a.table.top + 3); n++; } while (model.numbers.waiting && n < 20000);
    model.update(b, a, a.x, a.z, origin, 21, 1 / 60);
    expect(model.numbers.triangles).toBeLessThan(60000); expect(model.numbers.calls).toBeLessThanOrEqual(8);
    model.dispose();
  }, 60000);
});
