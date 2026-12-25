import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, HERON, type Spec } from "../src/flight/spec";
import { BOARD, CLOTH, CORNERS, CRUST, Kit, LAMP, POINTS, POLE, ROOM, ROPE, STARES, TURN } from "../src/render/havens/kit";
import { CROWD } from "../src/render/havens/people";
import { plan } from "../src/render/havens/plan";
import { survey, type Site } from "../src/render/havens/site";
import { Soft } from "../src/render/havens/soft";
import { launch, ways, newJourney } from "../src/run/journey";
import { newRun, runStep, type Run } from "../src/run/run";
import { height } from "../src/world/dunes";
import { havenIn, havensNear, nearStilts, NET, villageOf, type Haven } from "../src/world/havens";
import { crustAt, depthOf, landAt, SALT } from "../src/world/lands";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { floorAt, inX, inZ, OVER, UNDER, WIDE } from "../src/world/stilts";
import { solidOf } from "../src/world/stilts-solid";

const around = havensNear(-76000, 0, 60000), salt = around.filter((h) => h.land === "salt"), dunes = around.filter((h) => !h.land);
const run = <T>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const raise = (h: Haven, fine: number): { k: Kit; s: Site; soft: Soft } => {
  const s = run(survey(h)), k = new Kit(0), soft = new Soft();
  k.clear((h.i * 7919 + h.j * 104729) | 0, fine); k.table = s.far - 36; k.use(0, 0, 0.5); run(plan(k, s)); run(k.light()); k.close(); run(soft.raise(k, s));
  return { k, s, soft };
};
const none = (): Near => ({ d: 120, nx: 0, ny: 1, nz: 0, rock: null });
// (One of each arrangement and temper, and a few more.)
const some = salt.filter((h, n) => n < 6 || salt.findIndex((q) => villageOf(q)!.plan === villageOf(h)!.plan && q.temper === h.temper) === n), built = some.map((h) => ({ h, v: villageOf(h)!, ...raise(h, 1) }));

