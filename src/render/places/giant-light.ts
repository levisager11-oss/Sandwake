// What the shafts of light have to know of the giant (see shafts.ts).
import { isGiant, type GiantPlace } from "../../world/giant";
import { CABIN, DECK, WALL, within } from "../../world/giant-form";
import type { Half } from "../../world/giant-ground";
import type { Lit } from "./shafts";

export const giantLit: Lit<GiantPlace> = {
  is: isGiant,
  hull: (p, z) => z > (p.giant.bow.o[2] + p.giant.stern.o[2]) / 2 ? p.giant.stern : p.giant.bow,
  outside: (h, s) => Math.max(0, h.stern ? h.s0 - s : s - h.s0),
  // Until it meets the floor or a wall.
  ends(p: GiantPlace, h: Half, s: number, x: number, y: number) {
    if (within(s, x, y).out > 0.97 || y < DECK || (!h.stern && (Math.abs(s - WALL) < 0.2 || s < CABIN))) return true;
    if (!h.stern) return false;
    const d = s - h.s0, X = h.a[0] * d + h.x[0] * x + h.y[0] * y, Y = h.o[1] + h.a[1] * d + h.x[1] * x + h.y[1] * y, Z = h.a[2] * d + h.x[2] * x + h.y[2] * y;
    return p.giant.ground()[1].floor.read(h.s0 + X * h.way[0] + Z * h.way[1], X * h.way[1] - Z * h.way[0]) > Y;
  },
};
