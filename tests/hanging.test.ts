import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, HERON, SPECS } from "../src/flight/spec";
import * as STUFFS from "../src/render/havens/kit";
import { BOARD, CLOTH, CORNERS, Kit, LAMP, LEAF, LIFT, PALE, POINTS, POLE, ROOM, ROPE, STARES, TURN } from "../src/render/havens/kit";
import { CROWD } from "../src/render/havens/people";
import { plan } from "../src/render/havens/plan";
import { survey, type Site } from "../src/render/havens/site";
import { Soft } from "../src/render/havens/soft";
import { launch, newJourney, ways } from "../src/run/journey";
import { newRun, runStep, type Run } from "../src/run/run";
import { wallNear } from "../src/world/canyon";
import { height } from "../src/world/dunes";
import { spanAt, wallOf, WIDE } from "../src/world/hanging";
import { APART, FAR, farFrom, INSIDE } from "../src/world/hanging-spots";
import { FACE, FALLS, fallIn, POOL, worldOf, type Fall } from "../src/world/falls-site";
import { hangingOf, havenIn, havensNear, lighthouseOf, nearStilts, villageOf, worksOf, type Haven } from "../src/world/havens";
import { depthOf, FLOOR, landAt } from "../src/world/lands";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { floorAt, inX, inZ } from "../src/world/stilts";

const around = havensNear(0, -76000, 62000), canyon = around.filter((h) => h.land === "canyon"), dunes = around.filter((h) => !h.land);
const run = <T>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const raise = (h: Haven, fine: number): { k: Kit; s: Site; soft: Soft } => {
  const s = run(survey(h)), k = new Kit(0), soft = new Soft();
  k.clear((h.i * 7919 + h.j * 104729) | 0, fine); k.table = s.far - 36; k.use(0, 0, 0.5); run(plan(k, s)); run(k.light()); k.close(); run(soft.raise(k, s));
  return { k, s, soft };
};
const none = (): Near => ({ d: 120, nx: 0, ny: 1, nz: 0, rock: null });
// (One of each arrangement and temper.)
const keyOf = (h: Haven): string => `${hangingOf(h)!.plan} ${h.temper}`, some = canyon.filter((h, n) => canyon.findIndex((q) => keyOf(q) === keyOf(h)) === n), built = some.map((h) => ({ h, v: hangingOf(h)!, name: `${h.name} ${keyOf(h)}`, ...raise(h, 1) }));
const world = (h: Haven, x: number, z: number): [number, number] => { const s = Math.sin(h.wall), c = Math.cos(h.wall); return [h.x + s * (FAR - z) + c * x, h.z - c * (FAR - z) + s * x]; };

