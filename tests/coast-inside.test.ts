import { describe, expect, it } from "vitest";
import { KEEPER } from "../src/inside/coast/hall";
import { CABIN, tableAt } from "../src/inside/coast/hidden";
import { coastHouse } from "../src/inside/coast/house";
import { AWAY, DRIVE, FAST, moveLeaf, newClockwork, newLens, runClockwork, STAYS, turnLens } from "../src/inside/coast/lamp";
import { climb, HALL, HELIX, HIGH, inBay, LOOKOUT, SECRET, shell, WHEEL } from "../src/inside/coast/shape";
import type { House } from "../src/inside/house";
import { keepOut } from "../src/inside/keep";
import { newLife, PATIENCE, type Guest, type Life } from "../src/inside/life";
import { newWalker, walk, type Legs, type Walker } from "../src/walk/walker";

const none: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 }, all = (_k: number): boolean => true, at = (h: House, name: string): number => h.parts.findIndex((p) => p.name === name);
const start = (h: House): Walker => { const { gate } = h.parts[0].room; return newWalker(gate.x, gate.z, gate.yaw, { ground: () => 0 }); };
function step(h: House, w: Walker, legs: Partial<Legs>, open = all): void { walk(w, { ...none, ...legs }, { ground: (x, z) => { const f = h.floor(x, z, w.y); return f === -Infinity ? w.y : f; }, firm: () => 1 }, [(p, y) => h.solid(p, y, open)], 1 / 60); }
/** Goes there, straight, as one does with one's thumb; false: something was in the way. */
function go(h: House, w: Walker, k: number, x: number, z: number, near = 0.35, open = all): boolean { const to = { x: 0, z: 0 }; h.back(k, x, z, to); for (let i = 0; i < 60 * 14; i++) { const dx = to.x - w.x, dz = to.z - w.z; if (Math.hypot(dx, dz) < near) return true; w.yaw = Math.atan2(dx, -dz); step(h, w, { y: 1 }, open); } return false; }
const RING = [[0, 4.7], [3.1, 3.2], [4.1, 0.3], [2.9, -2.9], [0, -4.0], [-2.9, -2.9], [-4.1, 0.3], [-3.1, 3.2]] as const, polar = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
function round(h: House, w: Walker, x: number, z: number): boolean { const n = (px: number, pz: number): number => RING.reduce((b, p, i) => Math.hypot(p[0] - px, p[1] - pz) < Math.hypot(RING[b][0] - px, RING[b][1] - pz) ? i : b, 0), to = n(x, z); let i = n(w.x, w.z); const way = (to - i + 8) % 8 <= 4 ? 1 : 7; for (let k = 0; k < 8; k++) { if (!go(h, w, 0, RING[i][0], RING[i][1], 0.5)) return false; if (i === to) break; i = (i + way) % 8; } return true; }
function toDoor(h: House, w: Walker, k: number): boolean { const d = { x: 0, z: 0 }; h.back(k, 0, 10.9, d); return round(h, w, d.x, d.z) && go(h, w, k, 0, 10.9, 0.4) && go(h, w, k, 0, 13.0); }
/** Up the stair, step for step, and off it onto the deck. */
function up(h: House, w: Walker): void { expect(go(h, w, 0, ...polar(-0.95, 2.9), 0.3)).toBe(true); for (let a = HELIX.from + 0.1; a < HELIX.to; a += 0.25) expect(go(h, w, 0, ...polar(a, a > 6.8 ? 1.75 : 1.45), 0.35), `stair at ${a.toFixed(2)}, stands at ${w.x.toFixed(2)} ${w.y.toFixed(2)} ${w.z.toFixed(2)}`).toBe(true); expect(go(h, w, 0, ...polar(Math.PI + 0.12, 2.9), 0.35)).toBe(true); expect(w.y).toBeCloseTo(HALL.deck, 1); }

