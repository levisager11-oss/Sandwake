import { describe, expect, it } from "vitest";
import { HIDDEN } from "../src/inside/dunes/hidden";
import { LOOKOUT, STAIR, GALLERY, HALL } from "../src/inside/dunes/hall";
import { dunesHouse } from "../src/inside/dunes/house";
import type { House } from "../src/inside/house";
import { HOUSES } from "../src/inside/kinds";
import { layRooms } from "../src/inside/rooms";
import { newWalker, walk, type Legs, type Walker } from "../src/walk/walker";

const none: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 }, all = (_k: number): boolean => true;
const start = (h: House): Walker => { const { gate } = h.parts[0].room; return newWalker(gate.x, gate.z, gate.yaw, { ground: () => 0 }); };
function step(h: House, w: Walker, legs: Partial<Legs>, open = all): void { walk(w, { ...none, ...legs }, { ground: (x, z) => { const f = h.floor(x, z, w.y); return f === -Infinity ? w.y : f; }, firm: () => 1 }, [(at, y) => h.solid(at, y, open)], 1 / 60); }
/** Goes there, straight, as one does with one's thumb; false: something was in the way. */
function go(h: House, w: Walker, k: number, x: number, z: number, near = 0.35, open = all): boolean {
  const to = { x: 0, z: 0 }; h.back(k, x, z, to); for (let i = 0; i < 60 * 16; i++) { const dx = to.x - w.x, dz = to.z - w.z; if (Math.hypot(dx, dz) < near) return true; w.yaw = Math.atan2(dx, -dz); step(h, w, { y: 1 }, open); } return false;
}
const HALLWAY = [[0, 11], [4.6, 8.4], [8.2, 1.5], [6.2, -5.8], [-1.5, -8.2], [-7, -4.5], [-8.6, 0.5], [-5.5, 6.8]] as const;
/** From wherever one is in the hall to the door of a part, round the well on the right side. */
function toDoor(h: House, w: Walker, k: number): boolean {
  const d = { x: 0, z: 0 }; h.back(k, 0, 10.9, d); const near = (x: number, z: number): number => HALLWAY.reduce((b, p, i) => Math.hypot(p[0] - x, p[1] - z) < Math.hypot(HALLWAY[b][0] - x, HALLWAY[b][1] - z) ? i : b, 0); let at = near(w.x, w.z); const to = near(d.x, d.z), n = HALLWAY.length, way = (to - at + n) % n <= n / 2 ? 1 : -1;
  for (let i = 0; i < n; i++) { if (!go(h, w, 0, HALLWAY[at][0], HALLWAY[at][1], 0.6)) return false; if (at === to) break; at = (at + way + n) % n; } return go(h, w, k, 0, 10.9, 0.4) && go(h, w, k, 0, 13.0);
}

