import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, HERON, SPECS } from "../src/flight/spec";
import { CLOTH, CORNERS, DRESSED, HOT, Kit, LAMP, LAVA, POINTS, POLE, ROOM, ROPE, STARES, TURN } from "../src/render/havens/kit";
import { CROWD } from "../src/render/havens/people";
import { plan } from "../src/render/havens/plan";
import { survey, type Site } from "../src/render/havens/site";
import { Soft } from "../src/render/havens/soft";
import { launch, newJourney, ways } from "../src/run/journey";
import { newRun, runStep, type Run } from "../src/run/run";
import { height } from "../src/world/dunes";
import { ventsNear } from "../src/world/embers";
import { flowAt, PIERS, SLAB, type Works } from "../src/world/forge";
import { FROM_CRACK, FROM_VENT } from "../src/world/forge-site";
import { forgeSolid, piersOf } from "../src/world/forge-solid";
import { havenIn, havensNear, nearStilts, villageOf, worksOf, type Haven } from "../src/world/havens";
import { crackAt, depthOf, landAt, LOOKOUT } from "../src/world/lands";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { inX, inZ, OVER, WIDE } from "../src/world/stilts";

const around = havensNear(80000, 0, 60000), black = around.filter((h) => h.land === "black"), dunes = around.filter((h) => !h.land);
const run = <T>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const raise = (h: Haven, fine: number): { k: Kit; s: Site; soft: Soft } => {
  const s = run(survey(h)), k = new Kit(0), soft = new Soft();
  k.clear((h.i * 7919 + h.j * 104729) | 0, fine); k.table = s.far - 36; k.use(0, 0, 0.5); run(plan(k, s)); run(k.light()); k.close(); run(soft.raise(k, s));
  return { k, s, soft };
};
const none = (): Near => ({ d: 120, nx: 0, ny: 1, nz: 0, rock: null });
/** From the works' own space into the world. */
const out = (h: Haven, w: Works) => { const s = Math.sin(h.wall), c = Math.cos(h.wall); return (x: number, z: number): [number, number] => [h.x + s * w.far + c * x - s * z, h.z - c * w.far + s * x + c * z]; };
// (One of each arrangement and temper, and a few more.)
const some = black.filter((h, n) => n < 5 || black.findIndex((q) => worksOf(q)!.plan === worksOf(h)!.plan && q.temper === h.temper) === n), built = some.map((h) => ({ h, w: worksOf(h)!, ...raise(h, 1) }));