describe("the havens of the canyon", () => {
  it("have changed nothing at home", () => {
    let sum = 0; const home = havensNear(0, 0, 40000); for (const h of home) sum += h.x * 3 + h.z * 7 + h.table.top * 11 + h.wall * 1000 + h.name.length * 13 + h.temper.length * 17 + h.lacks.length * 19;
    expect(home.length).toBe(30); expect(sum).toBeCloseTo(759715.1211780765, 4); expect(home.every((h) => h.land === null && hangingOf(h) === null)).toBe(true);
  });

  it("hang in wide gorges well inside the land, as far from each other as havens do", () => {
    expect(canyon.length).toBeGreaterThan(40);
    for (const h of canyon) {
      expect(depthOf("canyon", h.x, h.z), h.name).toBeGreaterThanOrEqual(INSIDE - 200); expect(landAt(h.x, h.z).share).toBeGreaterThan(0.99); expect(h.rock).toBeNull(); expect(h.table.timber).toBe(true); expect(villageOf(h)).toBeNull(); expect(lighthouseOf(h)).toBeNull();
      expect(h.table.top, h.name).toBeGreaterThan(108); expect(h.table.top, h.name).toBeLessThan(140);
      // The rock is clear of the table everywhere, and there is room to fly past it.
      for (let k = 0; k < 48; k++) for (const r of [0, 12, 24, WIDE + 1]) expect(height(h.x + Math.cos(k / 24 * Math.PI) * r, h.z + Math.sin(k / 24 * Math.PI) * r), `${h.name}: rock through the table`).toBeLessThan(h.table.top - 0.9);
      const [mx, mz] = world(h, 0, FAR + WIDE + 40), near = none(); expect(wallNear(mx, h.table.top + 8, mz, near), h.name).toBe(true); expect(near.d, `${h.name}: too narrow`).toBeGreaterThan(24);
      // (Nobody is sent from one to the next one if that is nearer than 5.2 km, see journey.ts.)
      const next = Math.min(...around.filter((q) => q !== h).map((q) => Math.hypot(q.x - h.x, q.z - h.z))); expect(next, h.name).toBeGreaterThan(4500); expect(next, h.name).toBeLessThan(14000);
      for (const q of canyon) if (q !== h && Math.abs(q.i - h.i) < 2 && Math.abs(q.j - h.j) < 2) { expect(q.name).not.toBe(h.name); if (q.i !== h.i && q.j === h.j && q.temper !== "cold" && h.temper !== "cold") expect(hangingOf(q)!.plan, `${h.name} ${q.name}`).not.toBe(hangingOf(h)!.plan); }
    }
    for (const t of ["warm", "cold", "left"]) expect(canyon.filter((h) => h.temper === t).length, t).toBeGreaterThan(8);
    expect(new Set(canyon.map((h) => hangingOf(h)!.plan)).size).toBe(5);
  }, 60000);

  it("begin so near that who comes out of the dunes finds the first one within a leg, and it is lived in", () => {
    for (let x = -30000; x <= 30000; x += 3000) {
      let z = -40000; while (landAt(x, z).share < 1 || landAt(x, z).land !== "canyon") z -= 100;
      const near = canyon.map((h) => ({ h, d: Math.hypot(h.x - x, h.z - z) })).sort((a, b) => a.d - b.d)[0]; expect(near.d, String(x)).toBeLessThan(14000);
      if (depthOf("canyon", near.h.x, near.h.z) < 7000) expect(near.h.temper).toBe("warm");
    }
    let offered = 0; const last = dunes.filter((h) => h.z < -36000 && h.z > -56000 && Math.min(...canyon.map((q) => Math.hypot(q.x - h.x, q.z - h.z))) < 14000);
    for (const h of last) if ([0, -0.5, 0.5].some((a) => ways(newJourney(1, h), h.x, h.z, a).some((w) => w.to.land === "canyon"))) offered++;
    expect(last.length).toBeGreaterThan(2); expect(offered / last.length).toBeGreaterThan(0.7);
  }, 60000);

  it("keep well away from every waterfall: the table, the village, the long bridge and the way in to land", () => {
    const falls: Fall[] = []; for (let a = -14; a <= 14; a++) for (let b = -29; b <= -6; b++) { const f = fallIn(a, b); if (f) falls.push(f); }
    expect(falls.length).toBeGreaterThan(100); let least = Infinity;
    for (const h of canyon) {
      const { span, decks, far } = hangingOf(h)!, places: [number, number][] = [[0, far], ...decks.map((p): [number, number] => [p.x, p.z])];
      for (let t = 0; t <= 1; t += 0.1) { const [x, , z] = spanAt(span, t); places.push([x, z]); }
      for (let x = -470; x <= 470; x += 47) places.push([x, far]);
      for (const f of falls) {
        if (Math.hypot(f.x - h.x, f.z - h.z) > 2000) continue;
        // (Its water comes down over this place, and into that one.)
        const water = [worldOf(f, 0, FACE), worldOf(f, 0, POOL.z)]; for (const [x, z] of places) { const [wx, wz] = world(h, x, z); expect(Math.hypot(wx - f.x, wz - f.z), `${h.name}: a waterfall`).toBeGreaterThanOrEqual(APART - 4); for (const w of water) expect(Math.hypot(wx - w[0], wz - w[1]), `${h.name}: its water`).toBeGreaterThan(APART - 40); }
        least = Math.min(least, farFrom(h.x, h.z, Math.sin(h.wall), -Math.cos(h.wall), f.x, f.z));
      }
    }
    expect(least).toBeGreaterThanOrEqual(400); expect(least).toBeLessThan(600);
  }, 60000);

  it("are the same every time", () => {
    const h = canyon[4]; expect(havenIn(h.i, h.j)).toBe(h); const a = raise(h, 1).k, b = raise(h, 1).k; expect(a.points).toBe(b.points); expect(JSON.stringify(a.people)).toBe(JSON.stringify(b.people));
    for (let i = 0; i < a.points * 3; i += 7) if (a.places[i] !== b.places[i]) throw new Error("another one");
  });
});

