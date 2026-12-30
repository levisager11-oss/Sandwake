import { describe, expect, it } from "vitest";
import { ANCHOR } from "../src/inside/iron/anchor";
import { beamAt, BREATHS, engine, LUNG, lung, lungAt, newBellows, slab, turnBellows } from "../src/inside/iron/bellows";
import { greatLink } from "../src/inside/iron/chain";
import { CAST, CRUST, EMBERS, MELT } from "../src/inside/iron/kit";
import { between, NODES, WAYS } from "../src/inside/iron/folk";
import { BED, BRIDGE, DOORS, HALL, HOLES, ironHall, LAND, LOOKOUT, LUNGS, RIVER, riverAt, roofAt, SLAB, STAIR, THINGS, WHEEL } from "../src/inside/iron/hall";
import { HIDES, ironHouse } from "../src/inside/iron/house";
import { outOf, seenFrom, shaftOf, stands } from "../src/inside/iron/shafts";
import { COURSES, raise, WORN, type Built } from "../src/inside/form";
import type { House } from "../src/inside/house";
import { keepOut } from "../src/inside/keep";
import { newLife, PATIENCE, type Guest, type Life } from "../src/inside/life";
import { newWalker, walk, type Legs, type Walker } from "../src/walk/walker";

const none: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 }, all = (_k: number): boolean => true, VARIANTS = [0, 1, 2];
const start = (h: House): Walker => { const { gate } = h.parts[0].room; return newWalker(gate.x, gate.z, gate.yaw, { ground: (x, z) => h.floor(x, z, 0) }); };
function step(h: House, w: Walker, legs: Partial<Legs>, open = all): void { walk(w, { ...none, ...legs }, { ground: (x, z) => { const f = h.floor(x, z, w.y); return f === -Infinity ? w.y : f; }, firm: () => 1 }, [(at, y) => h.solid(at, y, open)], 1 / 60); }
/** Goes there, straight, as one does with one's thumb; false: something was in the way. */
function go(h: House, w: Walker, k: number, x: number, z: number, near = 0.35, open = all): boolean { const to = { x: 0, z: 0 }; h.back(k, x, z, to); for (let i = 0; i < 60 * 16; i++) { const dx = to.x - w.x, dz = to.z - w.z; if (Math.hypot(dx, dz) < near) return true; w.yaw = Math.atan2(dx, -dz); step(h, w, { y: 1 }, open); } return false; }
const far = (h: House): string => h.parts.map((p) => p.name).join(" ");
/** From the gate down into the hall, to one side of the river. */
const down = (h: House, w: Walker): boolean => [[0, 15.7], [7.2, 15.5], [7.2, 7.2], [4.2, 7.5]].every(([x, z]) => go(h, w, 0, x, z));
/** To before a door, the way its side of the river asks for. */
function toDoor(h: House, w: Walker, j: number): boolean { const [side, z] = DOORS[j], x = side < 0 ? -4.15 : 4.2; const list: [number, number][] = side < 0 && w.x > -2 ? [[4.2, -1.5], [-4.1, -1.5], [x, z]] : side > 0 && w.x < 0 ? [[-4.1, -1.5], [4.2, -1.5], [x, z]] : [[x, z]]; return list.every(([a, b]) => go(h, w, 0, a, b)); }

