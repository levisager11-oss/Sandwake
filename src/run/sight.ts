// What somebody else than the courier has round it: the rocks near by, the sand, and whether it can see from one
// place to another. The world keeps the squares round the last place asked for; if raiders asked there too, those
// would be looked up anew in every step. So each has its own.
import { swellAt } from "../world/swell";
import type { World } from "../core/types";
import type { Nearest } from "../flight/solids";
import { bridgesUnder, bridgeShuts, nearBridge } from "../world/bridges";
import { height, WIND, WIND_SPEED } from "../world/dunes";
import { heapAt, islandsNear, nearBone, nearRock, reach, SIGHT, widest, type Island, type Rock } from "../world/rocks";
import { before, stormWind, type Storm } from "../world/storm";

/** How far round it knows the rocks (m), and after how much way it looks again. */
const FAR = 3600, AGAIN = 500;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export interface Eyes {
  /** Call now and then as it moves on. */
  follow(x: number, z: number): void;
  readonly islands: readonly Island[];
  /** The world it flies through: sand and what is blown against rock, the steady wind and the storm's. */
  readonly world: World;
  readonly nearest: Nearest;
  /** The highest rock right below somebody at this height, or -Infinity: one has to stay over it. */
  under(x: number, y: number, z: number): number;
  /** Whether nothing stands between two places: neither rock nor dune. */
  free(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
}

/** Whether a rock stands in the way of a straight line. */
function shuts(k: Rock, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = ((k.x - ax) * dx + (k.z - az) * dz) / l2, wide = widest(k) + Math.hypot(k.leanX, k.leanZ), off = Math.hypot(ax + dx * t - k.x, az + dz * t - k.z);
  if (off > wide) return false;
  // Only the piece of the line that is over the rock's ground.
  const half = Math.sqrt((wide * wide - off * off) / l2), from = Math.max(0, t - half), to = Math.min(1, t + half);
  if (from >= to) return false;
  const tall = k.top - k.foot;
  for (let i = 0; i < 7; i++) {
    const s = from + (to - from) * (i + 0.5) / 7, y = ay + (by - ay) * s;
    if (y > k.top) continue;
    const u = clamp((y - k.foot) / tall, 0, 1), x = ax + dx * s - k.x - k.leanX * u * u, z = az + dz * s - k.z - k.leanZ * u * u;
    if (Math.hypot(x, z) < reach(k, Math.atan2(z, x), u)) return true;
  }
  return false;
}

export function createEyes(storm: Storm): Eyes {
  let islands: Island[] = [], x0 = Infinity, z0 = Infinity;
  return {
    get islands() { return islands; },
    follow(x, z) { if (!(Math.hypot(x - x0, z - z0) < AGAIN)) { x0 = x; z0 = z; islands = islandsNear(x, z, FAR); } },
    world: {
      ground(x, z) {
        let up = 0;
        for (const is of islands) if (Math.hypot(is.x - x, is.z - z) < is.size + 500) for (const k of is.rocks) up = Math.max(up, heapAt(k, x - k.x, z - k.z));
        return height(x, z) + up + swellAt(x, z);
      },
      wind(x, y, z, t, o) {
        o.x = WIND.x * WIND_SPEED; o.y = 0; o.z = WIND.z * WIND_SPEED;
        stormWind(storm, before(storm, x, y, z, t), x, y, z, t, o);
        return o;
      },
    },
    nearest(x, y, z, out) {
      out.d = SIGHT; out.nx = 0; out.ny = 1; out.nz = 0; out.rock = null;
      for (const is of islands) {
        if (Math.hypot(is.x - x, is.z - z) > is.size * 1.6 + SIGHT + 60) continue;
        for (const k of is.rocks) nearRock(k, x, y, z, out);
        if (is.wreck) for (const b of is.wreck.bones) nearBone(b, x, y, z, out);
      }
      return nearBridge(x, y, z, out);
    },
    under(x, y, z) {
      let top = bridgesUnder(x, y, z);
      for (const is of islands) if (Math.hypot(is.x - x, is.z - z) < is.size * 1.3 + 40) for (const k of is.rocks) if (k.top < y && k.top > top && Math.hypot(k.x - x, k.z - z) < widest(k) + 25) top = k.top;
      return top;
    },
    free(ax, ay, az, bx, by, bz) {
      const dx = bx - ax, dy = by - ay, dz = bz - az, far = Math.hypot(dx, dz), l2 = far * far || 1;
      for (const is of islands) {
        if (is.wreck) continue; // (One sees through its ribs.)
        const t = clamp(((is.x - ax) * dx + (is.z - az) * dz) / l2, 0, 1);
        if (Math.hypot(ax + dx * t - is.x, az + dz * t - is.z) > is.size * 1.6 + 40) continue;
        for (const k of is.rocks) if (shuts(k, ax, ay, az, bx, by, bz)) return false;
      }
      if (bridgeShuts(ax, ay, az, bx, by, bz)) return false;
      const n = clamp(Math.ceil(far / 30), 3, 60);
      for (let i = 1; i < n; i++) { const s = i / n; if (height(ax + dx * s, az + dz * s) > ay + dy * s) return false; }
      return true;
    },
  };
}