describe("what havens are made of", () => {
  it("has a number of its own for everything", () => {
    const K = STUFFS as unknown as Record<string, number>, of = (...names: string[]): number[] => names.map((n) => { expect(typeof K[n], n).toBe("number"); return K[n]; }), alone = (list: number[], what: string): void => expect(new Set(list).size, what).toBe(list.length);
    const stuffs = of("ROCK", "WASH", "WOOD", "IRON", "CLAY", "CLOTH", "ROPE", "ROOM", "LAMP", "SAND", "TURN", "POLE", "DRESSED", "SACK", "DEEP", "LIFT", "BOARD", "CRUST", "PALE", "FLAGS", "HOT", "WHEEL", "BEAT", "LAVA", "LEAF");
    alone(stuffs, "stuffs"); expect(Math.max(...stuffs), "what turns has five bits for it").toBeLessThan(32);
    const dyes = of("LINEN", "INDIGO", "OCHRE", "MADDER", "NIGHT", "ROSE", "SAGE", "BROWN", "BARE"); alone([...dyes, ...of("RAW_BOARD", "TABLE_BOARD", "REED", "SHEET", "TARRED", "SLATE", "PAVED", "TABLE_STONE", "PAVED_RED")], "boards"); expect(K.REDDISH).toBeGreaterThan(Math.max(...dyes));
    alone(of("OLD", "YOUNG", "SLAG", "ORE", "COAL"), "lava"); alone(of("FIRE", "RUNNING", "STEADY"), "fire"); alone([0, ...of("RAW", "RED")], "rock");
  });

  it("stands only where the shader asks for it: each of these belongs to some lands, and is not looked for in the others", () => {
    const one = (list: Haven[], temper: string): Haven => list.find((h) => h.temper === temper)!, salt = havensNear(-76000, 0, 34000).filter((h) => h.land === "salt"), coast = havensNear(0, 70000, 45000).filter((h) => h.land === "coast"), black = havensNear(80000, 0, 38000).filter((h) => h.land === "black");
    for (const temper of ["warm", "cold", "left"]) for (const [land, list] of [["dunes", dunes], ["salt", salt], ["coast", coast], ["black", black], ["canyon", canyon]] as const) {
      const h = one(list, temper), { k } = raise(h, 1), there = new Set<number>(), red = new Set<number>(); expect(!!worksOf(h)).toBe(land === "black"); expect(!!hangingOf(h)).toBe(land === "canyon");
      for (let i = 0; i < k.points; i++) { const q = i * 4, own = k.how[q], dye = k.how[q + 3], through = own === TURN || own === STUFFS.WHEEL || own === STUFFS.BEAT, stuff = own === POLE || own === LIFT ? dye : through ? dye & 31 : own; there.add(stuff); if (stuff === STUFFS.ROCK && (through ? dye >> 5 : own === LIFT ? 0 : dye) === STUFFS.RED) red.add(stuff); }
      const only = (stuff: number, ...where: string[]): void => { if (!where.includes(land)) expect(there.has(stuff), `${stuff} in the ${land}, ${temper}`).toBe(false); };
      only(LEAF, "canyon"); only(STUFFS.FLAGS, "black"); only(STUFFS.HOT, "black"); only(STUFFS.LAVA, "black"); only(STUFFS.CRUST, "salt"); only(PALE, "coast", "canyon"); if (land !== "canyon") expect(red.size, land).toBe(0);
      if (land === "canyon" && temper !== "cold") expect(there.has(LEAF) && there.has(PALE)).toBe(true); if (land === "black") expect(there.has(STUFFS.LAVA)).toBe(true);
    }
  }, 90000);
});

