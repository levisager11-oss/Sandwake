// Where the guest may stand in a house: not in its walls, not in anything in it, and not in its people.
import type { House } from "./house";
import type { Life } from "./life";

interface At { x: number; z: number }
/** Moves `at` out of whatever it is in. Between somebody and a wall there may be no room at all: then one stays where one was (`was`). */
export function keepOut(house: House, life: Life | null, at: At, was: At, y: number, open: (k: number) => boolean): void {
  if (!life) { house.solid(at, y, open); return; }
  for (let n = 0; n < 4; n++) { house.solid(at, y, open); const x = at.x, z = at.z; life.solid(at, y); if (Math.hypot(at.x - x, at.z - z) < 1e-4) return; }
  house.solid(at, y, open); const x = at.x, z = at.z, q = { x, z }; life.solid(q, y); if (Math.hypot(q.x - x, q.z - z) < 0.02) return;
  at.x = was.x; at.z = was.z;
}
