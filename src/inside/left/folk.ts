// Nobody lives in an abandoned haven. In one of three somebody is there all the same: the one with the mask of green glass, who stands up on the gallery and looks at the light on the sand.
import type { House } from "../house";
import type { Cast, Casting } from "../life";
import { inPassage } from "./hidden";
import { D, HALL } from "./shape";

export function leftFolk(house: House, { dice, add }: Casting): Cast {
  const HI = house.parts.findIndex((p) => p.name === "left-hidden"), a = 252 * D, r = HALL.inner + 0.52, x = Math.sin(a) * r, z = Math.cos(a) * r; add({ part: 0, x, z, y: HALL.floor, yaw: Math.atan2(-6.2 - x, -(-4.6 - z)), does: "stands", at: [-5.4, 3, -4.9] }, { mask: "green", there: dice() < 1 / 3 });
  const [lx, , lz] = inPassage(44 * D, 8.6);
  return { player: -1, guides: [], talkers: null, last: { part: HI, x: lx, z: lz, yaw: 0, does: "stands" }, found: (g) => house.part(g.x, g.z) === HI, near: () => true, leaving: () => false, path: (_, to) => [{ x: to.x, z: to.z }] };
}
