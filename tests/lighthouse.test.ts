import { describe, expect, it } from "vitest";
import type { Controls, World } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { CRAFTS, HERON, SPECS } from "../src/flight/spec";
import { BOARD, CLOTH, CORNERS, IRON, Kit, LAMP, PALE, POINTS, POLE, ROOM, ROPE, STARES, TURN } from "../src/render/havens/kit";
import { CROWD } from "../src/render/havens/people";
import { plan } from "../src/render/havens/plan";
import { survey, type Site } from "../src/render/havens/site";
import { Soft } from "../src/render/havens/soft";
import { launch, ways, newJourney } from "../src/run/journey";
import { newRun, runStep, type Run } from "../src/run/run";
import { FAR } from "../src/world/coast-spots";
import { height } from "../src/world/dunes";
import { havenIn, havensNear, lighthouseOf, nearStilts, villageOf, type Haven } from "../src/world/havens";
import { depthOf, seaward, stackFar, stackIn, STACKS } from "../src/world/lands";
import { beyond, WIDE, type Lie } from "../src/world/lighthouse";
import { layLight, terraceAt } from "../src/world/lighthouse-plans";
import { lightSolid } from "../src/world/lighthouse-solid";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { inX, inZ, outX, outZ } from "../src/world/stilts";

const around = havensNear(0, 78000, 78000), coast = around.filter((h) => h.land === "coast"), sea = coast.filter((h) => h.sea), cliff = coast.filter((h) => !h.sea);
const run = <T>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const raise = (h: Haven, fine: number): { k: Kit; s: Site; soft: Soft } => {
  const s = run(survey(h)), k = new Kit(0), soft = new Soft();
  k.clear((h.i * 7919 + h.j * 104729) | 0, fine); k.table = s.far - 36; k.use(0, 0, 0.5); run(plan(k, s)); run(k.light()); k.close(); run(soft.raise(k, s));
  return { k, s, soft };
};
const none = (): Near => ({ d: 120, nx: 0, ny: 1, nz: 0, rock: null });
// (One of each arrangement and temper, out at sea and on the cliffs.)
const keyOf = (h: Haven): string => `${lighthouseOf(h)!.plan} ${h.temper} ${h.sea ? "sea" : "cliff"}`, some = coast.filter((h, n) => coast.findIndex((q) => keyOf(q) === keyOf(h)) === n), built = some.map((h) => ({ h, v: lighthouseOf(h)!, name: `${h.name} ${keyOf(h)}`, ...raise(h, 1) }));
const world = (h: Haven, x: number, z: number): [number, number] => { const s = Math.sin(h.wall), c = Math.cos(h.wall); return [h.x + s * (FAR - z) + c * x, h.z - c * (FAR - z) + s * x]; };