describe("the house of the ironworks", () => {
  for (const kind of VARIANTS) {
    it("leads from the gate into every room, to the hidden one once it is open, and back: arrangement " + kind, () => {
      const h = ironHouse(kind), w = start(h), here = (): string => h.parts[h.part(w.x, w.z)].name; expect(w.y).toBeCloseTo(LAND.y); expect(down(h, w)).toBe(true); expect(w.y).toBeLessThan(0.05);
      for (const j of [1, 0, 2]) {
        const name = h.parts[j + 1].name; expect(toDoor(h, w, j), "to the door of " + name).toBe(true); expect(go(h, w, j + 1, 0, 11.3)).toBe(true); expect(go(h, w, j + 1, 0, 14.8)).toBe(true); expect(here()).toBe(name);
        const inside = { "iron-rest": [[0.75, 15.2], [1.3, 18.4]], "iron-forms": [[0.05, 17.6], [0.0, 18.7]], "iron-forge": [[0.6, 16.0], [0.2, 17.7]] }[name as "iron-rest"]; for (const [x, z] of inside) expect(go(h, w, j + 1, x, z), `${name} ${x} ${z}`).toBe(true); for (const [x, z] of [...inside].reverse()) expect(go(h, w, j + 1, x, z)).toBe(true); expect(go(h, w, j + 1, 0, 14.8)).toBe(true); expect(go(h, w, j + 1, 0, 11.3)).toBe(true); expect(here()).toBe("iron-hall");
      }
      // The slab is down: one gets as far as it, and no farther.
      expect(go(h, w, 0, -4.3, -8.6)).toBe(true); expect(go(h, w, 0, -4.65, -12.6)).toBe(true); expect(go(h, w, 0, SLAB.x, -17.3)).toBe(true); expect(go(h, w, HIDES, 0, 15.5)).toBe(false); expect(here()).toBe("iron-hall"); h.opened = 1;
      for (const [x, z] of [[0, 15.5], [0, 17.6], [1.2, 19.4], [1.5, 21.4]] as const) expect(go(h, w, HIDES, x, z), `anchor ${x} ${z}`).toBe(true); expect(here()).toBe("iron-anchor"); expect(go(h, w, HIDES, ANCHOR.tile[0], ANCHOR.tile[2] - 0.75, 0.3)).toBe(true); for (const [x, z] of [[0, 17.4], [0, 14], [0, 11.4]] as const) expect(go(h, w, HIDES, x, z)).toBe(true); expect(here()).toBe("iron-hall");
      for (const [x, z] of [[-4.65, -9], [-4.1, -6.5], [-4.1, -1.5], [4.2, -1.5], [4.2, 7.5], [7.2, 7.2], [7.2, 15.5], [0, 15.7], [0, 18.6]] as const) expect(go(h, w, 0, x, z), `back ${x} ${z}`).toBe(true); expect(w.y).toBeCloseTo(LAND.y, 1);
    });
    it("nobody who runs about blindly gets through a wall, into the river, or falls: arrangement " + kind, () => {
      let s = 11 + kind; const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647, seen = new Set<string>(), h = ironHouse(kind); h.opened = 1;
      for (let n = 0; n < 36; n++) {
        const w = start(h), o = { x: 0, z: 0 }; if (n % 6 === 5) { w.x = 4.2; w.z = 3; w.y = 0; } else if (n % 6) { const p = h.parts[n % 6]!; h.back(n % 6, p.room.gate.x, p.room.gate.z, o); w.x = o.x; w.z = o.z; w.y = 0; }
        for (let i = 0; i < 60 * 30; i++) {
          if (i % 35 === 0) w.yaw += (rnd() - 0.5) * 3; const y = w.y; step(h, w, { y: 1, run: rnd() < 0.9 }); const k = h.part(w.x, w.z), p = h.parts[k]; h.into(k, w.x, w.z, o); seen.add(p.name); expect(Math.abs(w.y - y)).toBeLessThan(0.12); expect(h.floor(w.x, w.z, w.y)).toBeGreaterThan(-1);
          const { from, to } = p.room.probes; if (k > 0) expect(o.x > from[0] - 0.8 && o.x < to[0] + 0.8 && o.z > from[2] - 0.9 && o.z < to[2] + 1.2, `${p.name} ${o.x} ${o.z}`).toBe(true); else { expect(Math.abs(w.x) < HALL.w + 1 && w.z > HALL.back - 1 && w.z < HALL.front + HALL.deep).toBe(true); expect(inFire(w.x, w.z, w.y), `in the fire at ${w.x.toFixed(2)} ${w.z.toFixed(2)} ${w.y.toFixed(2)}`).toBe(false); }
        }
      }
      expect([...seen].sort()).toEqual(["iron-anchor", "iron-forge", "iron-forms", "iron-hall", "iron-rest"]);
    });
    it("keeps a door shut as long as the room behind it is not there: arrangement " + kind, () => {
      for (const j of [0, 1, 2]) { const h = ironHouse(kind), w = start(h), o = { x: 0, z: 0 }; h.back(j + 1, 0, 11.3, o); w.x = o.x; w.z = o.z; w.y = 0; expect(go(h, w, j + 1, 0, 15.5, 0.35, (k) => k !== j + 1), far(h)).toBe(false); expect(h.part(w.x, w.z)).toBe(0); }
      const h = ironHouse(kind), w = start(h); h.opened = 1; w.x = SLAB.x; w.z = -17; w.y = 0; expect(go(h, w, HIDES, 0, 16, 0.35, (k) => k !== HIDES)).toBe(false); expect(h.part(w.x, w.z)).toBe(0);
    });
  }
  /** Where the iron is: nobody may ever stand there, but high over it on the bridge. */
  function inFire(x: number, z: number, y: number): boolean { if (z > BED.z0 && z < BED.z1 && Math.abs(x) < BED.x) return y < LAND.y - 0.1; if (z > RIVER.fall && z < RIVER.end) return Math.abs(x - riverAt(z)) < RIVER.half + 0.2 && y < 0.6; return z < RIVER.fall && z > -11.3 && Math.abs(x - 2.2) < RIVER.half + 0.2; }
  it("one crosses the river on the bridge, and only there", () => {
    const h = ironHouse(0), w = start(h); down(h, w); expect(go(h, w, 0, 4.2, BRIDGE.z)).toBe(true); let top = 0; const to = -4.2; for (let i = 0; i < 600 && w.x > to; i++) { w.yaw = -Math.PI / 2; step(h, w, { y: 1 }); top = Math.max(top, w.y); } expect(w.x).toBeLessThan(to + 0.1); expect(top).toBeCloseTo(BRIDGE.high, 1); expect(w.y).toBeLessThan(0.05);
    for (const z of [-5, -3.2, 0.5, 2, 3.5]) { const v = start(h); v.x = riverAt(z) + 2.2; v.z = z; v.y = 0; for (let i = 0; i < 500; i++) { v.yaw = -Math.PI / 2; step(h, v, { y: 1, run: true }); } expect(v.x - riverAt(v.z), "at " + z).toBeGreaterThan(0); }
  });
  it("shows from everywhere what one can see from there, and nothing of the other rooms", () => {
    const h = ironHouse(0), o = { x: 0, z: 0 }; expect(h.seen(0, 0, 5)).toBe(true); expect(h.seen(HIDES, SLAB.x, -10)).toBe(false); h.opened = 0.3; expect(h.seen(HIDES, SLAB.x, -10)).toBe(true); expect(h.seen(HIDES, 6.4, -17)).toBe(false);
    for (const k of [1, 2, 3]) { h.back(k, 0, 11.5, o); expect(h.seen(k, o.x, o.z)).toBe(true); h.back(k, 0, 14.6, o); expect(h.seen(0, o.x, o.z)).toBe(true); h.back(k, 2.5, 14.3, o); expect(h.seen(0, o.x, o.z)).toBe(false); expect(h.seen(k, o.x, o.z)).toBe(true); for (const j of [1, 2, 3]) if (j !== k) expect(h.seen(j, o.x, o.z)).toBe(false); }
    h.back(HIDES, 0, 20, o); expect(h.seen(0, o.x, o.z)).toBe(true); expect(h.seen(1, o.x, o.z)).toBe(false);
  });
  it("one gets to the window and to its bench, to the wheel, and is offered what can be done there", () => {
    const h = ironHouse(0), w = start(h), { spots } = h; expect(go(h, w, 0, -3.2, 15.2)).toBe(true); expect(go(h, w, 0, LOOKOUT.x, 16.62, 0.2)).toBe(true); expect(spots.window(w.x, w.y, w.z, Math.PI)).toBe(true); expect(spots.window(w.x, w.y, w.z, 0)).toBe(false); expect(spots.seat(w.x, w.y, 16.3, Math.PI)).not.toBeNull();
    const v = start(h); down(h, v); go(h, v, 0, 4.2, BRIDGE.z); go(h, v, 0, -4.1, BRIDGE.z); expect(go(h, v, 0, -4.1, -6.8)).toBe(true); expect(go(h, v, 0, WHEEL.x, -8.2, 0.4)).toBe(true); expect(spots.works(v.x, v.y, v.z, 0)).toBe(true); expect(spots.works(v.x, v.y, v.z, Math.PI)).toBe(false);
  });
});

