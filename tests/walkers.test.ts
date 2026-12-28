import { describe, expect, it } from "vitest";
import { dunesHouse } from "../src/inside/dunes/house";
import { keepOut } from "../src/inside/keep";
import { newLife } from "../src/inside/life";

const DT = 1 / 60, FAST = 2.4;
/** Somebody who walks straight on for a while, then turns; as in stay.ts: house, people, house. */
function wander(kind: number, seed: number, seconds: number, people: boolean, from: "hall" | "gallery" | "loft" = "hall"): { jump: number; where: string; /** The longest time that somebody was nearer than 66 cm (behind the back of one who sits) (pictures). */ inside: number; rooms: Set<number> } {
  const h = dunesHouse(kind), life = people ? newLife(h, seed, 12) : null, w = { x: 0, z: 9.5, y: 0 }, rooms = new Set<number>(), q = { x: 0, z: 0 }; if (from === "gallery") { w.x = 0; w.z = -11; w.y = 5.2; } else if (from === "loft") { h.back(1, 2.2, 21, q); w.x = q.x; w.z = q.z; } let s = seed * 7919 + 13; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; let yaw = 0, left = 0, jump = 0, where = "", inside = 0, run = 0;
  for (let t = 0; t < seconds; t += DT) {
    // (Half of the time they head for a door, on whichever side of it they are.)
    if ((left -= DT) < 0) { left = 0.6 + 2.2 * dice(); yaw = dice() * 6.283; if (dice() < 0.6) { const j = 1 + Math.floor(dice() * 3), k = h.part(w.x, w.z); if (k === 1 && dice() < 0.6) h.back(1, 2.2, 25, q); else if (k === 4) h.back(1, 2.2, 20.6, q); else h.back(k === 0 ? j : k, (dice() - 0.5) * 2.2, k === 0 ? 14.8 : 11, q); yaw = Math.atan2(q.x - w.x, -(q.z - w.z)); left = 3.5; } }
    const px = w.x, pz = w.z; w.x += Math.sin(yaw) * FAST * DT; w.z -= Math.cos(yaw) * FAST * DT; keepOut(h, life, w, { x: px, z: pz }, w.y, () => true); const f = h.floor(w.x, w.z, w.y); if (f > -Infinity) w.y = f;
    const d = Math.hypot(w.x - px, w.z - pz); if (d > jump) { jump = d; h.into(h.part(w.x, w.z), w.x, w.z, q); where = `${h.parts[h.part(w.x, w.z)].name} from ${px.toFixed(2)},${pz.toFixed(2)} to ${w.x.toFixed(2)},${w.z.toFixed(2)} (there ${q.x.toFixed(2)},${q.z.toFixed(2)}) y ${w.y.toFixed(2)}`; }
    rooms.add(h.part(w.x, w.z)); if (life) { let near = false; life.step(DT, { ...w, yaw, pace: FAST }); if (t > 1) for (const p of life.people) if (p && p.does !== "sleeps" && Math.abs(p.y - w.y) < 1) if (Math.hypot(p.x - w.x, p.z - w.z) < 0.66) near = true; run = near ? run + 1 : 0; inside = Math.max(inside, run); }
  }
  return { jump, where, inside, rooms };
}
describe("walking about in a house", () => {
  it("never throws one to the side: at no corner, door or stair", () => {
    const rooms = new Set<number>(); for (const kind of [0, 1, 2]) for (let seed = 1; seed <= 14; seed++) { const r = wander(kind, seed, 120, false); r.rooms.forEach((k) => rooms.add(k)); expect(r.jump, `house ${kind}, walker ${seed}: ${r.where}`).toBeLessThan(0.11); }
    expect(rooms.size).toBeGreaterThan(3);
  });
  it("nor up on the gallery, on the stair, or on the way to the hidden room", () => { const rooms = new Set<number>(); for (const kind of [0, 1, 2]) for (const from of ["gallery", "loft"] as const) for (let seed = 1; seed <= 8; seed++) { const r = wander(kind, seed, 90, false, from); r.rooms.forEach((k) => rooms.add(k)); expect(r.jump, `house ${kind}, ${from}, walker ${seed}: ${r.where}`).toBeLessThan(0.11); } expect(rooms.has(4)).toBe(true); });
  it("nobody gets into people: an arm's length stays between them, but for a blink", () => { for (const kind of [0, 1, 2]) for (let seed = 1; seed <= 6; seed++) { const r = wander(kind, seed, 90, true); expect(r.inside, `house ${kind}, walker ${seed}`).toBeLessThan(3); } });
});
