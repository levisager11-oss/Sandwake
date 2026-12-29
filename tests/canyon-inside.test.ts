import { describe, expect, it } from "vitest";
import { DYE } from "../src/inside/canyon/dye";
import { canyonHouse } from "../src/inside/canyon/house";
import { BANNER, BENCH, CLEFT, climb1, climb2, DOORS, floorAt, front, HATCH, HOLE, L1, L2, L3, LOOKOUT, LOOM, STAIR1, STAIR2, WINCH } from "../src/inside/canyon/plan";
import { bedAt, bedTop, rowsOf } from "../src/inside/canyon/rock";
import { TIDE } from "../src/inside/canyon/tide";
import { DEEP, HIGH, hung, LONG, LOOSE, newWinch, STONES, turnWinch } from "../src/inside/canyon/winch";
import { raise, type Built } from "../src/inside/form";
import type { House } from "../src/inside/house";
import { keepOut } from "../src/inside/keep";
import { newLife, PATIENCE, type Guest, type Life } from "../src/inside/life";
import { newWalker, walk, type Legs, type Walker } from "../src/walk/walker";

const none: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 }, all = (_k: number): boolean => true, houses = [0, 1, 2].map((k) => canyonHouse(k)), at = (h: House, name: string): number => h.parts.findIndex((p) => p.name === "canyon-" + name);
const start = (h: House): Walker => { const { gate } = h.parts[0].room; return newWalker(gate.x, gate.z, gate.yaw, { ground: () => 0 }); };
function step(h: House, w: Walker, legs: Partial<Legs>, open = all): void { walk(w, { ...none, ...legs }, { ground: (x, z) => { const f = h.floor(x, z, w.y); return f === -Infinity ? w.y : f; }, firm: () => 1 }, [(p, y) => h.solid(p, y, open)], 1 / 60); }
function go(h: House, w: Walker, k: number, x: number, z: number, near = 0.35, open = all): boolean { const to = { x: 0, z: 0 }; h.back(k, x, z, to); for (let i = 0; i < 60 * 16; i++) { const dx = to.x - w.x, dz = to.z - w.z; if (Math.hypot(dx, dz) < near) return true; w.yaw = Math.atan2(dx, -dz); step(h, w, { y: 1 }, open); } return false; }
const F = (s: number, o: number): [number, number] => { const p = front(s, 0, o); return [p[0], p[2]]; };
/** From the gate up the first stair; from there to the second one and up to the hanging. */
const UP: readonly (readonly [number, number])[] = [[1.2, 5.0], [6.05, 5.1], [6.05, 4.0], [6.05, 1.0], [6.05, -1.6]], HIGHER: readonly (readonly [number, number])[] = [[4.6, -1.6], [4.6, 2.5], [4.6, 5.3], [0, 5.4], [-3.2, 5.75], F(1.5, 0.78), F(3, 0.78), F(5.5, 0.78), F(7.8, 0.8), F(10, 0.8), [HATCH.x, CLEFT.north + 0.7]];
const walks = (h: House, w: Walker, way: readonly (readonly [number, number])[]): void => { for (const [x, z] of way) expect(go(h, w, 0, x, z), `to ${x.toFixed(2)} ${z.toFixed(2)}, stuck at ${w.x.toFixed(2)} ${w.y.toFixed(2)} ${w.z.toFixed(2)}`).toBe(true); };
/** Before a door on the second floor. */
const before = (h: House, k: number): [number, number] => { const o = { x: 0, z: 0 }; h.back(k, 0, 11.6, o); return [o.x, o.z]; };