describe("the iron works in the black land", () => {
  it("stand on firm, level lava, near a crack that glows but not too near, far from vents and from the observatory", () => {
    expect(black.length).toBeGreaterThan(40);
    for (const h of black) {
      const w = worksOf(h)!, put = out(h, w); expect(h.rock).toBeNull(); expect(villageOf(h)).toBeNull(); expect(h.table.timber).toBe(true);
      expect(depthOf("black", h.x, h.z), h.name).toBeGreaterThan(2600); expect(Math.hypot(h.x - LOOKOUT.x, h.z - LOOKOUT.z)).toBeGreaterThan(1500);
      // The table: over the highest ground below it, and that is nearly level.
      let low = Infinity, high = -Infinity; for (let a = 0; a < 12; a++) for (const r of [0, 17, 34]) { const y = height(h.x + Math.cos(a) * r, h.z + Math.sin(a) * r); low = Math.min(low, y); high = Math.max(high, y); }
      expect(high - low, h.name).toBeLessThan(9); expect(h.table.top - high).toBeGreaterThan(OVER - 2); expect(h.table.top - low).toBeLessThan(OVER + 9);
      // Cracks: from every part of it, and one of them near enough to be seen.
      const parts = [[0, w.far], [28, w.far], [-28, w.far], [0, w.far + 28], [0, 30], [0, 0], [44, 0], [-44, 0], [0, -34], [34, -28], [-34, -28], [40, 34], [-40, 34]].map(([x, z]) => put(x, z)); let near = Infinity;
      for (const [px, pz] of parts) { for (let u = -520; u <= 520; u += 14) for (let v = -520; v <= 520; v += 14) { const d = Math.hypot(u, v); if (d > 520 || d > near && d > FROM_CRACK) continue; const c = crackAt(px + u, pz + v); if (c.hot > 0.25 && c.far < 9) near = Math.min(near, d); } expect(ventsNear(px, pz, FROM_VENT).length, h.name).toBe(0); }
      expect(near, h.name).toBeGreaterThan(FROM_CRACK - 12); expect(near, h.name).toBeLessThan(500);
      // Free air on all sides.
      for (let a = 0; a < 16; a++) for (const r of [180, 320, 520]) expect(height(h.x + Math.cos(a) * r, h.z + Math.sin(a) * r), h.name).toBeLessThan(h.table.top + r * 0.05);
    }
  }, 120000);

  it("are as far from each other as havens are, and neighbours differ", () => {
    let alone = 0;
    for (const h of black) {
      const next = Math.min(...around.filter((q) => q !== h).map((q) => Math.hypot(q.x - h.x, q.z - h.z))); expect(next, h.name).toBeGreaterThan(4800); expect(next, h.name).toBeLessThan(17000); if (next > 14000) alone++;
      for (const q of black) if (q !== h && Math.abs(q.i - h.i) < 2 && Math.abs(q.j - h.j) < 2) { expect(q.name).not.toBe(h.name); if (q.temper !== "cold" && h.temper !== "cold") expect(worksOf(q)!.plan, `${h.name} ${q.name}`).not.toBe(worksOf(h)!.plan); }
    }
    expect(alone).toBeLessThan(2); // (at the very corner of the land)
    for (const t of ["warm", "cold", "left"]) expect(black.filter((h) => h.temper === t).length, t).toBeGreaterThan(6);
    for (const p of ["stack", "wheel", "crane", "bell", "battery"]) expect(black.filter((h) => worksOf(h)!.plan === p).length, p).toBeGreaterThan(4);
  });

  it("begin so near that who comes out of the dunes finds the first one within a leg, and it is lived in", () => {
    for (let z = -32000; z <= 32000; z += 2000) {
      let x = 40000; while (landAt(x, z).share < 1) x += 100;
      const near = black.map((h) => ({ h, d: Math.hypot(h.x - x, h.z - z) })).sort((a, b) => a.d - b.d)[0]; expect(near.d, String(z)).toBeLessThan(14000);
      if (depthOf("black", near.h.x, near.h.z) < 7000) expect(near.h.temper, near.h.name).toBe("warm");
    }
    let offered = 0; const last = dunes.filter((h) => h.x < 56000 && Math.abs(h.z) < 32000 && Math.min(...black.map((q) => Math.hypot(q.x - h.x, q.z - h.z))) < 14000);
    for (const h of last) if (ways(newJourney(1, h), h.x, h.z, Math.PI / 2).some((w) => w.to.land === "black")) offered++;
    expect(last.length).toBeGreaterThan(2); expect(offered / last.length).toBeGreaterThan(0.6);
  }, 60000);

  it("are the same every time", () => {
    const h = black[4]; expect(havenIn(h.i, h.j)).toBe(h); const a = raise(h, 1).k, b = raise(h, 1).k; expect(a.points).toBe(b.points); expect(b.people).toEqual(a.people);
    for (let i = 0; i < a.points * 3; i += 7) if (a.places[i] !== b.places[i]) throw new Error("another one");
    // Finer or coarser, the same people stand in the same places.
    expect(raise(h, 0).k.people).toEqual(a.people);
  });

  it("stand on their flow: houses on level ground, walls down to the lava, ways from one thing to another", () => {
    for (const h of black) {
      const w = worksOf(h)!, name = `${h.name} ${w.plan}`;
      for (const b of w.banks) { for (const a of [-1, 1]) for (const c of [-1, 1]) expect(w.lie(b.x + Math.cos(b.turn) * a * b.hx + Math.sin(b.turn) * c * b.hz, b.z - Math.sin(b.turn) * a * b.hx + Math.cos(b.turn) * c * b.hz), name).toBeGreaterThan(b.foot); for (const q of b.arches) { expect(q.y + q.h, name).toBeLessThan(b.top - 0.6); expect(Math.abs(q.u) + q.w / 2, name).toBeLessThan(b.hx - 0.3); expect(q.y).toBeGreaterThan(w.lie(b.x + q.u, b.z + b.hz + 1) - 0.4); } }
      for (const q of w.houses) { const on = Math.max(...w.flows.filter((f) => !f.young).map((f) => flowAt(f, q.x, q.z, w.lie)), ...w.banks.filter((b) => Math.abs(inX(b, q.x, q.z)) < b.hx && Math.abs(inZ(b, q.x, q.z)) < b.hz).map((b) => b.top)); expect(Math.abs(q.y - on), name).toBeLessThan(0.45); expect(q.z + Math.max(q.hx, q.hz), name).toBeLessThan(w.far - WIDE - 2); expect(Math.abs(q.x) + Math.min(q.hx, q.hz)).toBeLessThan(56); }
      expect(w.houses.length, name).toBeGreaterThan(5); expect(w.mark.top).toBeGreaterThan(w.left && w.mark.kind === "chimney" ? 14 : 25); expect(w.mark.top).toBeLessThan(42);
      // One arrives between things, not in one of them.
      const { a, b } = w.bridge; expect(Math.hypot(b[0], b[2] - w.far)).toBeLessThan(33); for (const q of [...w.furnaces.map((f) => ({ ...f, r: f.r0 })), ...w.stacks.map((f) => ({ ...f, r: f.r0 }))]) expect(Math.hypot(q.x - a[0], q.z - a[2] + 1.5), name).toBeGreaterThan(q.r + 1.2);
    }
  });

  it("keep the budget", () => {
    for (const { h, w, k, soft } of built) {
      const living = k.people.length * 570 + k.beasts.length * 760 + k.perches.length * 60, name = `${h.name} ${w.plan}`;
      expect(k.points, name).toBeLessThan(POINTS - 6000); expect(k.big + k.small, name).toBeLessThan(CORNERS - 6); expect(soft.points).toBeLessThan(9000); expect(soft.corners).toBeLessThan(48000); expect(k.people.length).toBeLessThanOrEqual(CROWD);
      expect((k.big + k.small + soft.corners) / 3 + living, name).toBeLessThan(65000);
      for (let i = 0; i < k.points * 3; i++) if (!Number.isFinite(k.places[i])) throw new Error("a place that is no number: " + name);
      for (let i = 0; i < k.points * 4; i++) if (!Number.isFinite(k.on[i])) throw new Error("a point without its numbers: " + name);
    }
    for (const { h, w } of built.slice(0, 5)) expect(raise(h, 2).k.points, w.plan).toBeLessThan(POINTS - 1);
  });

  it("burn where people live, in one gate where a ruler has been at work, and nowhere where the lava has come back", () => {
    for (const { h, w, k } of built) {
      const hot = k.how.subarray(0, k.points * 4).filter((_, i) => i % 4 === 0).reduce((n, s) => n + (s === HOT ? 1 : 0), 0), stars = k.lamps.filter((l) => l.star > 0).length, name = `${h.name} ${w.plan}`;
      if (h.temper === "warm") { expect(hot, name).toBeGreaterThan(150); expect(stars, name).toBeGreaterThan(30); expect(k.people.length, name).toBeGreaterThan(12); expect(k.flames.length).toBeGreaterThan(0); expect(k.smokes.length).toBeGreaterThan(3); expect(k.sparks.length).toBeGreaterThan(0); expect(k.perches.length).toBeGreaterThan(10); }
      else if (h.temper === "cold") { expect(w.banks.flatMap((b) => b.arches).filter((a) => a.heat > 0).length).toBe(1); expect(w.stacks.filter((s) => s.smoke > 0).length).toBe(1); expect(stars).toBeGreaterThan(8); expect(k.people.length).toBeLessThanOrEqual(3); expect(k.people.every((p) => p.does === STARES)).toBe(true); expect(k.beasts.length).toBe(0); }
      else { expect(hot, name).toBe(0); expect(k.smokes.length + k.flames.length + k.sparks.length).toBe(0); expect(k.lamps.length, name).toBe(1); expect(k.people.length).toBeLessThanOrEqual(1); expect(w.tongues.length).toBeGreaterThan(1); expect(w.flows.some((f) => f.young)).toBe(true); }
    }
  });

  it("nobody floats: stone, lava or iron under all feet", () => {
    for (const { h, k, s, w } of built) for (const p of [...k.people, ...k.beasts]) {
      const table = Math.hypot(p.x, p.z - s.far) < WIDE && Math.abs(p.y) < 0.1, bridge = Math.hypot(p.x - w.bridge.a[0], p.z - w.bridge.a[2]) < 1.5 && Math.abs(p.y - w.bridge.a[1]) < 0.3;
      const on = Math.max(...w.flows.map((f) => flowAt(f, p.x, p.z, w.lie)), ...w.banks.filter((b) => Math.abs(inX(b, p.x, p.z)) < b.hx && Math.abs(inZ(b, p.x, p.z)) < b.hz).map((b) => b.top), w.lie(p.x, p.z));
      expect(table || bridge || Math.abs(on - p.y) < 0.2, `${h.name} ${w.plan}: ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
      if (!table && !bridge) for (const q of w.houses) expect(Math.abs(inX(q, p.x, p.z)) < q.hx && Math.abs(inZ(q, p.x, p.z)) < q.hz).toBe(false);
    }
  });

  it("leave the approach free, and nothing high on the table but thin masts on the side of the works", () => {
    for (const { h, k, s } of built) {
      let worst = 0;
      for (let i = 0; i < k.points; i++) {
        const x = k.places[i * 3], y = k.places[i * 3 + 1], z = k.places[i * 3 + 2] - s.far, r = Math.hypot(x, z), stuff = k.how[i * 4], thin = stuff === ROPE || stuff === POLE || stuff === CLOTH || stuff === LAMP;
        if (z > -8) worst = Math.max(worst, y > 0.06 ? y : 0);
        if (r < 34 && y > 6 && !thin) worst = Math.max(worst, y);
        if (r < 24 && y > 0.1 && !(thin && y > 5)) worst = Math.max(worst, 100 + y);
      }
      expect(worst, h.name).toBe(0);
    }
  });

  it("show their faces the right way round", () => {
    for (const { h, w, k } of built) {
      let wrong = 0, many = 0; const P = k.places, N = k.faces;
      for (let i = 0; i < k.big + k.small; i += 3) {
        const a = k.index[i], b = k.index[i + 1], c = k.index[i + 2], stuff = k.how[a * 4]; if (stuff === ROPE || stuff === CLOTH || stuff === TURN) continue;
        const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-3) continue;
        many++; if ((nx * (N[a * 4] + N[b * 4] + N[c * 4]) + ny * (N[a * 4 + 1] + N[b * 4 + 1] + N[c * 4 + 1]) + nz * (N[a * 4 + 2] + N[b * 4 + 2] + N[c * 4 + 2])) / l < -40) wrong++;
      }
      expect(wrong / many, `${h.name} ${w.plan}`).toBeLessThan(0.01);
    }
  });
});

describe("what stops one there", () => {
  it("is where it is drawn: blocks and lava lie on its surface", () => {
    for (const { h, w, k } of built) {
      const solid = forgeSolid(w); let off = 0, all = 0;
      for (let i = 0; i < k.big; i += 3) {
        const o = k.index[i], stuff = k.how[o * 4]; if (stuff !== DRESSED && stuff !== LAVA && stuff !== ROOM) continue;
        const at = (n: number): number => (k.places[o * 3 + n] + k.places[k.index[i + 1] * 3 + n] + k.places[k.index[i + 2] * 3 + n]) / 3, d = solid(at(0), at(1), at(2), 50)?.d ?? 50;
        // (What lies deeper is the inside of a hearth or of the ground.)
        all++; if (d > 1.6) off++;
      }
      expect(off / all, `${h.name} ${w.plan}`).toBeLessThan(0.03);
    }
  });

  it("lets nobody through a house, a chimney or a pier, and points out of it", () => {
    const o = none();
    for (const h of black.slice(0, 24)) {
      const w = worksOf(h)!, world = out(h, w), inside: [number, number, number][] = [...w.houses.filter((q) => q.hz > 2).map((q): [number, number, number] => [q.x, q.y + q.wall * 0.4, q.z]), ...w.stacks.map((q): [number, number, number] => [q.x, (q.y + q.top) / 2, q.z]), ...w.furnaces.map((q): [number, number, number] => [q.x, q.y + 3, q.z]), ...piersOf(w).map((q): [number, number, number] => [q.x, -SLAB - 8, q.z]), ...w.banks.filter((q) => q.arches.length).map((q): [number, number, number] => [q.x, (q.top + q.foot) / 2, q.z + q.hz - 0.7])];
      for (const [px, py, pz] of inside) { const [x, z] = world(px, pz), y = h.table.top + py; Object.assign(o, none()); nearStilts(x, y, z, o); expect(o.d, `${h.name} ${w.plan}`).toBeLessThan(-0.3); // Out along the way it points, and out of what one gets into then: in the end one is outside.
        let at = [x, y, z]; for (let n = 0; n < 14 && o.d < 0; n++) { expect(Math.hypot(o.nx, o.ny, o.nz)).toBeCloseTo(1, 1); const d = -o.d + 0.3; at = [at[0] + o.nx * d, at[1] + o.ny * d, at[2] + o.nz * d]; Object.assign(o, none()); nearStilts(at[0], at[1], at[2], o); } expect(o.d, `${h.name} ${w.plan} ${px.toFixed(0)} ${py.toFixed(0)} ${pz.toFixed(0)}`).toBeGreaterThan(0); }
    }
    expect(nearStilts(0, 50, 0, none()).d).toBe(120); expect(nearStilts(black[0].x + 500, 80, black[0].z, none()).d).toBe(120);
  });

  it("stops an aircraft that flies into the works", () => {
    let hits = 0;
    for (const h of black.slice(0, 8)) {
      const w = worksOf(h)!, a = h.wall, s = Math.sin(a), c = Math.cos(a), [x, z] = out(h, w)(0, -8), high = h.table.top + w.level - 5;
      // From behind, where nobody lands.
      const f = createFlight(HERON, { x: x + s * 220, z: z - c * 220, y: high, heading: a + Math.PI, speed: 45 }), r = newRun(f, a, 1, 5000, null, 1, h.table); r.storms = false; f.vy = 0;
      let struck = false; for (let i = 0; i < 9 * 120 && !struck; i++) { runStep(r, f, { x: 0, y: Math.max(-1, Math.min(1, (high - f.y) * 0.25 - f.vy * 0.12)), beat: f.y < high ? 1 : 0, fold: 0 }, 1 / 120); struck = f.crashed || f.events.some((e) => e.type === "scrape"); f.events.length = 0; }
      if (struck) hits++;
    }
    expect(hits).toBeGreaterThanOrEqual(7);
  }, 60000);

  it("has air under the table: one can fly between its piers", () => {
    for (const h of black.slice(0, 12)) { const w = worksOf(h)!, world = out(h, w); let free = 0; for (let k = 0; k < PIERS.many; k++) { const a = (k + 1) / PIERS.many * Math.PI * 2, [x, z] = world(Math.cos(a) * PIERS.r, w.far + Math.sin(a) * PIERS.r), o = none(); nearestStone(x, h.table.top - 10.5, z, o); if (o.d > 4.5) free++; } expect(free, h.name).toBeGreaterThan(PIERS.many - 4); }
  });
});

/** Flies to the table over the lava, and down to it on a slope. */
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
describe("the table of basalt", () => {
  it("holds every aircraft, whichever side it comes from but that of the works", () => {
    const told: string[] = []; let won = 0, all = 0;
    for (const c of CRAFTS) for (let k = 0; k < 6; k++) {
      const h = black[(k * 7 + CRAFTS.indexOf(c)) % black.length], s = SPECS[c], a = h.wall + Math.PI + (k / 5 - 0.5) * 3.9, x = h.x + Math.sin(a) * 1500, z = h.z - Math.cos(a) * 1500, heading = Math.atan2(h.x - x, -(h.z - z)), f = createFlight(s, { x, z, y: h.table.top + 45, heading, speed: 40 }), r = newRun(f, heading, 1, 9000, null, 1, h.table), fly = pilot();
      for (let i = 0; i < 200 * 120 && !r.end; i++) { runStep(r, f, fly(f, r), 1 / 120); f.events.length = 0; }
      all++; if (r.end === "landed") { won++; expect(f.y - s.stand).toBeCloseTo(h.table.top, 0); } else told.push(`${s.name} at ${h.name} (${worksOf(h)!.plan}) from ${(k / 5 - 0.5).toFixed(1)}: ${r.end}, left ${r.left.toFixed(0)}, hull ${r.hull.toFixed(2)}`);
      if (r.end === "landed") { const o = launch(f.x, f.y, f.z, h.wall), near = none(); for (const d of [60, 120, 200]) expect(nearestStone(f.x + Math.sin(o) * d, f.y + 4 + d * 0.06, f.z - Math.cos(o) * d, near).d, h.name).toBeGreaterThan(8); }
    }
    expect(won / all, told.join("\n")).toBeGreaterThan(0.93);
  }, 240000);
});