describe("the havens of the coast", () => {
  it("have changed nothing at home", () => {
    let sum = 0; const home = havensNear(0, 0, 40000); for (const h of home) sum += h.x * 3 + h.z * 7 + h.table.top * 11 + h.wall * 1000 + h.name.length * 13 + h.temper.length * 17 + h.lacks.length * 19;
    expect(home.length).toBe(30); expect(sum).toBeCloseTo(759715.1211780765, 4); expect(home.every((h) => lighthouseOf(h) === null)).toBe(true);
  });

  it("stand out at sea about as often as on the cliffs, and never too far from anything to land on", () => {
    expect(sea.length).toBeGreaterThan(9); expect(cliff.length).toBeGreaterThan(9); expect(sea.length / cliff.length).toBeGreaterThan(0.6); expect(sea.length / cliff.length).toBeLessThan(1.6);
    const edge = (h: Haven): number => { for (let r = 0; r < 14000; r += 100) for (let q = 0; q < 24; q++) { const x = h.x + Math.cos(q / 24 * Math.PI * 2) * r, z = h.z + Math.sin(q / 24 * Math.PI * 2) * r; if (seaward(x, z, depthOf("coast", x, z)) < 0) return r; } return 14000; };
    for (const h of coast) {
      expect(h.rock).toBeNull(); expect(h.table.timber).toBe(true); expect(villageOf(h)).toBeNull();
      const all = havensNear(h.x, h.z, 16000).filter((q) => q !== h), next = Math.min(...all.map((q) => Math.hypot(q.x - h.x, q.z - h.z)));
      expect(next, h.name).toBeGreaterThan(5200); expect(next, h.name).toBeLessThan(14000);
      if (h.sea) {
        const far = edge(h), s = stackIn(Math.floor(h.x / STACKS), Math.floor(h.z / STACKS))!; expect(far, h.name).toBeGreaterThan(2600); expect(Math.min(far, next), h.name).toBeLessThan(11000);
        // At least two hundred metres across, whichever way one measures.
        for (let a = 0; a < 12; a++) { let wide = 0; for (const e of [0, Math.PI]) { let r = 0; while (stackFar(s, s.x + Math.cos(a / 12 * Math.PI + e) * r, s.z + Math.sin(a / 12 * Math.PI + e) * r) < 0) r++; wide += r; } expect(wide, h.name).toBeGreaterThan(190); }
      } else expect(edge(h), h.name).toBeLessThan(60);
      const over = h.table.top - height(h.x, h.z); expect(over, h.name).toBeGreaterThanOrEqual(12); expect(over, h.name).toBeLessThanOrEqual(26);
      for (const q of all) if (Math.abs(q.i - h.i) < 2 && Math.abs(q.j - h.j) < 2) expect(q.name).not.toBe(h.name);
    }
    for (const t of ["warm", "cold", "left"]) expect(coast.filter((h) => h.temper === t).length, t).toBeGreaterThan(3);
    expect(new Set(coast.map((h) => lighthouseOf(h)!.plan)).size).toBe(5);
  }, 60000);

  it("are offered to whoever comes to the coast", () => {
    let there = 0, out = 0, last = 0; for (const h of around.filter((q) => !q.land && q.z > 30000 && Math.abs(q.x) < 60000 && coast.some((c) => Math.hypot(c.x - q.x, c.z - q.z) < 21000))) { last++; if ([0, -0.6, 0.6].some((a) => ways(newJourney(1, h), h.x, h.z, Math.PI + a).some((w) => w.to.land === "coast"))) there++; }
    for (const h of cliff) if (ways(newJourney(1, h), h.x, h.z, Math.PI).some((w) => w.to.sea)) out++;
    expect(last).toBeGreaterThan(4); expect(there / last).toBeGreaterThan(0.6); /* (in the south-east the works of the black land are nearer for some) */ expect(out / cliff.length).toBeGreaterThan(0.6);
  }, 60000);

  it("are the same every time", () => {
    const h = sea[2]; expect(havenIn(h.i, h.j)).toBe(h); const a = raise(h, 1).k, b = raise(h, 1).k; expect(a.points).toBe(b.points); expect(JSON.stringify(a.people)).toBe(JSON.stringify(b.people));
    for (let i = 0; i < a.points * 3; i += 7) if (a.places[i] !== b.places[i]) throw new Error("another one");
    expect(raise(h, 0).k.people).toEqual(a.people);
  });
});