describe("the casting hall", () => {
  const room = ironHall(), work = raise(room, room.side); let built: Built; for (;;) { const s = work.next(); if (s.done) { built = s.value; break; } } const { position: P, index: I } = built;
  const below = (x: number, y: number, z: number): number => { let best = -Infinity; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x0 = P[a], z0 = P[a + 2], ux = P[b] - x0, uz = P[b + 2] - z0, vx = P[c] - x0, vz = P[c + 2] - z0, d = ux * vz - uz * vx; if (Math.abs(d) < 1e-9) continue; const px = x - x0, pz = z - z0, u = (px * vz - pz * vx) / d, v = (ux * pz - uz * px) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const h = P[a + 1] + u * (P[b + 1] - P[a + 1]) + v * (P[c + 1] - P[a + 1]); if (h <= y && h > best) best = h; } return best; };
  it("has a floor where one sees one, on the stair and on the bridge too", () => {
    let many = 0; for (let x = -8; x <= 8; x += 0.8) for (let z = -17.6; z <= 18.6; z += 0.8) for (const y of [0.2, LAND.y + 0.2]) { const at = { x, z }; room.solid(at, y); const f = room.floor(at.x, at.z, y); if (Math.abs(f - y) > 1.2) continue; const seen = below(at.x, f + 0.35, at.z), stair = at.x > STAIR.x && at.z > STAIR.z - 0.1 && at.z < LAND.z + 0.1; expect(Math.abs(seen - f), `${at.x.toFixed(2)} ${at.z.toFixed(2)}: floor ${f.toFixed(2)}, seen ${seen.toFixed(2)}`).toBeLessThan(stair ? 0.24 : 0.05); many++; }
    expect(many).toBeGreaterThan(500);
  });
  it("costs no more than it may", () => { expect(I.length / 3).toBeLessThan(45000); expect(room.surfaces.length).toBeLessThanOrEqual(256); });
});