describe("the house in the sea", () => {
  for (const kind of [0, 1, 2]) {
    const h = coastHouse(kind);
    it("leads from the gate into every room, to the hidden one, and back: arrangement " + kind, () => {
      const w = start(h), here = (): string => h.parts[h.part(w.x, w.z)].name, R = at(h, "coast-rest"), B = at(h, "coast-boats"), H = at(h, "coast-hidden");
      expect(toDoor(h, w, R)).toBe(true); for (const [x, z] of [[0.45, 15.4], [0.8, 16.4], [1.2, 17.3], [0.4, 18.7]] as const) expect(go(h, w, R, x, z), `rest ${x} ${z}`).toBe(true); expect(here()).toBe("coast-rest"); for (const [x, z] of [[1.2, 17.3], [0.8, 16.4], [0.4, 15.2], [0, 14.5], [0, 11]] as const) expect(go(h, w, R, x, z), `rest, back ${x} ${z}`).toBe(true); expect(here()).toBe("coast-hall");
      expect(toDoor(h, w, B)).toBe(true); for (const [x, z] of [[-0.7, 15.6], [-0.9, 18.2], [-1.0, 20.2], [-0.2, 21.4], [1.0, 21.7], [3.0, 21.2], [3.0, 19.8], [1.0, 21.7], [-0.6, 20.8], [-0.9, 17.2]] as const) expect(go(h, w, B, x, z), `boats ${x} ${z}`).toBe(true); expect(here()).toBe("coast-boats"); for (const [x, z] of [[-0.7, 15.6], [0, 14.4], [0, 11]] as const) expect(go(h, w, B, x, z), `boats, back ${x} ${z}`).toBe(true);
      const d = { x: 0, z: 0 }; h.back(H, 0, 10.8, d); expect(round(h, w, d.x, d.z)).toBe(true); for (const [x, z] of [[0, 11.4], [0, 13.6], [0, 15.8], [0, 17.6], [-0.6, 19.85]] as const) expect(go(h, w, H, x, z), `cabin ${x} ${z}`).toBe(true); expect(here()).toBe("coast-hidden"); expect(w.y).toBeCloseTo(CABIN.low, 1); { const o = { x: 0, z: 0 }; h.into(H, w.x, w.z, o); expect(Math.hypot(h.tile.x - o.x, h.tile.z - o.z)).toBeLessThan(1.2); }
      for (const [x, z] of [[0, 17], [0, 14.6], [0, 11.2]] as const) expect(go(h, w, H, x, z), `cabin, back ${x} ${z}`).toBe(true); expect(here()).toBe("coast-hall"); expect(w.y).toBeCloseTo(0, 1); expect(round(h, w, 0, 4.7)).toBe(true); expect(go(h, w, 0, 0, HALL.r + 1.6)).toBe(true);
    });
    it("nobody who runs about blindly gets through a wall, or falls: arrangement " + kind, () => {
      let s = 11 + kind; const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647, seen = new Set<string>();
      for (let n = 0; n < 30; n++) {
        const w = start(h); if (n % 5 > 0 && n % 5 < 4) { const p = h.parts[n % 5], o = { x: 0, z: 0 }; h.back(n % 5, p.room.gate.x, p.room.gate.z, o); w.x = o.x; w.z = o.z; } else if (n % 5 === 4) { const [x, z] = polar(3.4, 4.6); w.x = x; w.z = z; w.y = HALL.deck; }
        for (let i = 0; i < 60 * 30; i++) {
          if (i % 35 === 0) w.yaw += (rnd() - 0.5) * 3; const y = w.y; step(h, w, { y: 1, run: rnd() < 0.9 }); const k = h.part(w.x, w.z), p = h.parts[k], o = { x: 0, z: 0 }; h.into(k, w.x, w.z, o); seen.add(p.name); expect(Math.abs(w.y - y), `at ${w.x.toFixed(2)} ${w.z.toFixed(2)} from ${y.toFixed(2)} to ${w.y.toFixed(2)}`).toBeLessThan(0.3); expect(h.floor(w.x, w.z, w.y)).toBeGreaterThan(-1);
          if (k > 0) { const { from, to } = p.room.probes; expect(o.x > from[0] - 0.8 && o.x < to[0] + 0.8 && o.z > from[2] - 0.5 && o.z < to[2] + 1.2, `${p.name} ${o.x} ${o.z}`).toBe(true); } else expect(Math.hypot(w.x, w.z)).toBeLessThan(HALL.r + HALL.deep);
        }
      }
      expect([...seen].sort()).toEqual(["coast-boats", "coast-hall", "coast-hidden", "coast-rest"]);
    });
    it("keeps a door shut as long as the room behind it is not there: arrangement " + kind, () => {
      for (const k of [1, 2, 3]) { const w = start(h), o = { x: 0, z: 0 }; h.back(k, 0, 11.3, o); w.x = o.x; w.z = o.z; expect(go(h, w, k, 0, 15.5, 0.35, (j) => j !== k)).toBe(false); expect(h.part(w.x, w.z)).toBe(0); }
    });
  }
  it("one gets up the stair onto the half deck, round it, to the wheel, and down again", () => {
    const h = coastHouse(0), w = start(h); expect(go(h, w, 0, 0, 5)).toBe(true); expect(go(h, w, 0, -1.9, 2.9)).toBe(true); up(h, w);
    expect(go(h, w, 0, ...polar(WHEEL.a, WHEEL.stand), 0.3)).toBe(true); expect(h.spots.works(w.x, w.y, w.z, -WHEEL.a)).toBe(true); expect(h.spots.works(w.x, w.y, w.z, -WHEEL.a + Math.PI)).toBe(false);
    for (const a of [3.9, 3.4, 3.0, 2.6, 2.35]) expect(go(h, w, 0, ...polar(a, 4.6), 0.5), "deck " + a).toBe(true); expect(w.y).toBeCloseTo(HALL.deck, 1);
    let s = 3; const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1500; i++) { if (i % 30 === 0) w.yaw += (rnd() - 0.5) * 3; step(h, w, { y: 1, run: true }); const q = (Math.atan2(w.x, w.z) + 2 * Math.PI) % (2 * Math.PI); if (w.y > HALL.deck - 0.05 && Math.hypot(w.x, w.z) > HIGH.r) expect(q > HIGH.from && q < HIGH.to).toBe(true); expect(Math.hypot(w.x, w.z)).toBeLessThan(shell(HALL.deck + 1.5)); }
    const v = start(h); go(h, v, 0, 0, 5); go(h, v, 0, -1.9, 2.9); up(h, v); expect(go(h, v, 0, ...polar(Math.PI - 0.02, 1.85), 0.3)).toBe(true); for (let a = HELIX.to - 0.2; a > HELIX.from; a -= 0.25) expect(go(h, v, 0, ...polar(a, a > 6.8 ? 1.75 : 1.4), 0.35), "down " + a.toFixed(2)).toBe(true); expect(go(h, v, 0, -2.2, 2.6)).toBe(true); expect(v.y).toBeLessThan(0.1);
  });
  it("shows what one can see, and not more; has a window to one's aircraft, and seats", () => {
    const h = coastHouse(0), o = { x: 0, z: 0 }; expect(h.seen(0, 0, 9)).toBe(true); expect(h.seen(3, 0, 9)).toBe(false); for (const k of [1, 2]) { h.back(k, 0, 11.3, o); expect(h.seen(k, o.x, o.z)).toBe(true); h.back(k, 0, 15, o); expect(h.seen(0, o.x, o.z)).toBe(true); expect(h.seen(3, o.x, o.z)).toBe(false); } h.back(3, 0, 11.8, o); expect(h.seen(3, o.x, o.z)).toBe(true); h.back(3, 0, 18, o); expect(h.seen(1, o.x, o.z)).toBe(false);
    const w = start(h); expect(go(h, w, 0, 0.6, 5.2)).toBe(true); const [x, , z] = inBay(LOOKOUT.bay)(0, 0, 7.95); go(h, w, 0, x, z, 0.12); const f = Math.PI - LOOKOUT.bay * HALL.step; for (let i = 0; i < 60; i++) { w.yaw = f; step(h, w, { y: 1 }); } expect(h.spots.window(w.x, w.y, w.z, f)).toBe(true); expect(h.spots.window(w.x, w.y, w.z, f + 2)).toBe(false);
    for (const s of h.spots.seats) { const p = { x: s.x, z: s.z }; h.solid(p, s.y, all); expect(Math.hypot(p.x - s.x, p.z - s.z), JSON.stringify(s)).toBeLessThan(0.3); expect(h.spots.seat(p.x, s.y, p.z, Math.atan2(s.eye[0] - p.x, -(s.eye[2] - p.z)))).not.toBeNull(); } expect(h.spots.seats.filter((s) => s.plays).length).toBe(1);
  });
});