describe("a village on the wall of a gorge", () => {
  it("is held by the rock: decks and houses reach into it, beams begin in it, and nothing stands in the way of the table", () => {
    for (const h of canyon) {
      const v = hangingOf(h)!, { lie } = v, name = `${h.name} ${keyOf(h)}`;
      for (const p of v.decks) {
        if (p.kind !== "beams") { let high = -1e9; for (const a of [-0.98, 0, 0.98]) for (const b of [-0.98, 0, 0.98]) high = Math.max(high, lie.ground(p.x + Math.cos(p.turn) * a * p.hx + Math.sin(p.turn) * b * p.hz, p.z - Math.sin(p.turn) * a * p.hx + Math.cos(p.turn) * b * p.hz)); expect(high, `${name}: rock through a terrace`).toBeLessThan(p.y + 0.05); continue; }
        const back = (a: number): number => { const x = p.x + Math.cos(p.turn) * a * p.hx - Math.sin(p.turn) * p.hz, z = p.z - Math.sin(p.turn) * a * p.hx - Math.cos(p.turn) * p.hz; return lie.ground(x, z) - p.y; }; expect(Math.max(back(-0.8), back(0), back(0.8)), `${name}: a deck in the air at ${p.x.toFixed(0)}, ${p.y.toFixed(0)}`).toBeGreaterThan(0);
        const fx = p.x + Math.sin(p.turn) * p.hz, fz = p.z + Math.cos(p.turn) * p.hz; expect(lie.ground(fx, fz), `${name}: a deck in the rock`).toBeLessThan(p.y);
      }
      for (const q of v.homes) {
        const at = (b: number, y: number): number => lie.ground(q.x + Math.sin(q.turn) * q.hz * b, q.z + Math.cos(q.turn) * q.hz * b) - q.y - y;
        if (v.decks[q.deck]?.kind !== "stone" && !(v.hollow && q.make === "stone" && q.deck < 0 && q.y > v.hollow.y - 1)) { expect(at(-1, 0), `${name}: a house in the air at ${q.x.toFixed(0)}, ${q.y.toFixed(0)}, ${q.z.toFixed(0)}`).toBeGreaterThan(-0.9); expect(at(1, q.high), `${name}: a house in the rock at ${q.x.toFixed(0)}, ${q.y.toFixed(0)}, ${q.z.toFixed(0)}`).toBeLessThan(0.3); }
        if (q.y + wallOf(q) > -30) expect(Math.hypot(q.x, q.z - v.far) - Math.hypot(q.hx, 0), `${name}: a house at the table`).toBeGreaterThan(WIDE - 1);
      }
      for (const s of v.struts) expect(lie.ground(s.a[0], s.a[2]) - s.a[1], `${name}: a beam out of nothing`).toBeGreaterThan(-1.5);
      for (const w of v.ways) if (!w.lost) for (const [n, e] of [[w.from, w.a], [w.to, w.b]] as const) { const p = v.decks[n]; expect(Math.abs(inX(p, e[0], e[2])) < p.hx + 1.2 && Math.abs(inZ(p, e[0], e[2])) < p.hz + 1.4 && Math.abs(floorAt(p, e[0], e[2]) - e[1]) < 1.2 || lie.ground(e[0], e[2]) > e[1] - 1.6, `${name}: a way to nowhere`).toBe(true); }
      // Over a hundred metres of drop, and people on both sides.
      if (h.temper !== "cold") { const ys = v.homes.flatMap((q) => [q.y, q.y + wallOf(q)]); expect(Math.max(...ys) - Math.min(...ys), name).toBeGreaterThan(80); expect(v.homes.filter((q) => q.side < 0).length, name).toBeGreaterThan(3); expect(v.homes.length, name).toBeGreaterThan(50); }
    }
  }, 60000);

  it("has a long bridge that one can fly over to the table, and under above the river", () => {
    for (const h of canyon) {
      const { span, far, lie } = hangingOf(h)!, long = Math.hypot(span.b[0] - span.a[0], span.b[2] - span.a[2]); expect(long, h.name).toBeGreaterThan(130); expect(Math.abs(span.a[0])).toBeGreaterThan(WIDE + 10);
      for (let i = 1; i < 20; i++) { const [x, y, z] = spanAt(span, i / 20); if (Math.abs(z - far) < 40) expect(y + 1.2, `${h.name}: too high`).toBeLessThan(-4); if (i > 4 && i < 16) expect(y - lie.ground(x, z), `${h.name}: too low`).toBeGreaterThan(48); expect(h.table.top + y).toBeGreaterThan(FLOOR + 40); }
    }
  });

  it("keeps the budget", () => {
    let most = 0;
    for (const { name, k, soft } of [...built, ...canyon.filter((h) => !some.includes(h)).map((h) => ({ name: `${h.name} ${keyOf(h)}`, ...raise(h, 1) }))]) {
      const living = k.people.length * 570 + k.beasts.length * 760 + k.perches.length * 60; most = Math.max(most, k.points);
      expect(k.points, name).toBeLessThan(POINTS - 1); expect(k.big + k.small, name).toBeLessThan(CORNERS - 6); expect(soft.points, name).toBeLessThan(9000); expect(soft.corners, name).toBeLessThan(48000); expect(k.people.length, name).toBeLessThanOrEqual(CROWD);
      expect((k.big + k.small + soft.corners) / 3 + living, name).toBeLessThan(69000);
      for (let i = 0; i < k.points * 3; i++) if (!Number.isFinite(k.places[i])) throw new Error("a place that is no number: " + name);
      for (let i = 0; i < k.points * 4; i++) if (!Number.isFinite(k.on[i])) throw new Error("a point without its numbers: " + name);
    }
    expect(most).toBeGreaterThan(40000); expect(most, "no room left").toBeLessThan(61300);
  }, 90000);

  it("is lit where people live, white where a ruler has been at work, and by one lamp where they have left", () => {
    for (const { h, k, name } of built) {
      const stars = k.lamps.filter((l) => l.star > 0).length;
      if (h.temper === "warm") { expect(stars, name).toBeGreaterThan(60); expect(k.people.length, name).toBeGreaterThan(12); expect(k.perches.length).toBeGreaterThan(15); expect(k.beasts.length).toBeGreaterThan(0); }
      else if (h.temper === "cold") { expect(stars, name).toBeGreaterThan(12); expect(k.people.length).toBeLessThanOrEqual(3); expect(k.people.every((p) => p.does === STARES)).toBe(true); expect(k.perches.length + k.beasts.length).toBe(0); }
      else { expect(k.lamps.length, name).toBe(1); expect(k.people.length).toBeLessThanOrEqual(1); expect(k.perches.length).toBeGreaterThan(8); }
    }
  });

  it("nobody floats: boards, stone or a bridge under all feet", () => {
    for (const { v, k, s, name } of built) for (const p of [...k.people, ...k.beasts]) {
      const where = `${name}: ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`, o = v.hollow, g = v.gangway.a;
      const table = Math.hypot(p.x, p.z - s.far) < WIDE && Math.abs(p.y) < 0.1, way = Math.hypot(p.x - g[0], p.z - g[2]) < 1.8 && Math.abs(p.y - g[1]) < 0.3, long = Math.hypot(p.x - v.span.a[0], p.z - v.span.a[2]) < 1.5 && Math.abs(p.y - v.span.a[1]) < 0.3, yard = !!o && p.x > o.x0 && p.x < o.x1 && Math.abs(p.y - o.y) < 0.2;
      expect(table || way || long || yard || v.decks.some((q) => Math.abs(inX(q, p.x, p.z)) < q.hx + 0.6 && Math.abs(inZ(q, p.x, p.z)) < q.hz + 0.6 && Math.abs(floorAt(q, p.x, p.z) - p.y) < 0.35), where).toBe(true);
    }
  });

  it("leaves the approach along the gorge free, and nothing high on the table but thin masts on the side of the houses", () => {
    for (const { k, s, name } of built) {
      let worst = 0;
      for (let i = 0; i < k.points; i++) {
        const x = k.places[i * 3], y = k.places[i * 3 + 1], z = k.places[i * 3 + 2] - s.far, r = Math.hypot(x, z), stuff = k.how[i * 4], thin = stuff === ROPE || stuff === POLE || stuff === CLOTH || stuff === LAMP;
        if (z > -8 && z < 60 && y < 55) worst = Math.max(worst, y > 0.08 ? y : 0);
        if (r < 34 && y > 6 && !thin) worst = Math.max(worst, y);
        if (r < 24 && y > 0.1 && !(thin && y > 5)) worst = Math.max(worst, 100 + y);
      }
      expect(worst, name).toBe(0);
    }
  });

  it("shows its faces the right way round", () => {
    for (const { k, name } of built) {
      let wrong = 0, many = 0; const P = k.places, N = k.faces;
      for (let i = 0; i < k.big + k.small; i += 3) {
        const a = k.index[i], b = k.index[i + 1], c = k.index[i + 2], stuff = k.how[a * 4]; if (stuff === ROPE || stuff === CLOTH || stuff === TURN || stuff === LEAF || stuff === LIFT) continue;
        const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-3) continue;
        many++; if ((nx * (N[a * 4] + N[b * 4] + N[c * 4]) + ny * (N[a * 4 + 1] + N[b * 4 + 1] + N[c * 4 + 1]) + nz * (N[a * 4 + 2] + N[b * 4 + 2] + N[c * 4 + 2])) / l < -40) wrong++;
      }
      expect(wrong / many, name).toBeLessThan(0.012);
    }
  });
});