describe("the light under the smoke holes", () => {
  const sunAt = (high: number, turn: number): { x: number; y: number; z: number } => ({ x: Math.cos(high) * Math.sin(turn), y: Math.sin(high), z: Math.cos(high) * Math.cos(turn) });
  it("goes as far as the thing it falls on, wherever the sun stands, and no farther", () => {
    for (const high of [0.15, 0.35, 0.6, 0.95]) for (let k = 0; k < 12; k++) for (const [i, [x, z, r]] of HOLES.entries()) {
      const s = sunAt(high, k * Math.PI / 6), f = shaftOf(i, s), [nx, ny] = outOf(i), what = `hole ${i}, sun ${high} ${k}`; if (s.x * nx + s.y * ny < 0.02) { expect(f.end, what).toBe(0); continue; }
      expect(f.end, what).toBeGreaterThan(0.3); expect(f.end, what).toBeLessThan(60); expect(f.from, what).toBeLessThanOrEqual(f.to); expect(f.rest, what).toBeGreaterThanOrEqual(0); expect(f.rest, what).toBeLessThanOrEqual(1);
      // Nothing stands in its middle before some of it is lost; and once all of it is, it goes no farther.
      const at = (t: number): 0 | 1 | 2 => stands(x - s.x * t, roofAt(x) - s.y * t, z - s.z * t); for (let t = 0.4 + r * 2 / Math.max(0.2, s.x * nx + s.y * ny); t < f.from - 0.3; t += 0.3) expect(at(t), `${what} at ${t}`).not.toBe(1); if (f.rest === 0) expect(f.to, what).toBeLessThanOrEqual(f.end + 0.5);
    }
  });
  it("what is the same for a whole picture is worked out once, and right: the eye lies in the plane of the hole then, on the same ray of light", () => {
    for (let i = 0; i < HOLES.length; i++) for (const sun of [sunAt(0.9, 0.4), sunAt(0.5, 2.6), sunAt(0.25, 5.1)]) for (const eye of [{ x: 1, y: 1.6, z: 9 }, { x: -4, y: 5, z: -7 }]) {
      const { from, flat } = seenFrom(i, eye, sun), [nx, ny] = outOf(i), high = sun.x * nx + sun.y * ny; if (high < 0.02) { expect(flat[3]).toBe(0); continue; }
      expect(from[0] * flat[0] + from[1] * flat[1] + from[2] * flat[2]).toBeCloseTo(0, 9); expect(sun.x * flat[0] + sun.y * flat[1] + sun.z * flat[2]).toBeCloseTo(1, 9); for (const [k, h] of [["x", HOLES[i][0]], ["y", roofAt(HOLES[i][0])], ["z", HOLES[i][1]]] as const) expect(from["xyz".indexOf(k)] + sun[k] * from[3] + h).toBeCloseTo(eye[k], 9); expect(flat[3]).toBeGreaterThanOrEqual(0); expect(flat[3]).toBeLessThanOrEqual(1);
    }
  });
  it("is gone when the sun is", () => { expect(shaftOf(0, { x: 0.9, y: -0.2, z: 0.1 }).end).toBe(0); });
});

