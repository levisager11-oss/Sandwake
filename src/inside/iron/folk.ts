import type { House } from "../house";
import type { Cast, Casting } from "../life";
export function ironFolk(house: Pick<House, "parts" | "part" | "into" | "back" | "opened">, { add }: Casting): Cast {
  const n = add({ part: 0, x: 4.2, z: -6, yaw: 0, does: "stands" }); void house;
  return { player: n, guides: [], talkers: null, last: { part: 0, x: 0, z: 0, yaw: 0, does: "points" }, found: () => false, near: () => false, leaving: () => false, path: (_, to) => [{ x: to.x, z: to.z }] };
}
