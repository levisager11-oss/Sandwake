// Where the guest may stand in a house: not in its walls, not in anything in it, and not in its people.
import { clears } from "./clearance";
import type { House } from "./house";
import type { Life } from "./life";

interface At { x: number; z: number }
/** Moves `at` out of whatever it is in. Between somebody and a wall there may be no room at all: then one stays where one was (`was`). */
export function keepOut(house: House, life: Life | null, at: At, was: At, y: number, open: (k: number) => boolean): void {
  const solid = (p: At): void => { house.solid(p, y, open); /* (And room for their eyes. Where a wall wants them back at once, the wall is right.) */ for (let n = 0; n < 2 && clears(house, p, y); n++) house.solid(p, y, open); };
  if (!life) { solid(at); return; }
  for (let n = 0; n < 4; n++) { solid(at); const x = at.x, z = at.z; life.solid(at, y); if (Math.hypot(at.x - x, at.z - z) < 1e-4) return; }
  solid(at); const x = at.x, z = at.z, q = { x, z }; life.solid(q, y); if (Math.hypot(q.x - x, q.z - z) < 0.02) return;
  at.x = was.x; at.z = was.z;
}