describe("the bellows", () => {
  it("breathe slowly, one lung after the other, and draw the slab up within a minute", () => {
    const b = newBellows(), DT = 1 / 60; let t = 0, breaths = 0, opens = 0, last = 0, most = 0; for (; t < 60 && !opens; t += DT) { const w = turnBellows(b, true, DT); if (w === "breath") { breaths++; expect(t - last).toBeGreaterThan(1.5); last = t; } if (w === "opens") opens = t; most = Math.max(most, b.blow); } expect(opens).toBeGreaterThan(14); expect(opens).toBeLessThan(45); expect(breaths).toBeGreaterThanOrEqual(BREATHS); expect(most).toBeGreaterThan(0.85);
    for (t = 0; t < 12; t += DT) turnBellows(b, false, DT); expect(b.blow).toBeLessThan(0.01); expect(b.speed).toBe(0); expect(b.open).toBe(1);
  });
  it("stay between their plinth and the beam", () => { for (let a = 0; a < 6.3; a += 0.1) { const { beam, pin } = beamAt(a); expect(Math.abs(beam)).toBeLessThan(0.42); expect(Math.hypot(pin[0] - WHEEL.x, pin[1] - WHEEL.y)).toBeCloseTo(WHEEL.crank); for (const k of [0, 1] as const) { const tall = lungAt(k, beam); expect(tall).toBeGreaterThan(2.6); expect(tall).toBeLessThan(LUNGS.beam - LUNGS.plinth - 1.2); expect((tall - 0.2) / LUNG.folds / 2).toBeLessThan(Math.hypot((LUNG.high - 0.2) / LUNG.folds / 2, LUNG.deep)); } } });
});