describe("the house in the dunes", () => {
  for (const kind of [0, 1, 2]) {
    const h = dunesHouse(kind), at = (name: string): number => h.parts.findIndex((p) => p.name === name);
    it("leads from the gate into every room, to the hidden one, and back: arrangement " + kind, () => {
      const w = start(h), here = (): string => h.parts[h.part(w.x, w.z)].name;
      expect(toDoor(h, w, at("hearth"))).toBe(true); expect(go(h, w, at("hearth"), 0, 16.8)).toBe(true); expect(here()).toBe("hearth"); expect(go(h, w, at("hearth"), 0, 11)).toBe(true); expect(here()).toBe("dunes");
      expect(toDoor(h, w, at("rest"))).toBe(true); expect(go(h, w, at("rest"), 0.75, 15.2)).toBe(true); expect(go(h, w, at("rest"), 1.6, 17.3)).toBe(true); expect(here()).toBe("rest"); expect(go(h, w, at("rest"), 0.6, 15.0)).toBe(true); expect(go(h, w, at("rest"), 0, 14.6)).toBe(true); expect(go(h, w, at("rest"), 0, 11)).toBe(true);
      const L = at("loft"); expect(toDoor(h, w, L)).toBe(true); for (const [x, z] of [[0, 14.8], [1.0, 16.4], [0.8, 18.2], [1.3, 20.3], [2.2, 21.2]] as const) expect(go(h, w, L, x, z), `loft ${x} ${z}`).toBe(true); expect(here()).toBe("loft");
      expect(go(h, w, L, HIDDEN.x, 24.0)).toBe(true); expect(go(h, w, L, HIDDEN.x + 1.8, 26.4)).toBe(true); expect(here()).toBe("hidden"); expect(go(h, w, L, HIDDEN.x + 1.9, 28.4)).toBe(true); expect(go(h, w, L, HIDDEN.x + 0.75, 29.1, 0.45)).toBe(true);
      for (const [x, z] of [[HIDDEN.x + 1.8, 26.6], [HIDDEN.x, 24.4], [HIDDEN.x, 21.3], [0.9, 18.2], [0, 14.8], [0, 11]] as const) expect(go(h, w, L, x, z), `back ${x} ${z}`).toBe(true); expect(here()).toBe("dunes");
    });
    it("nobody who runs about blindly gets through a wall, or falls: arrangement " + kind, () => {
      let s = 11 + kind; const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647, seen = new Set<string>();
      for (let n = 0; n < 30; n++) {
        const w = start(h); if (n % 5) { const p = h.parts[n % 5], o = { x: 0, z: 0 }; h.back(n % 5, p.room.gate.x, p.room.gate.z, o); w.x = o.x; w.z = o.z; }
        for (let i = 0; i < 60 * 30; i++) {
          if (i % 35 === 0) w.yaw += (rnd() - 0.5) * 3; const y = w.y; step(h, w, { y: 1, run: rnd() < 0.9 }); const k = h.part(w.x, w.z), p = h.parts[k], o = { x: 0, z: 0 }; h.into(k, w.x, w.z, o); seen.add(p.name); expect(Math.abs(w.y - y)).toBeLessThan(0.3); expect(h.floor(w.x, w.z, w.y)).toBeGreaterThan(-1);
          const { from, to } = p.room.probes; if (k > 0) expect(o.x > from[0] - 0.8 && o.x < to[0] + 0.8 && o.z > from[2] - 0.5 && o.z < to[2] + 1.2, `${p.name} ${o.x} ${o.z}`).toBe(true); else expect(Math.hypot(w.x, w.z)).toBeLessThan(15.2);
        }
      }
      expect([...seen].sort()).toEqual(["dunes", "hearth", "hidden", "loft", "rest"]);
    });
    it("keeps a door shut as long as the room behind it is not there: arrangement " + kind, () => {
      for (const k of [1, 2, 3]) { const w = start(h), shut = (j: number): boolean => j !== k && j !== 4, o = { x: 0, z: 0 }; expect(toDoor(h, w, k)).toBe(true); const v = start(h); h.back(k, 0, 11.5, o); v.x = o.x; v.z = o.z; expect(go(h, v, k, 0, 15.5, 0.35, shut)).toBe(false); expect(h.part(v.x, v.z)).toBe(0); }
      const w = start(h), o = { x: 0, z: 0 }; h.back(1, HIDDEN.x, 20.9, o); w.x = o.x; w.z = o.z; expect(go(h, w, 1, HIDDEN.x, 25, 0.35, (j) => j !== 4)).toBe(false); expect(h.part(w.x, w.z)).toBe(1);
    });
  }
  it("shows from everywhere what one can see from there, and nothing of the other rooms", () => {
    const h = dunesHouse(0), o = { x: 0, z: 0 }; expect(h.seen(0, 0, 5)).toBe(true); expect(h.seen(4, 0, 5)).toBe(false);
    for (const k of [1, 2, 3]) { h.back(k, 0, 11.5, o); expect(h.seen(k, o.x, o.z)).toBe(true); h.back(k, 0, 14.6, o); expect(h.seen(0, o.x, o.z)).toBe(true); h.back(k, 2.5, 14.3, o); /* (beside the door) */ expect(h.seen(0, o.x, o.z)).toBe(false); expect(h.seen(k, o.x, o.z)).toBe(true); for (const j of [1, 2, 3]) if (j !== k) expect(h.seen(j, o.x, o.z)).toBe(false); h.back(k, 11.9, 1.5, o); /* (along the wall one sees none of it) */ expect(h.seen(k, o.x, o.z)).toBe(true); h.back(k, 6.5, 11.2, o); expect(h.seen(k, o.x, o.z)).toBe(false); }
    h.back(1, HIDDEN.x, 21, o); expect(h.seen(4, o.x, o.z)).toBe(true); h.back(4, HIDDEN.x, 28.5, o); expect(h.seen(1, o.x, o.z)).toBe(false);
  });
  it("one gets from the gallery onto the balcony, up to the window and to the bench, and back", () => {
    const h = dunesHouse(0), w = start(h), at = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r]; go(h, w, 0, ...at(0, 11)); go(h, w, 0, ...at(STAIR.from - 0.12, 11.7)); for (let a = STAIR.from; a < STAIR.to + 0.1; a += 0.1) expect(go(h, w, 0, ...at(a, 11.75), 0.5)).toBe(true);
    for (let a = STAIR.to + 0.2; a < GALLERY.to - 0.05; a += 0.2) expect(go(h, w, 0, ...at(a, 11.2), 0.5)).toBe(true); expect(w.y).toBeCloseTo(HALL.floor, 1);
    expect(go(h, w, 0, ...at(LOOKOUT.turn - 0.02, 12.2), 0.3)).toBe(true); expect(w.y).toBeCloseTo(HALL.floor, 1); for (let i = 0; i < 300; i++) { w.yaw = Math.PI - 0.1; step(h, w, { y: 1 }); } expect(w.y).toBeCloseTo(HALL.floor, 1); expect(Math.hypot(w.x, w.z)).toBeLessThan(HALL.r);
    for (let i = 0; i < 600; i++) { w.yaw = i * 0.02; step(h, w, { y: 1, run: true }); expect(w.y).toBeGreaterThan(HALL.floor - 0.3); } expect(go(h, w, 0, ...at(GALLERY.to - 0.3, 11), 0.5)).toBe(true);
  });
});