describe("walking about in a house in the sea", () => {
  const DT = 1 / 60, FAST = 2.4;
  function wander(kind: number, seed: number, seconds: number, people: boolean, from: "hall" | "deck" | "cabin" = "hall"): { jump: number; where: string; inside: number; rooms: Set<number> } {
    const h = coastHouse(kind), life = people ? newLife(h, seed, 12) : null, w = { x: 0, z: 5.5, y: 0 }, rooms = new Set<number>(), q = { x: 0, z: 0 }; if (from === "deck") { [w.x, w.z] = polar(3.4, 4.5); w.y = HALL.deck; } else if (from === "cabin") { h.back(3, 0, 17, q); w.x = q.x; w.z = q.z; w.y = CABIN.low; } let s = seed * 7919 + 13; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; let yaw = 0, left = 0, jump = 0, where = "", inside = 0, run = 0;
    for (let t = 0; t < seconds; t += DT) {
      if ((left -= DT) < 0) { left = 0.6 + 2.2 * dice(); yaw = dice() * 6.283; if (dice() < 0.6) { const j = 1 + Math.floor(dice() * 3), k = h.part(w.x, w.z); h.back(k === 0 ? j : k, (dice() - 0.5) * (j === 3 || k === 3 ? 1 : 2.2), k === 0 ? 14.8 : 11, q); yaw = Math.atan2(q.x - w.x, -(q.z - w.z)); left = 3.5; } }
      const px = w.x, pz = w.z; w.x += Math.sin(yaw) * FAST * DT; w.z -= Math.cos(yaw) * FAST * DT; keepOut(h, life, w, { x: px, z: pz }, w.y, () => true); const f = h.floor(w.x, w.z, w.y); if (f > -Infinity) w.y = f;
      const d = Math.hypot(w.x - px, w.z - pz); if (d > jump) { jump = d; h.into(h.part(w.x, w.z), w.x, w.z, q); where = `${h.parts[h.part(w.x, w.z)].name} from ${px.toFixed(2)},${pz.toFixed(2)} to ${w.x.toFixed(2)},${w.z.toFixed(2)} (there ${q.x.toFixed(2)},${q.z.toFixed(2)}) y ${w.y.toFixed(2)}`; }
      rooms.add(h.part(w.x, w.z)); if (life) { let near = false; life.step(DT, { ...w, yaw, pace: FAST }); if (t > 1) for (const p of life.people) if (p && p.does !== "sleeps" && Math.abs(p.y - w.y) < 1) if (Math.hypot(p.x - w.x, p.z - w.z) < 0.66) near = true; run = near ? run + 1 : 0; inside = Math.max(inside, run); }
    }
    return { jump, where, inside, rooms };
  }
  it("never throws one to the side: at no corner, door or stair", () => { const rooms = new Set<number>(); for (const kind of [0, 1, 2]) for (const from of ["hall", "deck", "cabin"] as const) for (let seed = 1; seed <= 9; seed++) { const r = wander(kind, seed, 90, false, from); r.rooms.forEach((k) => rooms.add(k)); expect(r.jump, `house ${kind}, ${from}, walker ${seed}: ${r.where}`).toBeLessThan(0.11); } expect(rooms.size).toBe(4); });
  it("nobody gets into people: an arm's length stays between them, but for a blink", () => { for (const kind of [0, 1, 2]) for (let seed = 1; seed <= 6; seed++) { const r = wander(kind, seed, 90, true); expect(r.inside, `house ${kind}, walker ${seed}`).toBeLessThan(3); } });
});