describe("what stops one there", () => {
  it("lets nobody through a house, the table or a deck, and points out of it", () => {
    const o = none();
    for (const h of canyon.slice(0, 24)) {
      const v = hangingOf(h)!, inside = (x: number, y: number, z: number, least: number, what: string): void => { const [wx, wz] = world(h, x, z); Object.assign(o, none()); nearStilts(wx, h.table.top + y, wz, o); expect(o.d, `${h.name} ${v.plan}: ${what}`).toBeLessThan(-least); expect(Math.hypot(o.nx, o.ny, o.nz)).toBeCloseTo(1, 3); };
      for (const q of v.homes) inside(q.x, q.y + q.high * 0.4, q.z, 0.4, "a house");
      for (const p of v.decks) if (p.gone < 1) inside(p.x, p.y - 0.2, p.z, 0.05, "a deck");
      inside(0, -0.6, v.far, 0.3, "the table"); if (!v.span.lost) { const m = spanAt(v.span, 0.46); inside(m[0], m[1] + 0.4, m[2], 0.1, "the long bridge"); }
    }
    expect(nearStilts(0, 50, 0, none()).d).toBe(120); expect(nearStilts(canyon[0].x + 900, 150, canyon[0].z, none()).d).toBe(120);
  });

  it("is where it is drawn: walls and boards lie on its surface", () => {
    for (const { v, k, h, name } of built) {
      if (v.left) continue; // (where roofs have come down only the walls still stop one)
      let off = 0, all = 0; const o = none();
      for (let i = 0; i < k.big; i += 3) {
        const a = k.index[i], stuff = k.how[a * 4]; if (stuff !== BOARD && stuff !== PALE && stuff !== ROOM) continue;
        const at = (n: number): number => (k.places[a * 3 + n] + k.places[k.index[i + 1] * 3 + n] + k.places[k.index[i + 2] * 3 + n]) / 3, [x, z] = world(h, at(0), at(2)); Object.assign(o, none()); nearStilts(x, h.table.top + at(1), z, o); all++; if (Math.abs(o.d) > 1.7) off++;
      }
      // (Roofs stand out over their walls, balconies as well; a house in a row stands half in the next one.)
      expect(off / all, name).toBeLessThan(0.10);
    }
  });

  it("stops an aircraft that flies at a house on the wall", () => {
    let hits = 0; const list = canyon.slice(0, 10);
    for (const h of list) {
      const v = hangingOf(h)!, q = [...v.homes].filter((p) => p.side > 0 && p.y > 22 && p.floors * p.high > 4).sort((p, r) => r.hx * r.floors - p.hx * p.floors)[0] ?? v.homes[0], high = h.table.top + q.y + 2, [x, z] = world(h, q.x, q.z + q.hz), [x0, z0] = world(h, q.x * 0.4, q.z + q.hz + 130), heading = Math.atan2(x - x0, -(z - z0)), f = createFlight(HERON, { x: x0, z: z0, y: high, heading, speed: 45 }), r = newRun(f, heading, 1, 5000, null, 1, h.table); r.storms = false; r.goal = { ...h.table, x: h.x + 50000 }; // (nobody helps it down)
      let struck = false; for (let i = 0; i < 6 * 120 && !struck; i++) { const off = Math.atan2(x - f.x, -(z - f.z)) - Math.atan2(f.vx, -f.vz); runStep(r, f, { x: Math.max(-1, Math.min(1, 6 * Math.atan2(Math.sin(off), Math.cos(off)))), y: Math.max(-1, Math.min(1, (high - f.y) * 0.25 - f.vy * 0.12)), beat: f.y < high ? 1 : 0, fold: 0 }, 1 / 120); struck = f.crashed || f.events.some((e) => e.type === "scrape"); f.events.length = 0; }
      if (struck) hits++;
    }
    expect(hits).toBeGreaterThanOrEqual(list.length - 1);
  }, 60000);
});