const DT = 1 / 30, guestAt = (x: number, z: number, y = 0): Guest => ({ x, y, z, yaw: 0, pace: 0 }), run = (l: Life, g: Guest, seconds: number, each?: (t: number) => void): void => { for (let i = 0; i < seconds / DT; i++) { l.step(DT, g); each?.(i * DT); } };
const stuck = (h: House, x: number, z: number, y: number): number => { const p = { x, z }; h.solid(p, y, all); return Math.hypot(p.x - x, p.z - z); };
describe("the people of the ironworks", () => {
  it("the ways they know are free", () => { const h = ironHouse(0); for (const [a, b] of WAYS) for (let t = 0; t <= 1; t += 0.05) { const x = NODES[a][0] + (NODES[b][0] - NODES[a][0]) * t, z = NODES[a][1] + (NODES[b][1] - NODES[a][1]) * t; expect(stuck(h, x, z, h.floor(x, z, 0)), `from ${a} to ${b} at ${x.toFixed(2)} ${z.toFixed(2)}`).toBeLessThan(0.02); } for (let a = 0; a < NODES.length; a++) for (let b = 0; b < NODES.length; b++) { const w = between(a, b); expect(w[0]).toBe(a); expect(w[w.length - 1]).toBe(b); } });
  it("everybody has a place, by day more of them than at night, and always the same in the same haven", () => {
    for (const kind of VARIANTS) { const h = ironHouse(kind), day = newLife(h, 77 + kind, 13), night = newLife(h, 77 + kind, 1), many = (l: Life): number => l.people.filter(Boolean).length; expect(day.people.length).toBeLessThanOrEqual(14); expect(many(day)).toBeGreaterThan(8); expect(many(night)).toBeLessThan(many(day)); expect(newLife(h, 77 + kind, 13).people).toEqual(day.people); for (const p of day.people) if (p && !["sits", "sleeps", "squats", "sews"].includes(p.does)) expect(stuck(h, p.x, p.z, p.y), JSON.stringify(p)).toBeLessThan(0.25); }
  });
  it("whoever goes about does not go through walls or fire, does not jump, and gets round", () => {
    for (const kind of VARIANTS) { const h = ironHouse(kind), l = newLife(h, 5 + kind, 11), g = guestAt(0, 60), was = l.people.map((p) => p && { ...p }); let went = 0; const rooms = new Set<number>(); run(l, g, 200, () => l.people.forEach((p, n) => { const b = was[n]; if (!p || !b) return; const d = Math.hypot(p.x - b.x, p.z - b.z); expect(d).toBeLessThan(0.12); if (p.pace > 0.1) { went += d; rooms.add(h.part(p.x, p.z)); expect(stuck(h, p.x, p.z, p.y), `${n} at ${p.x} ${p.z}`).toBeLessThan(0.3); } Object.assign(b, p); })); expect(went).toBeGreaterThan(40); expect(rooms.size).toBeGreaterThan(1); }
  });
  it("a guest who walks after whoever beckons gets to the bellows from everywhere, and nobody walks through anybody", () => {
    for (const kind of VARIANTS) for (const [seed, x0, z0, y0] of [[17, -4.0, 9.4, 0], [48, -5.3, 8.4, 0], [203, 0.4, 15.6, LAND.y]] as const) {
      const h = ironHouse(kind), L = newLife(h, seed, 13.5), w: Guest = { x: x0, y: y0, z: z0, yaw: 0, pace: 0 }, way: [number, number][] = []; let there = false, close = 9, whom = "", leader = -1;
      for (let i = 0; i < 30 * 280 && !there; i++) {
        const m = L.leads >= 0 ? L.people[L.leads]! : null; if (m) leader = L.leads;
        if (m) { const l = way[way.length - 1]; if (!l || Math.hypot(l[0] - m.x, l[1] - m.z) > 0.15) way.push([m.x, m.z]); if (Math.hypot(m.x - w.x, m.z - w.z) > 2.2) { while (way.length > 1 && Math.hypot(way[0][0] - w.x, way[0][1] - w.z) < 0.7) way.shift(); const [gx, gz] = way[0], d = Math.hypot(gx - w.x, gz - w.z), s = Math.min(d, 1.6 / 30); if (d > 0.01) { w.x += (gx - w.x) / d * s; w.z += (gz - w.z) / d * s; } } h.solid(w, w.y, all); L.solid(w, w.y); w.y = h.floor(w.x, w.z, w.y); there = m.does === "points"; }
        L.step(1 / 30, w); if (i > 60) for (let a = 0; a < 14; a++) for (let b = a + 1; b < 14; b++) { const p = L.people[a], o = L.people[b]; if (!p || !o || Math.abs(p.y - o.y) > 1 || p.pace < 0.05 && o.pace < 0.05) continue; const d = Math.hypot(p.x - o.x, p.z - o.z); if (d < close) { close = d; whom = a + " and " + b; } }
      }
      expect(there, "gets there: house " + kind + ", seed " + seed + ", led by " + leader).toBe(true); expect(close, "house " + kind + ", seed " + seed + ": " + whom).toBeGreaterThan(0.42); expect(Math.hypot(w.x - WHEEL.x, w.z - WHEEL.z)).toBeLessThan(6);
    }
  });
  it("points at the wheel while the slab is down, behind the bellows once it is up; and finds somebody there", () => { const h = ironHouse(1); newLife(h, 9, 14); const cast = h.cast({ dice: () => 0.4, night: false, add: () => 0 }); expect(cast.last.at![0]).toBeGreaterThan(-4); h.opened = 1; expect(cast.last.at![2]).toBe(HALL.back); const o = { x: 0, z: 0 }; h.back(HIDES, 0.8, 19, o); expect(cast.found(guestAt(o.x, o.z))).toBe(true); expect(cast.near(guestAt(-3, -8.3))).toBe(true); expect(cast.near(guestAt(0, 12))).toBe(false); expect(cast.leaving(guestAt(0, 16.5, LAND.y))).toBe(true); void PATIENCE; void THINGS; });
  it("leaves the ways free on which one walks", () => { for (const kind of VARIANTS) { const h = ironHouse(kind), l = newLife(h, 21 + kind, 12), still = l.people.filter((p) => p && p.does !== "carries").map((p) => p!); for (const [a, b] of WAYS) for (let t = 0; t <= 1; t += 0.1) { const x = NODES[a][0] + (NODES[b][0] - NODES[a][0]) * t, z = NODES[a][1] + (NODES[b][1] - NODES[a][1]) * t, y = h.floor(x, z, 0); for (const p of still) if (Math.abs(p.y - y) < 1 && p.pace === 0) expect(Math.hypot(p.x - x, p.z - z), `${p.does} at ${p.x.toFixed(2)} ${p.z.toFixed(2)} by the way from ${a} to ${b}`).toBeGreaterThan(0.86); } } });
});