describe("the people of a house in the sea", () => {
  const DT = 1 / 30, guestAt = (x: number, z: number, y = 0): Guest => ({ x, y, z, yaw: 0, pace: 0 }), run = (l: Life, g: Guest, seconds: number, each?: (t: number) => void): void => { for (let i = 0; i < seconds / DT; i++) { l.step(DT, g); each?.(i * DT); } }, stuck = (h: House, x: number, z: number, y: number): number => { const p = { x, z }; h.solid(p, y, all); return Math.hypot(p.x - x, p.z - z); };
  it("everybody has a place, by day more of them than at night, and always the same in the same haven", () => {
    for (const kind of [0, 1, 2]) { const h = coastHouse(kind), day = newLife(h, 77 + kind, 13), night = newLife(h, 77 + kind, 1), many = (l: Life): number => l.people.filter(Boolean).length; expect(many(day)).toBeGreaterThan(8); expect(many(day)).toBeLessThan(15); expect(many(night)).toBeLessThan(many(day)); expect(newLife(h, 77 + kind, 13).people).toEqual(day.people); for (const p of day.people) if (p && p.pace === 0 && !["sits", "sleeps", "squats", "sews", "tends"].includes(p.does)) expect(stuck(h, p.x, p.z, p.y), JSON.stringify(p)).toBeLessThan(0.25); expect(day.people.some((p) => p && Math.abs(p.y - HALL.deck) < 0.01)).toBe(true); }
  });
  it("the one with the green mask is in about every third haven, and never in a wall", () => { let n = 0; for (let k = 0; k < 300; k++) { const h = coastHouse(k % 3), p = newLife(h, 1000 + k * 37, 12).people.find((q) => q?.mask === "green"); if (p) { n++; expect(stuck(h, p.x, p.z, p.y), JSON.stringify(p)).toBeLessThan(0.25); } } expect(n).toBeGreaterThan(65); expect(n).toBeLessThan(135); });
  it("whoever goes about does not go through walls, does not jump, and gets round", () => {
    for (const kind of [0, 1, 2]) { const h = coastHouse(kind), l = newLife(h, 5 + kind, 11), g = guestAt(0, -40), was = l.people.map((p) => p && { ...p }); let went = 0; const rooms = new Set<number>(); run(l, g, 150, () => l.people.forEach((p, n) => { const b = was[n]; if (!p || !b) return; const d = Math.hypot(p.x - b.x, p.z - b.z); expect(d).toBeLessThan(0.12); if (p.pace > 0.1) { went += d; rooms.add(h.part(p.x, p.z)); expect(stuck(h, p.x, p.z, p.y), `${n} at ${p.x} ${p.z}`).toBeLessThan(0.3); } Object.assign(b, p); })); expect(went).toBeGreaterThan(40); expect(rooms.size).toBeGreaterThan(1); }
  });
  it("beckons after two minutes, and leads whoever follows to the plank door; nobody walks through anybody", () => {
    for (const kind of [0, 1, 2]) for (const seed of [3, 17, 48, 203]) {
      const h = coastHouse(kind), L = newLife(h, seed, 13.5), q = L.people[8 - 1]!, r = Math.hypot(q.x, q.z), w = { x: q.x * (r - 2.4) / r, y: 0, z: q.z * (r - 2.4) / r, yaw: 0, pace: 0 }, way: [number, number][] = []; let there = false, close = 9, whom = "", leader = -1, calls = 0; expect(q.does).toBe("sews");
      for (let i = 0; i < 30 * 260 && !there; i++) {
        const m = L.leads >= 0 ? L.people[L.leads]! : null; if (m) leader = L.leads; if (i * DT < PATIENCE - 2) expect(L.leads).toBe(-1);
        if (m) { const l = way[way.length - 1]; if (!l || Math.hypot(l[0] - m.x, l[1] - m.z) > 0.15) way.push([m.x, m.z]); if (Math.hypot(m.x - w.x, m.z - w.z) > 2.2) { while (way.length > 1 && Math.hypot(way[0][0] - w.x, way[0][1] - w.z) < 0.7) way.shift(); const [gx, gz] = way[0], d = Math.hypot(gx - w.x, gz - w.z), s = Math.min(d, 1.6 / 30); if (d > 0.01) { w.x += (gx - w.x) / d * s; w.z += (gz - w.z) / d * s; } } h.solid(w, 0, all); L.solid(w, 0); there = m.does === "points"; }
        L.step(DT, w); calls += L.said.filter((s) => s.mood === "calls").length; if (i > 60) for (let a = 0; a < 14; a++) for (let b = a + 1; b < 14; b++) { const p = L.people[a], o = L.people[b]; if (!p || !o || Math.abs(p.y - o.y) > 1 || p.pace < 0.05 && o.pace < 0.05) continue; const d = Math.hypot(p.x - o.x, p.z - o.z); if (d < close) { close = d; whom = a + " and " + b; } }
      }
      expect(there, "gets there: house " + kind + ", seed " + seed + ", led by " + leader).toBe(true); expect(calls).toBeGreaterThan(0); expect(close, "house " + kind + ", seed " + seed + ": " + whom).toBeGreaterThan(0.42); const o = { x: 0, z: 0 }; h.back(3, 0, 17, o); L.step(DT, guestAt(o.x, o.z, CABIN.low)); expect(L.found).toBe(true);
    }
  });
  it("leaves the ways free on which one walks", () => { for (const kind of [0, 1, 2]) { const h = coastHouse(kind), l = newLife(h, 21, 12), still = l.people.filter((p) => p && p.does !== "carries").map((p) => p!); for (let i = 0; i < 8; i++) for (let t = 0; t <= 1; t += 0.1) { const a = RING[i], b = RING[(i + 1) % 8], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; for (const [n, p] of still.entries()) if (Math.abs(p.y) < 1 && h.part(p.x, p.z) === 0) expect(Math.hypot(p.x - x, p.z - z), `person ${n}`).toBeGreaterThan(0.75); } for (const a of [Math.PI + 0.12, 3.5, WHEEL.a]) for (const p of still) if (p.y > 4) expect(Math.hypot(p.x - Math.sin(a) * 2.9, p.z - Math.cos(a) * 2.9)).toBeGreaterThan(0.86); } });
});