/** What has to be true of a village, whatever the rock is like. */
function sound(v: ReturnType<typeof lighthouseOf> & object, name: string): void {
  // No rock comes through a terrace, and what stands on one stands on it.
  for (const t of v.terraces) { let high = -1e9; for (let a = 0; a < 24; a++) for (const f of [0, 0.4, 0.8, 1]) { const p = Math.cos(a / 24 * Math.PI * 2) * t.hx * f, q = Math.sin(a / 24 * Math.PI * 2) * t.hz * f; high = Math.max(high, v.lie.ground(outX(t, p, q), outZ(t, p, q))); } expect(high, `${name}: rock through a terrace at ${t.y.toFixed(1)}`).toBeLessThan(t.y); expect(t.low, name).toBeLessThan(t.y - 1); }
  for (const h of v.houses) {
    const n = terraceAt(v, h.x, h.z, h.y + 0.5), t = v.terraces[n];
    if (h.cover === "hull") { expect(Math.abs(v.lie.ground(h.x, h.z) - h.y), name).toBeLessThan(2.4); expect(v.lie.out(h.x, h.z), name).toBeLessThan(-5); continue; }
    expect(n, `${name}: a house on nothing`).toBeGreaterThanOrEqual(0); expect(t.y, name).toBeCloseTo(h.y, 3);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = outX(h, a * h.hx, b * h.hz), z = outZ(h, a * h.hx, b * h.hz); expect(v.terraces.some((o) => Math.abs(o.y - h.y) < 0.1 && beyond(o, x, z) < 0.35), `${name}: a corner in the air`).toBe(true); expect(Math.hypot(x, z - v.far), name).toBeGreaterThan(WIDE + 4); }
  }
  for (const s of v.stairs) {
    // They begin on something, and no house stands in their way.
    expect(v.terraces.some((t) => Math.abs(t.y - s.a[1]) < 0.3 && beyond(t, s.a[0], s.a[2]) < 0.6) || Math.abs(v.lie.ground(s.a[0], s.a[2]) - s.a[1]) < 1, `${name}: stairs from nowhere`).toBe(true);
    for (let i = 0; i <= 10; i++) { const q = i / 10, a = s.round ? s.round.from + (s.round.to - s.round.from) * q : 0, x = s.round ? s.round.x + Math.sin(a) * s.round.r : s.a[0] + (s.b[0] - s.a[0]) * q, z = s.round ? s.round.z + Math.cos(a) * s.round.r : s.a[2] + (s.b[2] - s.a[2]) * q, y = s.a[1] + (s.b[1] - s.a[1]) * q; for (const h of v.houses) expect(Math.abs(inX(h, x, z)) < h.hx + 0.5 && Math.abs(inZ(h, x, z)) < h.hz + 0.5 && y < h.y + h.wall + h.peak && y > h.y - 1, `${name}: stairs through a house`).toBe(false); }
  }
  for (const s of v.stairs) expect(v.terraces.some((t) => Math.abs(t.y - s.b[1]) < 0.3 && beyond(t, s.b[0], s.b[2]) < 2.4), `${name}: stairs to nowhere`).toBe(true);
  for (const p of [...v.piers, ...v.inner]) expect(p.foot, `${name}: a pier that does not reach the rock`).toBeLessThan(v.lie.ground(p.x, p.z));
  expect(v.light.top, name).toBeGreaterThan(66); expect(v.light.y, name).toBeGreaterThan(50);
  // The way down ends at the water, and none of it runs through the rock.
  if (v.descent && !v.left) for (const f of v.descent.flights.slice(1, -1)) for (const t of [0.1, 0.5, 0.9]) { const m = (n: 0 | 1 | 2): number => f.a[n] + (f.b[n] - f.a[n]) * t; expect(m(1), `${name}: a stair in the rock`).toBeGreaterThan(v.lie.ground(m(0), m(2)) - 0.2); }
}
describe("a village at a lighthouse", () => {
  it("stands on its rock: nothing sticks out and nothing floats", () => { for (const h of coast) sound(lighthouseOf(h)!, `${h.name} ${keyOf(h)}`); });

  it("does so as well where the ground rises behind the edge and rolls, and where the cliffs are thicker and have a shelf", () => {
    let down = 0;
    for (const kind of ["warm", "cold", "left"] as const) for (let n = 0; n < 12; n++) {
      // So far from the middle of the village the edge lies in each direction; the table stands right on it.
      const edge = (x: number, z: number): number => Math.hypot(x, z + 4) - 112 - 8 * Math.sin(Math.atan2(x, z) * 3 + n), wall = (u: number): number => u < 0.35 ? u / 0.35 * 0.5 : u < 0.6 ? 0.5 : 0.5 + (u - 0.6) / 0.4 * 0.5;
      const top = 95, own = (x: number, z: number): number => { const o = edge(x, z); return o <= 0 ? top + 5 * Math.min(1, -o / 45) + 20 * Math.sin((x + n * 70) / 67) * Math.cos((z + n * 31) / 67) * Math.min(1, Math.max(0, (-o - 40) / 380)) * 0.8 : Math.max(0, top * (1 - wall(Math.min(1, o / 56)))); };
      const lift = own(0, 90) + 20, lie: Lie = { ground: (x, z) => own(x, z) - lift, out: edge }, g = layLight(n, 5 + n, kind, lie, FAR, lift, true); let r = g.next(); while (!r.done) r = g.next();
      sound(r.value, `${kind} ${n} ${r.value.plan}`); if (r.value.descent) down++; lightSolid(r.value);
    }
    expect(down).toBeGreaterThan(8);
  });

  it("keeps the budget", () => {
    for (const { name, k, soft, h } of built) {
      const living = k.people.length * 570 + k.beasts.length * 760 + k.perches.length * 60;
      expect(k.points, name).toBeLessThan(POINTS - 1); expect(k.big + k.small, name).toBeLessThan(CORNERS - 6); expect(soft.points, name).toBeLessThan(9000); expect(soft.corners, name).toBeLessThan(48000); expect(k.people.length, name).toBeLessThanOrEqual(CROWD);
      expect((k.big + k.small + soft.corners) / 3 + living, name).toBeLessThan(63000); expect(k.core / 3, name).toBeLessThan(24000); expect(k.core).toBeGreaterThan(9000);
      for (let i = 0; i < k.points * 3; i++) if (!Number.isFinite(k.places[i])) throw new Error("a place that is no number: " + name);
      for (let i = 0; i < k.points * 4; i++) if (!Number.isFinite(k.on[i])) throw new Error("a point without its numbers: " + name);
      const fine = raise(h, 2); expect(fine.k.points, name).toBeLessThan(POINTS - 1); expect((fine.k.big + fine.k.small) / 3, name).toBeLessThan(80000);
    }
  }, 60000);

  it("is lit where people live, white where a ruler has been at work, and dark with one lamp where they have left; and its great lamp turns only with somebody there", () => {
    for (const { h, v, k, name } of built) {
      const stars = k.lamps.filter((l) => l.star > 0).length, lens = (() => { for (let i = 0; i < k.points; i++) if (k.how[i * 4] === TURN && (k.how[i * 4 + 3] & 31) === LAMP) return true; return false; })();
      expect(lens, name).toBe(h.temper !== "left"); expect(v.light.lit).toBe(h.temper !== "left");
      if (h.temper === "warm") { expect(stars, name).toBeGreaterThan(30); expect(k.people.length, name).toBeGreaterThan(9); expect(k.perches.length).toBeGreaterThan(15); }
      else if (h.temper === "cold") { expect(stars, name).toBeGreaterThan(12); expect(k.people.length).toBeLessThanOrEqual(3); expect(k.people.every((p) => p.does === STARES)).toBe(true); expect(k.perches.length + k.beasts.length).toBeLessThan(3); }
      else { expect(k.lamps.length, name).toBe(1); expect(k.people.length).toBeLessThanOrEqual(1); expect(k.perches.length).toBeGreaterThan(10); }
    }
  });

  it("nobody floats: stone or grass under all feet", () => {
    for (const { v, k, s, name } of built) for (const p of [...k.people, ...k.beasts]) {
      const where = `${name}: ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`;
      if (p.run[3] < 0) { expect(Math.abs(p.y - v.lie.ground(p.x, p.z)), where).toBeLessThan(0.3); expect(v.lie.out(p.x, p.z), where).toBeLessThan(-1); continue; }
      const { a, b } = v.bridge, table = Math.hypot(p.x, p.z - s.far) < WIDE && Math.abs(p.y) < 0.1, start = Math.hypot(p.x - a[0], p.z - a[2]) < 1.8 && Math.abs(p.y - a[1]) < 0.3, n = terraceAt(v, p.x, p.z, p.y + 0.6);
      expect(table || start || (n >= 0 && Math.abs(v.terraces[n].y - p.y) < 0.2) || v.houses.some((h) => h.cover === "hull" && Math.hypot(h.x - p.x, h.z - p.z) < h.hx + 2), where).toBe(true); expect(b[1]).toBeCloseTo(0, 1);
    }
  });

  it("leaves the approach free, and nothing high on the table but thin masts on the side of the houses", () => {
    for (const { k, s, name } of built) {
      let worst = 0;
      for (let i = 0; i < k.points; i++) {
        const x = k.places[i * 3], y = k.places[i * 3 + 1], z = k.places[i * 3 + 2] - s.far, r = Math.hypot(x, z), stuff = k.how[i * 4], thin = stuff === ROPE || stuff === POLE || stuff === CLOTH || stuff === LAMP;
        if (z > -8 && r < 60) worst = Math.max(worst, y > 0.08 ? y : 0);
        if (r < 34 && y > 6 && !thin) worst = Math.max(worst, y);
        if (r < 24 && y > 0.1 && !(thin && y > 5)) worst = Math.max(worst, 100 + y);
      }
      expect(worst, name).toBe(0);
    }
  });
});