describe("walking about in the ironworks", () => {
  const T = 1 / 60, FAST = 2.4;
  function wander(kind: number, seed: number, seconds: number, people: boolean, from: readonly [number, number, number]): { jump: number; where: string; inside: number; rooms: Set<number> } {
    const h = ironHouse(kind), life = people ? newLife(h, seed, 12) : null, w = { x: from[0], z: from[1], y: from[2] }, rooms = new Set<number>(), q = { x: 0, z: 0 }; h.opened = 1; let s = seed * 7919 + 13; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; let yaw = 0, left = 0, jump = 0, where = "", inside = 0, run = 0;
    for (let t = 0; t < seconds; t += T) {
      if ((left -= T) < 0) { left = 0.6 + 2.2 * dice(); yaw = dice() * 6.283; if (dice() < 0.6) { const j = 1 + Math.floor(dice() * 4), k = h.part(w.x, w.z); h.back(k === 0 ? j : k, (dice() - 0.5) * 2.2, k === 0 ? 14.8 : 11, q); yaw = Math.atan2(q.x - w.x, -(q.z - w.z)); left = 3.5; } }
      const px = w.x, pz = w.z; w.x += Math.sin(yaw) * FAST * T; w.z -= Math.cos(yaw) * FAST * T; keepOut(h, life, w, { x: px, z: pz }, w.y, all); const f = h.floor(w.x, w.z, w.y); if (f > -Infinity) w.y = f;
      const d = Math.hypot(w.x - px, w.z - pz); if (d > jump) { jump = d; h.into(h.part(w.x, w.z), w.x, w.z, q); where = `${h.parts[h.part(w.x, w.z)].name} from ${px.toFixed(2)},${pz.toFixed(2)} to ${w.x.toFixed(2)},${w.z.toFixed(2)} (there ${q.x.toFixed(2)},${q.z.toFixed(2)}) y ${w.y.toFixed(2)}`; }
      rooms.add(h.part(w.x, w.z)); if (life) { let near = false; life.step(T, { ...w, yaw, pace: FAST }); if (t > 1) for (const p of life.people) if (p && p.does !== "sleeps" && Math.abs(p.y - w.y) < 1 && Math.hypot(p.x - w.x, p.z - w.z) < 0.66) near = true; run = near ? run + 1 : 0; inside = Math.max(inside, run); }
    } return { jump, where, inside, rooms };
  }
  const FROM = [[0, 15.5, LAND.y], [4.2, 3, 0], [-4.1, -5, 0], [-4.65, -16.8, 0]] as const;
  it("never throws one to the side: at no corner, door or stair", () => { const rooms = new Set<number>(); for (const kind of VARIANTS) for (let seed = 1; seed <= 16; seed++) { const r = wander(kind, seed, 90, false, FROM[seed % 4]); r.rooms.forEach((k) => rooms.add(k)); expect(r.jump, `house ${kind}, walker ${seed}: ${r.where}`).toBeLessThan(0.11); } expect(rooms.size).toBe(5); });
  it("nobody gets into people: an arm's length stays between them, but for a blink", () => { for (const kind of VARIANTS) for (let seed = 1; seed <= 6; seed++) { const r = wander(kind, seed, 80, true, FROM[seed % 4]); expect(r.inside, `house ${kind}, walker ${seed}`).toBeLessThan(3); } });
});

describe("what moves in the ironworks", () => {
  it("has nothing on it of what its shaders leave out (`MOVES`, iron.glsl.ts): limewash, soot, ash, sand, crusts, flowing iron", () => {
    for (const [name, list] of Object.entries({ lung: lung(), engine: engine(), slab: slab(), link: greatLink() })) for (const { name: piece, stuff } of list) { const what = name + " " + piece; expect(stuff.size, what).toBeGreaterThanOrEqual(0); expect([COURSES, WORN], what).not.toContain(stuff.skin); expect([MELT, CAST, EMBERS, CRUST], what).not.toContain(stuff.rough); }
  });
});