describe("the havens in the salt", () => {
  it("have changed nothing at home", () => {
    let sum = 0; const home = havensNear(0, 0, 40000); for (const h of home) sum += h.x * 3 + h.z * 7 + h.table.top * 11 + h.wall * 1000 + h.name.length * 13 + h.temper.length * 17 + h.lacks.length * 19;
    expect(home.length).toBe(30); expect(sum).toBeCloseTo(759715.1211780765, 4); expect(home.every((h) => h.land === null && h.rock && !h.table.timber && villageOf(h) === null)).toBe(true);
  });

  it("stand well inside, in water all round, as far from each other as havens do", () => {
    expect(salt.length).toBeGreaterThan(40);
    for (const h of salt) {
      expect(depthOf("salt", h.x, h.z), h.name).toBeGreaterThanOrEqual(2500); expect(h.rock).toBeNull(); expect(h.table.timber).toBe(true);
      const v = villageOf(h)!, mx = h.x + Math.sin(h.wall) * v.far, mz = h.z - Math.cos(h.wall) * v.far;
      for (const [x, z] of [[h.x, h.z], [mx, mz]]) for (let a = 0; a < 24; a++) for (const r of [0, 60, 110, 150]) expect(crustAt(x + Math.cos(a) * r, z + Math.sin(a) * r).water, `${h.name} ${r}`).toBeGreaterThan(0.5);
      expect(h.table.top - SALT).toBe(OVER);
      const next = Math.min(...around.filter((q) => q !== h).map((q) => Math.hypot(q.x - h.x, q.z - h.z))); expect(next, h.name).toBeGreaterThan(5200); expect(next, h.name).toBeLessThan(13500);
      // Neighbours have other names, and never the same arrangement when both have grown.
      for (const q of salt) if (q !== h && Math.abs(q.i - h.i) < 2 && Math.abs(q.j - h.j) < 2) { expect(q.name).not.toBe(h.name); if (q.temper !== "cold" && h.temper !== "cold") expect(villageOf(q)!.plan, `${h.name} ${q.name}`).not.toBe(v.plan); }
    }
    for (const t of ["warm", "cold", "left"]) expect(salt.filter((h) => h.temper === t).length, t).toBeGreaterThan(4);
  });

  it("begin so near that who comes out of the dunes finds the first one within a leg, and it is lived in", () => {
    // From the last dunes, wherever one crosses the border.
    for (let z = -32000; z <= 32000; z += 2000) {
      let x = -40000; while (landAt(x, z).share < 1) x -= 100;
      const near = salt.map((h) => ({ h, d: Math.hypot(h.x - x, h.z - z) })).sort((a, b) => a.d - b.d)[0]; expect(near.d, String(z)).toBeLessThan(14000);
      if (depthOf("salt", near.h.x, near.h.z) < 5500) expect(near.h.temper).toBe("warm");
    }
    // And a journey that goes on westwards is offered one.
    let offered = 0; const last = dunes.filter((h) => h.x > -52000 && Math.abs(h.z) < 32000 && Math.min(...salt.map((q) => Math.hypot(q.x - h.x, q.z - h.z))) < 14000);
    for (const h of last) if (ways(newJourney(1, h), h.x, h.z, -Math.PI / 2).some((w) => w.to.land === "salt")) offered++;
    expect(last.length).toBeGreaterThan(3); expect(offered / last.length).toBeGreaterThan(0.6);
  }, 60000);

  it("are the same every time, and cost little to find", () => {
    const h = salt[4]; expect(havenIn(h.i, h.j)).toBe(h); expect(JSON.stringify(raise(h, 1).k.people)).toBe(JSON.stringify(raise(h, 1).k.people)); const a = raise(h, 1).k, b = raise(h, 1).k; expect(a.points).toBe(b.points);
    for (let i = 0; i < a.points * 3; i += 7) if (a.places[i] !== b.places[i]) throw new Error("another one");
    // Finer or coarser, the same people stand in the same places.
    expect(raise(h, 0).k.people).toEqual(a.people);
  });

  it("stand on their posts: floors on them, houses on floors, ways from floor to floor, and nothing below the salt", () => {
    for (const h of salt) {
      const v = villageOf(h)!;
      for (const p of v.pads) { expect(p.last - p.first).toBeGreaterThanOrEqual(4); for (const q of v.posts.slice(p.first, p.last)) { expect(q.y).toBeGreaterThanOrEqual(UNDER); expect(q.top).toBeLessThan(p.y + 1.6); expect(q.top).toBeGreaterThan(q.y + 0.5); } expect(p.y).toBeGreaterThan(UNDER + 1); }
      for (const q of v.huts) { const p = v.pads[q.pad]; if (q.y < floorAt(p, q.x, q.z) + 1) for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = q.x + Math.cos(q.turn) * q.hx * a + Math.sin(q.turn) * q.hz * b, z = q.z - Math.sin(q.turn) * q.hx * a + Math.cos(q.turn) * q.hz * b; expect(Math.abs(inX(p, x, z)), `${h.name} ${v.plan}`).toBeLessThan(p.hx + 0.35); expect(Math.abs(inZ(p, x, z)), `${h.name} ${v.plan}`).toBeLessThan(p.hz + 0.35); } }
      for (const w of v.ways) for (const e of [w.a, w.b]) expect(v.pads.some((p) => Math.abs(inX(p, e[0], e[2])) < p.hx + 0.2 && Math.abs(inZ(p, e[0], e[2])) < p.hz + 0.2 && Math.abs(floorAt(p, e[0], e[2]) - e[1]) < 1.2), `${h.name} ${v.plan}`).toBe(true);
      // Room before the table, and all of it within its shadow map.
      for (const q of v.huts) { expect(q.z + Math.max(q.hx, q.hz)).toBeLessThan(v.far - WIDE - 8); expect(Math.abs(q.x)).toBeLessThan(56); expect(q.y + q.wall + q.peak).toBeLessThan(40); }
      expect(v.marks.length).toBeGreaterThan(0); for (const m of v.marks) { expect(m.top).toBeGreaterThan(35); expect(m.top).toBeLessThanOrEqual(46); }
    }
  });

  it("keep the budget", () => {
    for (const { h, v, k, soft } of built) {
      const living = k.people.length * 570 + k.beasts.length * 760 + k.perches.length * 60, name = `${h.name} ${v.plan}`;
      expect(k.points, name).toBeLessThan(POINTS - 1); expect(k.big + k.small, name).toBeLessThan(CORNERS - 6); expect(soft.points).toBeLessThan(9000); expect(soft.corners).toBeLessThan(48000); expect(k.people.length).toBeLessThanOrEqual(CROWD);
      expect((k.big + k.small + soft.corners) / 3 + living, name).toBeLessThan(63000);
      for (let i = 0; i < k.points * 3; i++) if (!Number.isFinite(k.places[i])) throw new Error("a place that is no number: " + name);
      for (let i = 0; i < k.points * 4; i++) if (!Number.isFinite(k.on[i])) throw new Error("a point without its numbers: " + name);
      let low = 0; for (let i = 0; i < k.points; i++) low = Math.min(low, k.places[i * 3 + 1]); expect(low, name).toBeGreaterThanOrEqual(UNDER); // (it would show in the mirror)
    }
  });

  it("are lit where people live, white where a ruler has been at work, and by one lamp where they have left", () => {
    for (const { h, k } of built) {
      const stars = k.lamps.filter((l) => l.star > 0).length;
      if (h.temper === "warm") { expect(stars, h.name).toBeGreaterThan(30); expect(k.people.length).toBeGreaterThan(9); expect(k.perches.length).toBeGreaterThan(15); expect(k.beasts.length).toBeGreaterThan(0); }
      else if (h.temper === "cold") { expect(stars).toBeGreaterThan(8); expect(k.people.length).toBeLessThanOrEqual(3); expect(k.people.every((p) => p.does === STARES)).toBe(true); expect(k.perches.length + k.beasts.length).toBe(0); }
      else { expect(k.lamps.length, h.name).toBe(1); expect(k.people.length).toBeLessThanOrEqual(1); expect(k.perches.length).toBeGreaterThan(10); }
    }
  });

  it("nobody floats: boards or salt under all feet", () => {
    for (const { h, k, s, v } of built) for (const p of [...k.people, ...k.beasts]) {
      const where = `${h.name} ${v.plan}: ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
      if (p.run[3] < 0) { expect(Math.abs(p.y - UNDER), where).toBeLessThan(0.3); continue; }
      const table = Math.hypot(p.x, p.z - s.far) < WIDE && Math.abs(p.y) < 0.1, bridge = Math.hypot(p.x - v.bridge.a[0], p.z - v.bridge.a[2]) < 1.5 && Math.abs(p.y - v.bridge.a[1]) < 0.3;
      expect(table || bridge || v.pads.some((q) => Math.abs(inX(q, p.x, p.z)) < q.hx && Math.abs(inZ(q, p.x, p.z)) < q.hz && Math.abs(floorAt(q, p.x, p.z) - p.y) < 0.35), where).toBe(true);
    }
  });

  it("leave the approach free, and nothing high on the table but thin masts on the side of the houses", () => {
    for (const { h, k, s } of built) {
      let worst = 0;
      for (let i = 0; i < k.points; i++) {
        const x = k.places[i * 3], y = k.places[i * 3 + 1], z = k.places[i * 3 + 2] - s.far, r = Math.hypot(x, z), stuff = k.how[i * 4], thin = stuff === ROPE || stuff === POLE || stuff === CLOTH || stuff === LAMP;
        if (z > -8) worst = Math.max(worst, y > 0.05 ? y : 0);
        if (r < 34 && y > 6 && !thin) worst = Math.max(worst, y);
        if (r < 24 && y > 0.1 && !(thin && y > 5)) worst = Math.max(worst, 100 + y);
      }
      expect(worst, h.name).toBe(0);
    }
  });

  it("show their faces the right way round", () => {
    for (const { h, v, k } of built) {
      let wrong = 0, many = 0; const P = k.places, N = k.faces;
      for (let i = 0; i < k.big + k.small; i += 3) {
        const a = k.index[i], b = k.index[i + 1], c = k.index[i + 2], stuff = k.how[a * 4]; if (stuff === ROPE || stuff === CLOTH || stuff === TURN) continue;
        const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-3) continue;
        many++; if ((nx * (N[a * 4] + N[b * 4] + N[c * 4]) + ny * (N[a * 4 + 1] + N[b * 4 + 1] + N[c * 4 + 1]) + nz * (N[a * 4 + 2] + N[b * 4 + 2] + N[c * 4 + 2])) / l < -40) wrong++;
      }
      expect(wrong / many, `${h.name} ${v.plan}`).toBeLessThan(0.006);
    }
  });
});

describe("what stops one there", () => {
  it("is where it is drawn: boards, sheets and heaps of salt lie on its surface", () => {
    for (const { h, v, k } of built) {
      if (v.left) continue; // (where roofs have come down only the walls still stop one)
      const solid = solidOf(v); let off = 0, all = 0;
      for (let i = 0; i < k.big; i += 3) {
        const o = k.index[i], stuff = k.how[o * 4]; if (stuff !== BOARD && stuff !== CRUST && stuff !== ROOM) continue;
        const at = (n: number): number => (k.places[o * 3 + n] + k.places[k.index[i + 1] * 3 + n] + k.places[k.index[i + 2] * 3 + n]) / 3, d = solid(at(0), at(1), at(2), 50)?.d ?? 50;
        all++; if (Math.abs(d) > 1.3) off++;
      }
      expect(off / all, `${h.name} ${v.plan}`).toBeLessThan(0.02);
    }
  });

  it("lets nobody through a house, and points out of it", () => {
    const o = none();
    for (const h of salt.slice(0, 20)) {
      const v = villageOf(h)!, s = Math.sin(h.wall), c = Math.cos(h.wall), world = (x: number, z: number): [number, number] => [h.x + s * v.far + c * x - s * z, h.z - c * v.far + s * x + c * z];
      for (const q of v.huts) {
        const [x, z] = world(q.x, q.z), y = h.table.top + q.y + q.wall * 0.4; Object.assign(o, none()); nearStilts(x, y, z, o); expect(o.d, h.name).toBeLessThan(-0.5);
        // Out along the way it points, and one is outside.
        const d = -o.d + 0.3; Object.assign(o, none(), {}); const p = { ...nearStilts(x, y, z, none()) }; nearStilts(x + p.nx * d, y + p.ny * d, z + p.nz * d, o); expect(o.d).toBeGreaterThan(p.d); expect(Math.hypot(p.nx, p.ny, p.nz)).toBeCloseTo(1, 3);
      }
    }
    // Nothing of it is felt anywhere else.
    expect(nearStilts(0, 50, 0, none()).d).toBe(120); expect(nearStilts(salt[0].x + 500, 50, salt[0].z, none()).d).toBe(120);
  });

  it("stops an aircraft that flies into the village, and a walker at every post", () => {
    let hits = 0;
    for (const h of salt.slice(0, 8)) {
      const v = villageOf(h)!, a = h.wall, q = v.huts.filter((p) => p.y > -9 && !p.under)[0], s = Math.sin(a), c = Math.cos(a), x = h.x + s * v.far + c * q.x - s * q.z, z = h.z - c * v.far + s * q.x + c * q.z;
      // From behind, where nobody lands: straight at a house.
      const high = h.table.top + q.y + 1.4, f = createFlight(HERON, { x: x + s * 220, z: z - c * 220, y: high, heading: a + Math.PI, speed: 45 }), r = newRun(f, a, 1, 5000, null, 1, h.table); r.storms = false; f.vy = 0;
      let struck = false; for (let i = 0; i < 9 * 120 && !struck; i++) { runStep(r, f, { x: 0, y: Math.max(-1, Math.min(1, (high - f.y) * 0.25 - f.vy * 0.12)), beat: f.y < high ? 1 : 0, fold: 0 }, 1 / 120); struck = f.crashed || f.events.some((e) => e.type === "scrape"); f.events.length = 0; }
      if (struck) hits++;
      for (const p of v.pads.filter((o) => o.y > UNDER + 5).flatMap((o) => v.posts.slice(o.first, o.last)).slice(0, 30)) { const near = none(); if (p.y > UNDER + 0.5 || v.pads.some((o) => o.y < UNDER + 3 && Math.abs(inX(o, p.x, p.z)) < o.hx + 1 && Math.abs(inZ(o, p.x, p.z)) < o.hz + 1)) continue; const px = h.x + s * v.far + c * p.x - s * p.z, pz = h.z - c * v.far + s * p.x + c * p.z; nearStilts(px + 0.3, SALT + 1, pz, near); expect(near.d).toBeLessThan(0.5); expect(Math.hypot(near.nx, near.nz)).toBeGreaterThan(0.6); }
    }
    // (One or the other is slowed down by the helping hand before.)
    expect(hits).toBeGreaterThanOrEqual(7);
  }, 60000);
});

/** Flies to the table over the open salt, and down to it on a slope. */
function pilot(s: Spec): (f: Flight, r: Run) => Controls {
  const at = none(), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; let resting = false;
  return (f, r) => {
    const dx = r.goal.x - f.x, dz = r.goal.z - f.z, far = Math.hypot(dx, dz), off = Math.atan2(dx, -dz) - f.heading;
    if (f.strain > 0.75) resting = true; else if (f.strain < 0.3) resting = false;
    const ahead = nearestStone(f.x + Math.sin(f.heading) * 60, f.y, f.z - Math.cos(f.heading) * 60, at).d < 14 && far > 60, over = f.y - r.goal.top, want = far > 700 ? 45 : Math.max(0, far - 45) * 0.1 + (ahead ? 22 : 0), low = over < want;
    c.x = Math.max(-1, Math.min(1, 1.5 * Math.atan2(Math.sin(off), Math.cos(off)))); c.y = low ? 0.28 : f.onSand ? 0 : -0.12 - 0.4 * Math.min(1, Math.max(0, (over - want - 12) / 90)); c.beat = !resting && low ? 1 : 0;
    void s; return c;
  };
}
describe("the table of boards", () => {
  it("holds every aircraft like one of rock, whichever side it comes from", () => {
    const told: string[] = []; let won = 0, all = 0;
    for (const c of CRAFTS) for (let k = 0; k < 6; k++) {
      const h = salt[(k * 7 + CRAFTS.indexOf(c)) % salt.length], s = SPECS[c], a = k / 6 * Math.PI * 2 + 0.3, x = h.x + Math.cos(a) * 1500, z = h.z + Math.sin(a) * 1500, heading = Math.atan2(h.x - x, -(h.z - z)), f = createFlight(s, { x, z, y: SALT + 70, heading, speed: 40 }), r = newRun(f, heading, 1, 9000, null, 1, h.table), fly = pilot(s);
      for (let i = 0; i < 200 * 120 && !r.end; i++) { runStep(r, f, fly(f, r), 1 / 120); f.events.length = 0; }
      all++; if (r.end === "landed") { won++; expect(f.y - s.stand).toBeCloseTo(h.table.top, 0); } else told.push(`${s.name} at ${h.name} from ${a.toFixed(1)}: ${r.end}, left ${r.left.toFixed(0)}, hull ${r.hull.toFixed(2)}`);
      // And off again, with free air ahead.
      if (r.end === "landed") { const out = launch(f.x, f.y, f.z, h.wall), near = none(); for (const d of [60, 120, 200]) expect(nearestStone(f.x + Math.sin(out) * d, f.y + 4 + d * 0.06, f.z - Math.cos(out) * d, near).d, h.name).toBeGreaterThan(8); }
    }
    expect(won / all, told.join("\n")).toBeGreaterThan(0.93);
  }, 240000);

  it("has air below it: there the ground is the salt", () => {
    const h = salt[2], f = createFlight(HERON, { x: h.x, z: h.z, y: SALT + 8, heading: 0, speed: 30 }), r = newRun(f, 0, 1, 5000, null, 1, h.table);
    expect(r.world.ground(h.x, h.z)).toBe(SALT); f.y = h.table.top + 3; expect(r.world.ground(h.x, h.z)).toBe(h.table.top); expect(r.world.ground(h.x + 40, h.z)).toBe(height(h.x + 40, h.z));
    // Its boards and posts are solid from all sides.
    const o = none(); expect(nearestStone(h.x, h.table.top + 2, h.z, o).d).toBeCloseTo(2, 1); expect(o.ny).toBeGreaterThan(0.99);
    Object.assign(o, none()); expect(nearestStone(h.x + 6, h.table.top - 3.4, h.z, o).d).toBeLessThan(2.1); expect(NET).toBeGreaterThan(8000);
  });
});