describe("what stops one there", () => {
  it("is where it is drawn: stone, slates and boards lie on its surface", () => {
    for (const { v, k, name } of built) {
      if (v.left) continue; // (where roofs have come down only the walls still stop one)
      const solid = lightSolid(v); let off = 0, all = 0;
      for (let i = k.under; i < k.core; i += 3) {
        const o = k.index[i], stuff = k.how[o * 4]; if (stuff !== BOARD && stuff !== PALE && stuff !== ROOM && stuff !== IRON) continue;
        const at = (n: number): number => (k.places[o * 3 + n] + k.places[k.index[i + 1] * 3 + n] + k.places[k.index[i + 2] * 3 + n]) / 3, d = solid(at(0), at(1), at(2), 50)?.d ?? 50;
        all++; if (Math.abs(d) > 1.5) off++;
      }
      // (Walls of terraces that stand in each other lie inside of what is solid.)
      expect(off / all, name).toBeLessThan(0.12);
    }
  });

  it("lets nobody through a house, the tower or a pier, and points out of it", () => {
    const o = none();
    for (const h of coast) {
      const v = lighthouseOf(h)!, inside = (x: number, y: number, z: number, least: number, what: string): void => { const [wx, wz] = world(h, x, z); Object.assign(o, none()); nearStilts(wx, h.table.top + y, wz, o); expect(o.d, `${h.name} ${v.plan}: ${what}`).toBeLessThan(-least); expect(Math.hypot(o.nx, o.ny, o.nz)).toBeCloseTo(1, 3); };
      for (const q of v.houses) inside(q.x, q.y + q.wall * 0.4, q.z, 0.4, "a house");
      for (const s of v.stages) inside(s.x, (s.low + s.high) / 2, s.z, Math.min(2, (s.high - s.low) / 2 - 0.1), "the tower");
      for (const p of v.piers) inside(p.x, -12, p.z, 0.8, "a pier");
      inside(0, -0.6, v.far, 0.3, "the quay");
      // Under an arch there is air.
      const a = v.piers[4].angle + Math.PI / 12, [x, z] = world(h, Math.sin(a) * 31.6, v.far + Math.cos(a) * 31.6), y = Math.max(h.table.top - 8, height(x, z) + 1); if (y < h.table.top - 5) { Object.assign(o, none()); nearStilts(x, y, z, o); expect(o.d, h.name).toBeGreaterThan(0.5); }
    }
    expect(nearStilts(0, 50, 0, none()).d).toBe(120); expect(nearStilts(sea[0].x + 700, 50, sea[0].z, none()).d).toBe(120);
  });

  it("stops an aircraft that flies into the tower", () => {
    let hits = 0; const list = coast.slice(0, 10);
    for (const h of list) {
      const v = lighthouseOf(h)!, l = v.light, x0 = v.eye ? 10.5 : l.x, y0 = 30, [x, z] = world(h, x0, l.z), a = h.wall, high = h.table.top + y0, f = createFlight(HERON, { x: x + Math.cos(a) * 240, z: z + Math.sin(a) * 240, y: high, heading: Math.atan2(-Math.cos(a), Math.sin(a)), speed: 45 }), r = newRun(f, f.heading, 1, 5000, null, 1, h.table); r.storms = false; r.goal = { ...h.table, x: h.x + 50000 }; // (nobody helps it down)
      let struck = false; for (let i = 0; i < 9 * 120 && !struck; i++) { const off = Math.atan2(x - f.x, -(z - f.z)) - Math.atan2(f.vx, -f.vz); runStep(r, f, { x: Math.max(-1, Math.min(1, 6 * Math.atan2(Math.sin(off), Math.cos(off)))), y: Math.max(-1, Math.min(1, (high - f.y) * 0.25 - f.vy * 0.12)), beat: f.y < high ? 1 : 0, fold: 0 }, 1 / 120); struck = f.crashed || f.events.some((e) => e.type === "scrape"); f.events.length = 0; }
      if (struck) hits++;
    }
    expect(hits).toBeGreaterThanOrEqual(list.length - 1);
  }, 60000);
});

