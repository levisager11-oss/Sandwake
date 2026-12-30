import { describe, expect, it } from "vitest";
import { NEAR } from "../src/inside/clearance";
import { keepOut } from "../src/inside/keep";
import { HOUSES } from "../src/inside/kinds";
import { sightFor } from "../src/walk/eyes";
import { drawn, nearest, places, tooNear } from "./reachable";

/** How far off something has to be not to be cut open in a corner of the picture, on the broadest phone and on one that is held upright; and a little more for a head that sways. */
const LEAST = Math.max(...[2.4, 16 / 9, 0.46].map((a) => { const t = Math.tan(sightFor(a) * Math.PI / 360); return NEAR * Math.hypot(1, t, t * a); })) + 0.004;

describe("room for one's eyes", () => {
  for (const [kind, build] of Object.entries(HOUSES)) for (const variant of kind === "sea" ? [0] : [0, 1, 2]) {
    it("wherever one can go, nobody looks into a wall: " + kind + " " + variant, () => { const all = tooNear(build!(variant), LEAST); expect(all.map((n) => n.part + " / " + n.what + " " + (n.far * 100).toFixed(1) + " cm at " + [n.x, n.y, n.z].map((v) => v.toFixed(2)).join(", "))).toEqual([]); }, 60000);
    it("and all there is to do can still be done: " + kind + " " + variant, () => {
      const house = build!(variant), can = (bare: boolean): { what: string[]; many: number } => { const got = new Set<string>(), o = { x: 0, z: 0 }; let many = 0; house.back(house.tile.part < house.parts.length ? house.tile.part : 0, house.tile.x, house.tile.z, o);
        for (const { x, y, z } of places(house, 0.12, bare)) { many++; if (Math.abs(y + 1 - house.tile.y) < 1.1 && Math.hypot(x - o.x, z - o.z) < 1.0) got.add("tile"); for (let k = 0; k < 12; k++) { const yaw = k * Math.PI / 6, seat = house.spots.seat(x, y, z, yaw); if (seat) got.add("seat " + house.spots.seats.indexOf(seat)); if (house.spots.works(x, y, z, yaw)) got.add("works"); if (house.spots.window(x, y, z, yaw)) got.add("window"); } } return { what: [...got].sort(), many }; };
      const with_ = can(false), without = can(true); expect(with_.what).toEqual(without.what); expect(with_.many).toBeGreaterThan(without.many * 0.97);
    }, 60000);
    it("nor from any seat: " + kind + " " + variant, () => { const house = build!(variant), d = drawn(house); for (const [n, s] of house.spots.seats.entries()) { const { far, id } = nearest(d, ...s.eye); expect(far, "seat " + n + ", " + (id < 0 ? "" : d.names[id])).toBeGreaterThan(LEAST); } });
  }
  it("a small step stays a small step: nobody is flung aside for the sake of their eyes", () => {
    for (const kind of ["canyon", "coast", "iron"] as const) { const house = HOUSES[kind]!(0), p = { x: 0, z: 0 }, q = { x: 0, z: 0 }, open = (): boolean => true; let most = 0; for (const a of places(house, 0.2)) for (let k = 0; k < 8; k++) { const w = k * Math.PI / 4; p.x = q.x = a.x + Math.cos(w) * 0.05; p.z = q.z = a.z + Math.sin(w) * 0.05; keepOut(house, null, p, a, a.y, open); for (let n = 0; n < 3; n++) house.solid(q, a.y, open); /* (How much further than the walls alone would lead one.) */ most = Math.max(most, Math.hypot(p.x - a.x, p.z - a.z) - Math.max(0.05, Math.hypot(q.x - a.x, q.z - a.z))); } expect(most, kind).toBeLessThan(0.15); }
  }, 60000);
});