describe("the rock of the canyon", () => {
  it("lies in beds that rise, and rows of points stand at every joint", () => { for (let y = -12; y < 20; y += 0.05) expect(bedAt(y + 0.05)).toBeGreaterThan(bedAt(y)); for (const n of [-5, 0, 3, 11]) expect(bedAt(bedTop(n))).toBeCloseTo(n, 5); const r = rowsOf(0, 9); for (let i = 1; i < r.length; i++) expect(r[i] - r[i - 1]).toBeGreaterThan(0.015); });
});
describe("the great room of the hanging village", () => {
  const { room } = houses[0].parts[0], work = raise(room, room.side); let built: Built; for (;;) { const s = work.next(); if (s.done) { built = s.value; break; } } const { position: P, index: I } = built;
  const below = (x: number, y: number, z: number): number => { let best = -Infinity; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x0 = P[a], z0 = P[a + 2], ux = P[b] - x0, uz = P[b + 2] - z0, vx = P[c] - x0, vz = P[c + 2] - z0, d = ux * vz - uz * vx; if (Math.abs(d) < 1e-9) continue; const px = x - x0, pz = z - z0, u = (px * vz - pz * vx) / d, v = (ux * pz - uz * px) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const h = P[a + 1] + u * (P[b + 1] - P[a + 1]) + v * (P[c + 1] - P[a + 1]); if (h <= y && h > best) best = h; } return best; };
  it("has a floor where one sees one, on all three levels", () => {
    let many = 0; const levels = [0, 0, 0];
    for (let x = -7; x <= 7; x += 0.83) for (let z = -5.4; z <= 6; z += 0.79) for (const [j, y] of [L1, L2, L3].entries()) {
      const f = floorAt(x, z, y + 0.2); if (f === -Infinity) continue; const p = { x, z }; room.solid(p, f); if (Math.hypot(p.x - x, p.z - z) > 1e-6) continue; const g = floorAt(x, z, f + 0.2), seen = below(x, g + 0.33, z), stair = Math.min(Math.abs(g - L1), Math.abs(g - L2), Math.abs(g - L3)) > 0.01; expect(Math.abs(seen - g), `${x.toFixed(2)} ${z.toFixed(2)} feet ${y}: floor ${g.toFixed(2)}, seen ${seen.toFixed(2)}`).toBeLessThan(stair ? 0.30 : 0.06); many++; levels[j]++;
    }
    expect(many).toBeGreaterThan(130); for (const n of levels) expect(n).toBeGreaterThan(5);
  });
  it("whoever runs about blindly stays on its floors: never over the hole, nor over the edge before the loom, nor out of the arches", () => {
    let s = 5; const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647; const highest = [0, 0, 0];
    for (let n = 0; n < 36; n++) {
      const w = newWalker(0, 4.5, 0, { ground: () => 0 }); if (n % 3 === 1) { w.x = 4.6; w.z = 1; w.y = L2; } else if (n % 3 === 2) { [w.x, w.z] = F(8, 0.8); w.y = L3; }
      for (let i = 0; i < 60 * 40; i++) { if (i % 40 === 0) w.yaw += (rnd() - 0.5) * 3; const y = w.y; walk(w, { ...none, y: 1, run: rnd() < 0.9 }, { ground: (x, z) => { const f = floorAt(x, z, w.y); return f === -Infinity ? -50 : f; }, firm: () => 1 }, [(p, h) => room.solid(p, h)], 1 / 60); const o = `at ${w.x.toFixed(2)} ${w.y.toFixed(2)} ${w.z.toFixed(2)}, from ${y.toFixed(2)}`; expect(w.y, o).toBeGreaterThan(-0.05); expect(Math.abs(w.y - y), o).toBeLessThan(0.14); expect(w.x > HOLE.x0 && w.x < HOLE.x1 && w.z > HOLE.z0 && w.z < HOLE.z1 && w.y < 1, o).toBe(false); highest[n % 3] = Math.max(highest[n % 3], w.y); }
    }
    expect(highest[1]).toBeGreaterThan(L2 - 0.1); expect(highest[2]).toBeCloseTo(L3, 1);
  });
  it("its stairs lead from floor to floor", () => { expect(climb1(STAIR1.z0)).toBe(L1); expect(climb1(STAIR1.z1)).toBe(L2); expect(climb2(STAIR2.s0)).toBe(L2); expect(climb2(STAIR2.s1)).toBe(L3); expect(floorAt((HOLE.x0 + HOLE.x1) / 2, HOLE.z, 0)).toBe(-Infinity); expect(floorAt(0, LOOM.edge - 0.4, 0)).toBe(-Infinity); });
});
describe("the house in the canyon", () => {
  for (const [kind, h] of houses.entries()) {
    it("leads from the gate over both stairs into every room, up to the hidden cave, and back: arrangement " + kind, () => {
      const w = start(h), here = (): string => h.parts[h.part(w.x, w.z)].name; walks(h, w, UP); expect(w.y).toBeCloseTo(L2, 1);
      for (const name of ["wool", "dye", "rest"]) { const k = at(h, name), east = Math.abs(h.parts[k].turn - Math.PI / 2) < 0.01 && (h.parts[k].z ?? 0) > 0, [x, z] = before(h, k); walks(h, w, east ? [[4.6, -1.6], [4.6, 2.6], [x, z]] : [[4.6, -1.7], [5.5, -3.4], [x, z]]); expect(go(h, w, k, 0, 15.2)).toBe(true); expect(here()).toBe("canyon-" + name); expect(go(h, w, k, name === "rest" ? 1.5 : name === "wool" ? -0.8 : 0.1, 17.6)).toBe(true); expect(w.y).toBeCloseTo(L2, 1); expect(go(h, w, k, 0.1, 15.0)).toBe(true); expect(go(h, w, k, 0, 11.7)).toBe(true); expect(here()).toBe("canyon-hall"); walks(h, w, east ? [[4.6, 2.6], [4.6, -1.6]] : [[5.5, -3.4], [4.6, -1.7]]); }
      walks(h, w, HIGHER); expect(w.y).toBeCloseTo(L3, 1); expect(go(h, w, 4, 0, 15.4)).toBe(true); expect(here()).toBe("canyon-tide"); expect(go(h, w, 4, 1.0, TIDE.z)).toBe(true); expect(go(h, w, 4, 0, TIDE.z + TIDE.stone - 0.72, 0.4)).toBe(true); expect(go(h, w, 4, 0.9, TIDE.z - 0.5)).toBe(true); expect(go(h, w, 4, 0, 15.2)).toBe(true); expect(go(h, w, 4, 0, 11.8)).toBe(true);
      walks(h, w, [...HIGHER].reverse()); walks(h, w, [...UP].reverse()); expect(w.y).toBeCloseTo(0, 1); expect(go(h, w, 0, 0, h.parts[0].room.gate.z - 0.4)).toBe(true);
    });
    it("keeps a door shut as long as the room behind it is not there: arrangement " + kind, () => {
      const o = { x: 0, z: 0 }; for (const k of [1, 2, 3]) { const w = start(h); h.back(k, 0, 11.7, o); w.x = o.x; w.z = o.z; w.y = L2; expect(go(h, w, k, 0, 15.5, 0.35, (j) => j !== k)).toBe(false); expect(h.part(w.x, w.z)).toBe(0); }
      const w = start(h); w.x = HATCH.x; w.z = CLEFT.north + 0.8; w.y = L3; expect(go(h, w, 4, 0, 16, 0.35, (j) => j !== 4)).toBe(false); expect(h.part(w.x, w.z)).toBe(0);
    });
    it("shows what one can see, and knows its doors: arrangement " + kind, () => {
      const o = { x: 0, z: 0 }; expect(h.doors.length).toBe(3); h.doors.forEach((k, j) => { const p = h.parts[k]; expect([p.turn, p.x, p.z]).toEqual([DOORS[j].turn, DOORS[j].x, DOORS[j].z]); });
      for (const k of [1, 2, 3]) { h.back(k, 0, 11.6, o); expect(h.seen(k, o.x, o.z)).toBe(true); h.back(k, 0, 14.6, o); expect(h.part(o.x, o.z)).toBe(k); expect(h.seen(0, o.x, o.z)).toBe(true); expect(h.seen(4, o.x, o.z)).toBe(false); h.back(k, 2.4, 14.4, o); expect(h.seen(0, o.x, o.z)).toBe(false); }
      expect(h.seen(4, 0, 5)).toBe(false); expect(h.seen(4, HATCH.x, -4.8, 1.7)).toBe(false); for (const k of [1, 2, 3]) { h.back(k, 0, 11.6, o); expect(h.seen(k, o.x, o.z, 1.7)).toBe(false); expect(h.seen(k, o.x, o.z, L2 + 1.7)).toBe(true); } expect(h.seen(4, HATCH.x, -4.8)).toBe(false); h.opened = 0.2; expect(h.seen(4, HATCH.x, -4.8)).toBe(true); { const [x, z] = F(7.6, 0.8); expect(h.seen(4, x, z, L3 + 1.7)).toBe(true); } h.back(4, 0, 14.4, o); expect(h.seen(0, o.x, o.z)).toBe(true); h.back(4, 0, TIDE.z + 1, o); expect(h.seen(0, o.x, o.z)).toBe(false);
      for (const s of h.stands) { h.back(s.part, s.x, s.z, o); expect(h.part(o.x, o.z)).toBe(s.part); const p = { ...o }; h.solid(p, s.y, all); expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeLessThan(0.02); }
    });
    it("never leaves out a room of which one could see something, and does leave out those one cannot: arrangement " + kind, () => {
      // From many places on the second floor and in the rooms: straight lines to places in the other rooms, as long as they go through the doors, and not just past their edge.
      const p = { x: 0, z: 0 }, q = { x: 0, z: 0 }, e = { x: 0, z: 0 }, dice = (n: number): number => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }, through = (j: number, ax: number, az: number, bx: number, bz: number): boolean => { h.into(j, ax, az, p); const x0 = p.x, z0 = p.z; h.into(j, bx, bz, p); return [12.6, 13.2, 14].every((z) => Math.abs(x0 + (p.x - x0) * (z - z0) / (p.z - z0)) < 0.56); }; let hid = 0, all_ = 0;
      for (let n = 0; n < 500; n++) {
        const now = n % 4; if (now === 0) { e.x = dice(n) * 11 - 4.3; e.z = dice(n + 0.3) * 11 - 5.3; if (h.floor(e.x, e.z, L2) !== L2) continue; } else h.back(now, dice(n) * 5 - 2.5, 14.2 + dice(n + 0.3) * 5, e); if (h.part(e.x, e.z) !== now) continue;
        for (const k of [1, 2, 3]) { if (k === now) continue; let sees = false; for (let i = 0; i < 160 && !sees; i++) { h.back(k, dice(n + i * 7.7) * 5.4 - 2.7, 14.1 + dice(n + i * 3.1) * 5.6, q); sees = through(k, e.x, e.z, q.x, q.z) && (now === 0 || through(now, e.x, e.z, q.x, q.z)); } const seen = h.seen(k, e.x, e.z, L2 + 1.68); if (sees) expect(seen, `${k} from ${now}: ${e.x.toFixed(2)} ${e.z.toFixed(2)}`).toBe(true); all_++; hid += +!seen; }
      }
      expect(hid / all_).toBeGreaterThan(0.5);
    });
    it("one can sit, turn the winch, and look out of the window: arrangement " + kind, () => {
      const { spots } = h; expect(spots.seats.some((s) => s.plays)).toBe(true); for (const s of spots.seats) { const p = { x: s.x, z: s.z }; h.solid(p, s.y, all); expect(Math.hypot(p.x - s.x, p.z - s.z), `seat ${s.x.toFixed(2)} ${s.y} ${s.z.toFixed(2)}`).toBeLessThan(0.25); expect(spots.seat(p.x, s.y, p.z, Math.atan2(s.eye[0] - p.x, -(s.eye[2] - p.z)))).not.toBeNull(); expect(spots.seat(p.x, s.y + 4.6, p.z, 0)).toBeNull(); }
      expect(spots.works(WINCH.stand, 0, WINCH.z, -Math.PI / 2)).toBe(true); expect(spots.works(WINCH.stand, L2, WINCH.z, -Math.PI / 2)).toBe(false); expect(spots.works(WINCH.stand, 0, WINCH.z, Math.PI / 2)).toBe(false); expect(spots.window(LOOKOUT.x, L2, CLEFT.south - 0.35, Math.PI)).toBe(true); expect(spots.window(LOOKOUT.x, 0, CLEFT.south - 0.35, Math.PI)).toBe(false);
    });
  }
  const FAST = 2.4, DT = 1 / 60;
  function wander(h: House, seed: number, seconds: number, people: boolean, from: number): { jump: number; where: string; inside: number; rooms: Set<number> } {
    const life = people ? newLife(h, seed, 12) : null, w = { x: 0, z: 4.6, y: 0 }, rooms = new Set<number>(), q = { x: 0, z: 0 }; if (from === 1) { w.x = 4.6; w.z = 1.2; w.y = L2; } else if (from === 2) { [w.x, w.z] = F(9, 0.8); w.y = L3; } let s = seed * 7919 + 13; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; let yaw = 0, left = 0, jump = 0, where = "", inside = 0, run = 0;
    for (let t = 0; t < seconds; t += DT) {
      if ((left -= DT) < 0) { left = 0.6 + 2.2 * dice(); yaw = dice() * 6.283; if (dice() < 0.5) { const j = 1 + Math.floor(dice() * 4), k = h.part(w.x, w.z); h.back(k === 0 ? j : k, (dice() - 0.5) * 2.2, k === 0 ? 14.8 : 11, q); yaw = Math.atan2(q.x - w.x, -(q.z - w.z)); left = 3; } }
      const px = w.x, pz = w.z; w.x += Math.sin(yaw) * FAST * DT; w.z -= Math.cos(yaw) * FAST * DT; keepOut(h, life, w, { x: px, z: pz }, w.y, all); const f = h.floor(w.x, w.z, w.y); expect(f, `${w.x} ${w.y} ${w.z}`).toBeGreaterThan(-1); w.y = f;
      const d = Math.hypot(w.x - px, w.z - pz); if (d > jump) { jump = d; where = `${h.parts[h.part(w.x, w.z)].name} from ${px.toFixed(2)},${pz.toFixed(2)} to ${w.x.toFixed(2)},${w.z.toFixed(2)} y ${w.y.toFixed(2)}`; }
      rooms.add(h.part(w.x, w.z)); if (life) { let near = false; life.step(DT, { ...w, yaw, pace: FAST }); if (t > 1) for (const p of life.people) if (p && p.does !== "sleeps" && Math.abs(p.y - w.y) < 1 && Math.hypot(p.x - w.x, p.z - w.z) < 0.66) near = true; run = near ? run + 1 : 0; inside = Math.max(inside, run); }
    }
    return { jump, where, inside, rooms };
  }
  it("never throws one to the side: at no corner, door or stair", () => { const rooms = new Set<number>(), thrown: string[] = []; for (const h of houses) for (const from of [0, 1, 2]) for (let seed = 1; seed <= 7; seed++) { const r = wander(h, seed, 90, false, from); r.rooms.forEach((k) => rooms.add(k)); if (r.jump > 0.11) thrown.push(`${r.jump.toFixed(2)} from ${from}, walker ${seed}: ${r.where}`); } expect(thrown).toEqual([]); expect(rooms.size).toBe(5); });
  it("nobody gets into people: an arm's length stays between them, but for a blink", () => { for (const h of houses) for (const from of [0, 1]) for (let seed = 1; seed <= 4; seed++) { const r = wander(h, seed, 80, true, from); expect(r.inside, `from ${from}, walker ${seed}`).toBeLessThan(3); } });
});
describe("the gallery high up", () => {
  it("has a metre for whoever walks along it, also at its narrow end", () => { for (const s of [10.6, 11.2, 11.7]) { let free = 0; for (let o = 0; o < 2; o += 0.02) { const [x, z] = F(s, o), p = { x, z }; if (floorAt(x, z, L3) !== L3) continue; houses[0].solid(p, L3, all); if (Math.hypot(p.x - x, p.z - z) < 0.01) free += 0.02; } expect(free, "at " + s).toBeGreaterThan(0.95); } });
});
describe("the way into the cave", () => {
  const h = houses[0], hall = h.parts[0].room.surfaces, cave = h.parts[at(h, "tide")].room.surfaces, find = (all: typeof hall, name: string): (typeof hall)[number] => all.find((s) => s.name === name)!, there = ([x, y, z]: readonly [number, number, number]): [number, number, number] => { const o = { x: 0, z: 0 }; h.back(at(h, "tide"), x, z, o); return [o.x, y, o.z]; };
  it("goes on in the cave with the very arch with which it leaves the hall, and its beds lie as high on both sides", () => {
    const a = find(hall, "north way 0 0"), b = find(cave, "way"), size = 4.8; for (let i = 0; i <= 32; i++) {
      const u = i / 32, p = a.at(u, 0), q = there(b.at(u, 1)); expect(Math.hypot(p[0] - q[0], p[1] - q[1]), "at " + u).toBeLessThan(0.03); expect(q[2]).toBeGreaterThan(p[2]);
      const m = a.lay!(p, u, 0), n = b.lay!(b.at(u, 1), u, 1), d = (m[0] - n[0]) / size; expect(Math.abs(d - Math.round(d)) * size).toBeLessThan(0.12); expect(Math.abs(m[1] - n[1])).toBeLessThan(0.03);
    }
  });
  it("is free: no other rock comes through its sides", () => {
    for (const s of hall) if (!/^(north way 0 0|hatch floor|top |rail|lamp)/.test(s.name)) for (let j = 0; j <= s.nv * 2; j++) for (let i = 0; i <= s.nu * 2; i++) { const [x, y, z] = s.at(i / s.nu / 2, j / s.nv / 2); expect(z < CLEFT.north - 0.03 && z > CLEFT.north - 1.2 && Math.abs(x - HATCH.x) < HATCH.half - 0.03 && y > L3 + 0.02 && y < L3 + HATCH.tall - HATCH.half, `${s.name} at ${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`).toBe(false); }
  });
});
describe("whoever is under a floor", () => {
  it("is not drawn, and whoever can be seen is", () => {
    const h = houses[0], eye = (x: number, y: number, z: number): { x: number; y: number; z: number } => ({ x, y: y + 1.68, z });
    // From the landing: the cook right below it, the weaver on the same floor, the one below beyond the rail. From the gate everybody up there who stands at a rail.
    expect(h.covers!(eye(5.6, L2, -3.2), 6.8, 0, -3.4)).toBe(true); expect(h.covers!(eye(5.6, L2, -3.2), 0.75, L2 + 0.45, -4.05)).toBe(false); expect(h.covers!(eye(4.3, L2, -2), -1.85, 0.45, -4.08)).toBe(false); expect(h.covers!(eye(0, 0, 3), 4.4, L2, 0.75)).toBe(false); expect(h.covers!(eye(0, 0, 3), 6.2, L2, -3.2)).toBe(true); expect(h.covers!(eye(0, 0, 3), 0, 0, -2)).toBe(false);
  });
});
describe("the winch", () => {
  it("brings the basket up out of the canyon while one turns it, holds it when one lets go, and draws up the hanging in the end", () => {
    const w = newWinch(); let t = 0, clicks = 0, passes = 0, up = 0; const step_ = (held: boolean, seconds: number): void => { for (let i = 0; i < seconds * 60; i++) { const was = w.high, what = turnWinch(w, held, 1 / 60); expect(w.high).toBeGreaterThanOrEqual(was); expect(w.high - was).toBeLessThan(w.high < -1.6 ? 0.045 : 0.034); expect(Math.hypot(...w.sway)).toBeLessThan(0.22); clicks += +(what === "click"); passes += +(what === "passes"); up += +(what === "up"); t += 1 / 60; } };
    step_(false, 3); expect(w.high).toBe(DEEP); step_(true, 5); const half = w.high; expect(half).toBeGreaterThan(DEEP + 3); step_(false, 4); expect(w.high - half).toBeLessThan(0.5); expect(w.drawn).toBe(0); step_(true, 16); expect(w.high).toBeCloseTo(HIGH, 1); expect(w.drawn).toBeGreaterThan(0.98); expect(passes).toBe(1); expect(up).toBe(1); expect(clicks).toBeGreaterThan(20); step_(true, 4); expect(w.speed).toBeLessThan(0.05);
  });
  it("shows whoever turns it soon what they are doing: the basket is there after a few seconds, and by then the stones that sink against it are on their way down into view", () => {
    const w = newWinch(); let t = 0; for (; w.high < 0.9 && t < 20; t += 1 / 60) turnWinch(w, true, 1 / 60); expect(t).toBeGreaterThan(4); expect(t).toBeLessThan(8); expect(STONES.from - (STONES.from - STONES.to) * (w.high - DEEP) / (HIGH - DEEP)).toBeLessThan(7);
  });
  it("first lets the long cloth fall open, before the eyes of whoever turns it, and it hangs still again after a while", () => {
    const w = newWinch(), said: string[] = []; let fell = 0, from = 0; for (let i = 0; i < 60 * 40; i++) { const was = w.fallen, what = turnWinch(w, true, 1 / 60); if (what && what !== "click") said.push(what); expect(w.fallen).toBeGreaterThanOrEqual(was); expect((w.fallen - was) * LONG * 60).toBeLessThan(11); if (w.high < LOOSE) expect(w.fallen).toBe(0); if (!from && w.fallen > 0) from = i / 60; if (!fell && w.fallen === 1) { fell = i / 60; expect(w.drawn).toBeLessThan(0.6); } expect(Math.abs(w.swing)).toBeLessThan(0.7); }
    expect(said).toEqual(["passes", "loose", "open", "up"]); expect(fell - from).toBeGreaterThan(0.8); expect(fell - from).toBeLessThan(2.4); expect(Math.abs(w.swing)).toBeLessThan(0.02); expect(w.flaps).toBeLessThan(0.01);
    // It needs nobody any more once it falls.
    const q = newWinch(); while (q.high < LOOSE) turnWinch(q, true, 1 / 60); for (let i = 0; i < 180; i++) turnWinch(q, false, 1 / 60); expect(q.fallen).toBe(1); expect(q.drawn).toBeLessThan(0.05);
    // From where one stands at the winch all of it lies in one's view to the left of the loom, near enough to read it, and it hangs over everybody's heads.
    const [x, , z] = front(BANNER.s, 0, BANNER.o), far = Math.hypot(x - WINCH.stand, z - WINCH.z); expect(far).toBeGreaterThan(3); expect(far).toBeLessThan(5); expect(BANNER.foot).toBeGreaterThan(2.3); expect(BANNER.top).toBeLessThan(L3); expect(Math.hypot(STONES.x - HOLE.x, STONES.z - HOLE.z)).toBeGreaterThan(1.3); expect(STONES.to - 1.35).toBeGreaterThan(2.3);
    expect(hung().reduce((n, f) => n + f.nu * f.nv * 2, 0)).toBeLessThan(5000);
  });
});
describe("the people of the hanging village", () => {
  const DTL = 1 / 30, guestAt = (x: number, z: number, y = 0): Guest => ({ x, y, z, yaw: 0, pace: 0 }), run = (l: Life, g: Guest, seconds: number, each?: (t: number) => void): void => { for (let i = 0; i < seconds / DTL; i++) { l.step(DTL, g); each?.(i * DTL); } }, stuck = (h: House, x: number, z: number, y: number): number => { const p = { x, z }; h.solid(p, y, all); return Math.hypot(p.x - x, p.z - z); };
  it("everybody has a place, by day more of them than at night, and always the same", () => { for (const [kind, h] of houses.entries()) { const day = newLife(h, 77 + kind, 13), night = newLife(h, 77 + kind, 1), many = (l: Life): number => l.people.filter(Boolean).length; expect(many(day)).toBeGreaterThan(9); expect(many(day)).toBeLessThan(15); expect(many(night)).toBeLessThan(many(day)); expect(newLife(h, 77 + kind, 13).people).toEqual(day.people); expect(day.people[day.player]!.does).toBe("squats"); for (const p of day.people) if (p && !["sits", "sleeps", "squats", "weaves", "winds"].includes(p.does)) expect(stuck(h, p.x, p.z, p.y), JSON.stringify(p)).toBeLessThan(0.25); } });
  it("whoever carries wool goes from room to room, not through walls, and does not jump", () => { for (const [kind, h] of houses.entries()) { const l = newLife(h, 5 + kind, 11), g = guestAt(0, -40), was = l.people.map((p) => p && { ...p }); let went = 0; const rooms = new Set<number>(); run(l, g, 150, () => l.people.forEach((p, n) => { const b = was[n]; if (!p || !b) return; const d = Math.hypot(p.x - b.x, p.z - b.z); expect(d).toBeLessThan(0.12); expect(Math.abs(p.y - b.y)).toBeLessThan(0.12); if (p.pace > 0.1) { went += d; rooms.add(h.part(p.x, p.z)); expect(p.y).toBeCloseTo(L2, 1); expect(stuck(h, p.x, p.z, p.y), `${n} at ${p.x} ${p.z}`).toBeLessThan(0.3); } Object.assign(b, p); })); expect(went).toBeGreaterThan(40); expect(rooms.size).toBe(3); } });
  it("beckons after two minutes, leads whoever follows up both stairs to the hanging, and goes back", () => {
    for (const [kind, h] of houses.entries()) {
      const l = newLife(h, 3 + kind, 14), g = guestAt(1.6, 3.6), o = { x: 0, z: 0 }; run(l, g, PATIENCE - 2); expect(l.leads).toBe(-1); run(l, g, 4); expect(l.leads).toBe(12); const p = l.people[12]!, home = { x: BENCH.south[0] + 0.42, z: p.z }, way: [number, number][] = []; let pointed = false, highest = 0;
      run(l, g, 260, () => { if (l.leads < 0 || l.found) return; const b = way[way.length - 1]; if (!b || Math.hypot(b[0] - p.x, b[1] - p.z) > 0.15) way.push([p.x, p.z]); if (Math.hypot(p.x - g.x, p.z - g.z) > 2.2) { while (way.length > 1 && Math.hypot(way[0][0] - g.x, way[0][1] - g.z) < 0.7) way.shift(); const [x, z] = way[0], d = Math.hypot(x - g.x, z - g.z), s = Math.min(d, 1.6 * DTL); if (d > 0.01) { g.x += (x - g.x) / d * s; g.z += (z - g.z) / d * s; } } h.solid(g, g.y, all); l.solid(g, g.y); const f = h.floor(g.x, g.z, g.y); if (f > -9) g.y = f; highest = Math.max(highest, g.y); if (p.does === "points") { pointed = true; h.back(4, 0, TIDE.z - 1, o); g.x = o.x; g.z = o.z; g.y = L3; } });
      expect(highest, `house ${kind}: guest got to ${g.x} ${g.y} ${g.z}, guide at ${p.x} ${p.y} ${p.z}`).toBeCloseTo(L3, 1); expect(pointed).toBe(true); expect(l.found).toBe(true); expect(l.leads).toBe(-1); expect(Math.hypot(p.x - home.x, p.z - (CLEFT.south - BENCH.deep * 0.55))).toBeLessThan(0.1);
    }
  });
  it("whoever stands high up already is not beckoned, and nobody stands where one has to pass", () => {
    const h = houses[0], l = newLife(h, 9, 14), [x, z] = F(10.6, 0.8); let any = 0; run(l, guestAt(x, z, L3), 200, () => { any += +(l.leads >= 0); }); expect(any).toBe(0);
    for (const house of houses) for (const seed of [3, 21, 40]) { const life = newLife(house, seed, 12); for (const way of [UP, HIGHER]) for (let i = 1; i < way.length; i++) for (let t = 0; t <= 1; t += 0.1) { const X = way[i - 1][0] + (way[i][0] - way[i - 1][0]) * t, Z = way[i - 1][1] + (way[i][1] - way[i - 1][1]) * t; let y = way === UP ? 0 : L2; y = Math.max(floorAt(X, Z, way === UP ? Math.max(0, climb1(Z)) : i > 5 ? Math.max(L2, climb2(((X + 7.9) * 0.2026 - (Z - 6.3) * 0.9793))) : L2), 0); for (const [n, p] of life.people.entries()) if (p && n !== 5 && Math.abs(p.y - y) < 1) expect(Math.hypot(p.x - X, p.z - Z), `person ${n} at ${X.toFixed(1)} ${Z.toFixed(1)}`).toBeGreaterThan(0.75); } } void DYE;
  });
});