describe("the lens", () => {
  const F = Math.PI / 2, dt = 1 / 60, fromHer = (a: number): number => Math.abs(a - Math.round(a / F) * F);
  it("goes round by clockwork at night, and that finds nothing; by day it stands still", () => {
    const l = newLens(), c = newClockwork(); let glints = 0, was = 0, gone = 0; for (let t = 0; t < 60; t += dt) { const w = l.turn, o = c.off; turnLens(l, false, dt); runClockwork(c, l, w, false, 1, dt); gone += (c.off - o + F) % F; if (c.glint > 0.5 && was <= 0.5) glints++; was = c.glint; } expect(l.turn).toBe(-AWAY); expect(l.found).toBe(false); expect(gone).toBeGreaterThan(50 * DRIVE); expect(glints).toBeGreaterThanOrEqual(3);
    for (let t = 0; t < 30; t += dt) runClockwork(c, l, l.turn, false, 0, dt); expect(fromHer(c.off)).toBeLessThan(1e-6); const d = newClockwork(); for (let t = 0; t < 60; t += dt) runClockwork(d, l, l.turn, false, 0, dt); expect(d.off).toBe(0);
  });
  it("whenever one takes hold of the wheel at night, the beam that comes next is on her when it catches, and it never runs away from one's hands", () => {
    for (let n = 0; n < 40; n++) {
      const l = newLens(), c = newClockwork(), step = (held: boolean): string | null => { const w = l.turn, what = turnLens(l, held, dt); runClockwork(c, l, w, held, 1, dt); return what; }; for (let t = 0; t < 3 + n * 0.9; t += dt) step(false);
      // (Some let go half way, and go on after a while.)
      if (n % 3 === 1) { for (let t = 0; t < 3; t += dt) step(true); for (let t = 0; t < 1 + (n % 7); t += dt) step(false); }
      for (let k = 0; k < 2; k++) { let last = l.turn + c.off, fastest = 0, what: string | null = null; const from = last; for (let t = 0; t < 25 && what !== "catches"; t += dt) { what = step(true); const at = l.turn + c.off; expect(at, `begun after ${n}`).toBeGreaterThanOrEqual((what === "catches" ? at : last) - 1e-9); if (what !== "catches") { fastest = Math.max(fastest, (at - last) / dt); last = at; } } expect(what).toBe("catches"); expect(fromHer(last), `begun after ${n}`).toBeLessThan(0.06); expect(last - from).toBeGreaterThan(0.25); expect(last - from).toBeLessThan(2.5); expect(fastest).toBeLessThan(1.1); expect(c.off).toBe(0); for (let t = 0; t < STAYS - 0.2; t += dt) step(true); expect(l.shines).toBeGreaterThan(0.95); }
    }
  });
  it("turns slowly under one's hand, catches where its beam falls on her, and stays there; then the door is ajar", () => {
    const l = newLens(); let t = 0, caught = 0, teeth = 0; for (; t < 30 && !caught; t += 1 / 60) { const w = turnLens(l, true, 1 / 60); if (w === "catches") caught = t; if (w === "tooth") teeth++; expect(l.speed).toBeLessThanOrEqual(FAST); moveLeaf(l, 9, 1 / 60); if (!caught) expect(l.leaf).toBe(0); } expect(caught).toBeGreaterThan(5); expect(caught).toBeLessThan(12); expect(teeth).toBeGreaterThan(5); expect(l.turn).toBeCloseTo(0, 5); expect(l.found).toBe(true);
    for (let i = 0; i < 60 * (STAYS - 0.5); i++) { turnLens(l, true, 1 / 60); moveLeaf(l, 9, 1 / 60); } expect(l.turn).toBeCloseTo(0, 5); expect(l.shines).toBeGreaterThan(0.95); expect(l.leaf).toBeCloseTo(0.2, 2); for (let i = 0; i < 60 * 6; i++) turnLens(l, true, 1 / 60); expect(l.turn).toBeGreaterThan(0.3); expect(l.shines).toBeLessThan(0.1); expect(AWAY).toBeGreaterThan(1);
    for (let i = 0; i < 90; i++) moveLeaf(l, 1, 1 / 60); expect(l.leaf).toBeGreaterThan(1.5); for (let i = 0; i < 180; i++) moveLeaf(l, 5, 1 / 60); expect(l.leaf).toBeCloseTo(0.2, 2);
  });
  it("hangs over the stair and the deck so that nobody runs their head against it", () => { expect(climb(HELIX.to)).toBe(HALL.deck); const h = coastHouse(0); for (let a = 0; a < 6.28; a += 0.2) for (const y of [4.0, 4.4, HALL.deck]) for (const r of [0.6, 1.0, 1.4]) { const p = { x: Math.sin(a) * r, z: Math.cos(a) * r }; const f = h.floor(p.x, p.z, y); if (f < 3.9) continue; h.solid(p, f, all); expect(Math.hypot(p.x, p.z)).toBeGreaterThan(1.3); } expect(KEEPER.table.length).toBe(2); expect(SECRET.length).toBe(2); expect(tableAt(0)).toBeGreaterThan(tableAt(1.5)); });
});