/** Flies to the table over the water, and down to it on a slope; round whatever stands in the way. */
function pilot(): (f: Flight, r: Run) => Controls {
  const at = none(), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; let resting = false;
  return (f, r) => {
    const dx = r.goal.x - f.x, dz = r.goal.z - f.z, far = Math.hypot(dx, dz), off = Math.atan2(dx, -dz) - f.heading;
    if (f.strain > 0.75) resting = true; else if (f.strain < 0.3) resting = false;
    const ahead = nearestStone(f.x + Math.sin(f.heading) * 60, f.y, f.z - Math.cos(f.heading) * 60, at).d < 14 && far > 60, over = f.y - r.goal.top, want = far > 700 ? 45 : Math.max(0, far - 45) * 0.1 + (ahead ? 22 : 0), low = over < want;
    c.x = Math.max(-1, Math.min(1, 1.5 * Math.atan2(Math.sin(off), Math.cos(off)))); c.y = low ? 0.28 : f.onSand ? 0 : -0.12 - 0.4 * Math.min(1, Math.max(0, (over - want - 12) / 90)); c.beat = !resting && low ? 1 : 0;
    return c;
  };
}
describe("the quay", () => {
  it("holds every aircraft, from the land, from the sea and along the edge", () => {
    const told: string[] = []; let won = 0, all = 0;
    for (const c of CRAFTS) for (let k = 0; k < 6; k++) {
      // (Not from behind the tower: there one flies round it.)
      const h = coast[(k * 7 + CRAFTS.indexOf(c) * 3) % coast.length], s = SPECS[c], a = h.wall + Math.PI + (k - 2.5) * 0.85, x = h.x + Math.sin(a) * 1500, z = h.z - Math.cos(a) * 1500, heading = Math.atan2(h.x - x, -(h.z - z)), f = createFlight(s, { x, z, y: h.table.top + 60, heading, speed: 40 }), r = newRun(f, heading, 1, 9000, null, 1, h.table), fly = pilot();
      for (let i = 0; i < 200 * 120 && !r.end; i++) { runStep(r, f, fly(f, r), 1 / 120); f.events.length = 0; }
      all++; if (r.end === "landed") { won++; expect(f.y - s.stand).toBeCloseTo(h.table.top, 0); } else told.push(`${s.name} at ${h.name} (${keyOf(h)}) from ${((k - 2.5) * 0.85).toFixed(1)}: ${r.end}, left ${r.left.toFixed(0)}, over ${(f.y - h.table.top).toFixed(0)}, hull ${r.hull.toFixed(2)}`);
      // And off again, with free air ahead.
      if (r.end === "landed") { const out = launch(f.x, f.y, f.z, h.wall), near = none(); for (const d of [60, 120, 200]) expect(nearestStone(f.x + Math.sin(out) * d, f.y + 4 + d * 0.06, f.z - Math.cos(out) * d, near).d, h.name).toBeGreaterThan(8); }
    }
    expect(won / all, told.join("\n")).toBeGreaterThan(0.93);
  }, 240000);

  it("can be reached by every aircraft from the next haven with its own strength, in still air", () => {
    const told: string[] = [], still: World = { ground: height, wind(_x, _y, _z, _t, o) { o.x = o.y = o.z = 0; return o; } };
    for (const h of sea) {
      // From the nearest haven, or from the edge of the land if that is nearer.
      const from = havensNear(h.x, h.z, 16000).filter((q) => q !== h)[0], heading = Math.atan2(h.x - from.x, -(h.z - from.z));
      for (const c of CRAFTS) {
        const s = SPECS[c], f = createFlight(s, { x: from.x + Math.sin(heading) * 60, z: from.z - Math.cos(heading) * 60, y: from.table.top + s.stand + 2, heading, speed: s.stall + 6 }), hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
        // (It keeps as high over the height of the table as it otherwise does over the dunes.)
        const over: World = { ...still, ground: (x, z) => Math.max(height(x, z), h.table.top - 4) }; let least = Infinity, t = 0;
        for (; t < 700 * 60 && !f.crashed; t++) { const d = Math.hypot(h.x - f.x, h.z - f.z); if (d < 260) break; autopilot(f, over, hands, undefined, Math.atan2(h.x - f.x, -(h.z - f.z))); step(f, hands, still, 1 / 60); f.events.length = 0; least = Math.min(least, f.y - height(f.x, f.z)); }
        const d = Math.hypot(h.x - f.x, h.z - f.z); if (f.crashed || d >= 260 || f.y < h.table.top - 5 || least < 15) told.push(`${s.name} from ${from.name} to ${h.name}, ${(Math.hypot(h.x - from.x, h.z - from.z) / 1000).toFixed(1)} km: ${f.crashed ? "crashed" : "came"} ${d.toFixed(0)} m off, ${(f.y - h.table.top).toFixed(0)} m over the table, lowest ${least.toFixed(0)} m, after ${(t / 60).toFixed(0)} s`);
      }
    }
    expect(told).toEqual([]);
  }, 240000);
});