describe("the way the measuring button walks in every haven", () => {
  it("goes round without touching anything", () => { for (const [kind, make] of Object.entries(HOUSES)) { const h = make!(0); let worst = 0, at = ""; for (let d = 0; d < 60; d += 0.25) { const p = h.stroll(d), y = h.floor(p.x, p.z, 0), q = { x: p.x, z: p.z }; h.solid(q, y > -90 ? y : 0, () => true); const off = Math.hypot(q.x - p.x, q.z - p.z); if (off > worst) { worst = off; at = `${kind} ${p.x.toFixed(2)},${y.toFixed(2)},${p.z.toFixed(2)}`; } } expect.soft(worst, at).toBeLessThan(0.05); } });
});

describe("every house", () => {
  it("nobody drops off anything: wherever one can walk to from the gate, the next step is never deeper than a stair", () => { for (const [kind, make] of Object.entries(HOUSES)) {
  const h = make!(0), { gate } = h.parts[0].room, S = 0.21, seen = new Set<string>(), todo: [number, number, number][] = [[gate.x, gate.y ?? h.floor(gate.x, gate.z, 0), gate.z]], bad: string[] = [], key = (x: number, y: number, z: number): string => `${Math.round(x / S)},${Math.round(y / 1.2)},${Math.round(z / S)}`; let most = 0;
  while (todo.length && seen.size < 60000) { const [x, y, z] = todo.pop()!; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, p = { x: x + Math.cos(a) * S * 1.05, z: z + Math.sin(a) * S * 1.05 }; h.solid(p, y, () => true); if (Math.hypot(p.x - x, p.z - z) < 0.02) continue; const y2 = h.floor(p.x, p.z, y); if (y2 === -Infinity) continue; if (y - y2 > 0.7) { bad.push(`${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)} -> ${p.x.toFixed(2)},${y2.toFixed(2)},${p.z.toFixed(2)}`); continue; } most = Math.max(most, y2); const q = key(p.x, y2, p.z); if (seen.has(q)) continue; seen.add(q); todo.push([p.x, y2, p.z]); } }
  expect.soft(bad.slice(0, 4), `${kind}: ${bad.length} of ${seen.size}, up to ${most.toFixed(1)} m`).toEqual([]); } }, 90000);
});

describe("rooms that have been laid out one by one", () => {
  it("are the ones the house is built of, and nobody gets the same one twice", () => { for (const [kind, make] of Object.entries(HOUSES)) { let n = 0; for (const _ of layRooms(kind)) n++; const a = make!(1), b = make!(1); if (kind === "whale") /* (That one is laid out while somebody flies: many small steps.) */ expect(n).toBeGreaterThan(10); else expect(n, kind).toBe(a.parts.length); expect(a.parts.map((p) => p.name)).toEqual(b.parts.map((p) => p.name)); for (const [k, p] of a.parts.entries()) expect(p.room, p.name).not.toBe(b.parts[k].room); } });
});