/** Flies to the table along the gorge, and down to it on a slope; round whatever stands in the way. */
function pilot(): (f: Flight, r: Run) => Controls {
  const at = none(), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; let resting = false;
  return (f, r) => {
    const dx = r.goal.x - f.x, dz = r.goal.z - f.z, far = Math.hypot(dx, dz); let off = Math.atan2(dx, -dz) - f.heading; off = Math.atan2(Math.sin(off), Math.cos(off));
    if (f.strain > 0.75) resting = true; else if (f.strain < 0.3) resting = false;
    // (Away from a wall that comes too near.)
    const s = Math.sin(f.heading), q = Math.cos(f.heading); if (far > 110) for (const e of [1, -1]) { const near = nearestStone(f.x + s * 60 + q * e * 26, f.y, f.z - q * 60 + s * e * 26, at).d; off -= e * Math.max(0, 24 - near) * 0.035; }
    const over = f.y - r.goal.top, want = Math.min(40, Math.max(0, far - 45) * 0.1), low = over < want; c.x = Math.max(-1, Math.min(1, 1.5 * off)); c.y = low ? 0.28 : f.onSand ? 0 : -0.12 - 0.4 * Math.min(1, Math.max(0, (over - want - 12) / 90)); c.beat = !resting && low ? 1 : 0; return c;
  };
}
describe("the table over the gorge", () => {
  it("holds every aircraft, up the gorge and down the gorge, and lets it go again", () => {
    const told: string[] = []; let won = 0, all = 0;
    for (const c of CRAFTS) for (let k = 0; k < 8; k++) {
      const h = canyon[(k * 7 + CRAFTS.indexOf(c) * 5) % canyon.length], s = SPECS[c], way = k % 2 ? 1 : -1, [x, z] = world(h, way * 330, FAR + 4), heading = Math.atan2(h.x - x, -(h.z - z)), f = createFlight(s, { x, z, y: h.table.top + 34, heading, speed: 38 }), r = newRun(f, heading, 1, 9000, null, 1, h.table), fly = pilot();
      for (let i = 0; i < 200 * 120 && !r.end; i++) { runStep(r, f, fly(f, r), 1 / 120); f.events.length = 0; }
      all++; if (r.end === "landed") { won++; expect(f.y - s.stand).toBeCloseTo(h.table.top, 0); } else told.push(`${s.name} at ${h.name} (${keyOf(h)}) ${way > 0 ? "down" : "up"}: ${r.end}, left ${r.left.toFixed(0)}, over ${(f.y - h.table.top).toFixed(0)}, hull ${r.hull.toFixed(2)}`);
      if (r.end === "landed") for (const want of [h.wall, h.wall + Math.PI]) { const out = launch(f.x, f.y, f.z, want), near = none(); for (const d of [60, 120, 200, 300]) expect(nearestStone(f.x + Math.sin(out) * d, f.y + 6 + d * 0.05, f.z - Math.cos(out) * d, near).d, `${h.name}: no way out`).toBeGreaterThan(8); }
    }
    expect(won / all, told.join("\n")).toBeGreaterThan(0.96);
  }, 240000);

  it("lets every aircraft climb out over the rim", () => {
    const told: string[] = [];
    for (const c of CRAFTS) for (let k = 0; k < 6; k++) {
      const h = canyon[(k * 11 + CRAFTS.indexOf(c) * 3) % canyon.length], s = SPECS[c], heading = launch(h.x, h.table.top + s.stand, h.z, h.wall + (k % 2 ? 1 : -1) * Math.PI / 2), f = createFlight(s, { x: h.x + Math.sin(heading) * 30, z: h.z - Math.cos(heading) * 30, y: h.table.top + s.stand + 5, heading, speed: s.stall + 6 }), r = newRun(f, heading, 1, 9000, null, 1, h.table); r.storms = false; r.goal = { ...h.table, x: h.x + 60000 };
      let up = false, resting = false, t = 0; for (; t < 90 * 120 && !up && !r.end; t++) {
        // (Along the middle of the gorge, whichever way that turns.)
        const at = none(), sn = Math.sin(f.heading), cs = Math.cos(f.heading); let off = 0; for (const e of [1, -1]) for (const d of [70, 130]) off -= e * Math.max(0, 46 - nearestStone(f.x + sn * d + cs * e * 34, f.y, f.z - cs * d + sn * e * 34, at).d) * 0.03;
        if (f.strain > 0.8) resting = true; else if (f.strain < 0.35) resting = false; runStep(r, f, { x: Math.max(-1, Math.min(1, 1.5 * off)), y: resting ? 0.02 : 0.34, beat: resting ? 0 : 1, fold: 0 }, 1 / 120); f.events.length = 0; up = f.y > 236 + 25;
      }
      if (!up) told.push(`${s.name} from ${h.name}: ${r.end}, ${(f.y - h.table.top).toFixed(0)} m over the table after ${(t / 120).toFixed(0)} s, hull ${r.hull.toFixed(2)}`);
    }
    expect(told).toEqual([]);
  }, 240000);

  it("has air below it: there the ground is the rock far down", () => {
    const h = canyon[2], f = createFlight(HERON, { x: h.x, z: h.z, y: h.table.top - 20, heading: h.wall, speed: 30 }), r = newRun(f, 0, 1, 5000, null, 1, h.table);
    expect(r.world.ground(h.x, h.z)).toBe(height(h.x, h.z)); f.y = h.table.top + 3; expect(r.world.ground(h.x, h.z)).toBe(h.table.top);
    const o = none(); expect(nearestStone(h.x, h.table.top + 2, h.z, o).d).toBeCloseTo(2, 1); expect(o.ny).toBeGreaterThan(0.99);
  });
});
