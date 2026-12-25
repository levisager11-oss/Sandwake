// The bridges and pillars that throw their shadows on the ground now: told by whoever builds them, asked for by blockers.ts.
import type { Bridge } from "../../world/bridges";

/** One of them as some hundred balls: x, y, z and radius of each in the world. */
export interface Hung { of: Bridge; balls: Float32Array; x: number; z: number; r: number; low: number; top: number }
const all = new Map<Bridge, Hung>();
export const hung = {
  /** Counts whenever something has come or gone. */
  version: 0,
  get list(): Iterable<Hung> { return all.values(); },
  add(b: Bridge, beads: Float32Array): void {
    const balls = new Float32Array(beads.length); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, low = Infinity, top = -Infinity;
    for (let i = 0; i < beads.length; i += 4) {
      const u = beads[i], v = beads[i + 2], r = beads[i + 3], x = b.x - b.az * u + b.ax * v, z = b.z + b.ax * u + b.az * v, y = beads[i + 1]; balls[i] = x; balls[i + 1] = y; balls[i + 2] = z; balls[i + 3] = r;
      x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); low = Math.min(low, y - r); top = Math.max(top, y + r);
    }
    all.set(b, { of: b, balls, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2, low, top }); hung.version++;
  },
  drop(b: Bridge): void { if (all.delete(b)) hung.version++; },
  clear(): void { all.clear(); hung.version++; },
};
