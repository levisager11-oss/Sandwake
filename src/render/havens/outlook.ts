// From where one sees one's own aircraft when one looks out of a window: before the wall and all that hangs out of it. Where a haven has been built across that line of sight (balconies, stairs, houses on stilts, a crane) one looks from beside it, or from higher up.
import type { Kit } from "./kit";
import type { Site } from "./site";

type V = readonly [number, number, number];
/** So far from the table, and so high over it, one looks if nothing is in the way (m). */
export const usual = (far: number): number => Math.max(48, Math.min(far - 14, 66)); export const UP = 10.5;
/** The aircraft: its middle, its wings, its nose, its back (over the middle of the table). */
const AIMS: readonly V[] = [[0, 2, 0], [5.5, 2.4, 0], [-5.5, 2.4, 0], [0, 1.6, -5], [0, 4.5, 0]];
/** Nothing may stand so near before the eyes (m), as far to both sides and up and down as one can turn one's head. */
const CLEAR = 13, ROUND: readonly (readonly [number, number])[] = [[0, 0], [0.3, 0], [-0.3, 0], [0.62, 0], [-0.62, 0], [0.18, 0.24], [-0.18, 0.24], [0.18, -0.2], [-0.18, -0.2]];
/** Other places, the nearest to the usual one first: to the side, higher, nearer to the table (m). */
const ELSE: readonly V[] = (() => { const all: V[] = []; for (const x of [0, 6, -6, 12, -12, 18, -18, 25, -25]) for (const y of [0, 5, 10, 17, -3]) for (const near of [0, 8, 16, 24]) all.push([x, y, near]); const much = ([x, y, n]: V): number => Math.abs(x) + 0.8 * Math.abs(y) + 0.9 * n; return all.sort((a, b) => much(a) - much(b)); })();

/** In the haven's own space. Goes through everything that has been built, a little at a time; most havens are done after the first look. */
export function* outlook(kit: Pick<Kit, "places" | "index" | "big" | "small">, site: Pick<Site, "far" | "deck" | "most">): Generator<void, V> {
  const { far, deck } = site, top: V = [0, deck, far], P = kit.places, I = kit.index, many = kit.big + kit.small; let best: V = [0, deck + UP, far - usual(far)], least = Infinity;
  for (const [x, y, nearer] of ELSE) {
    const e: V = [x, deck + UP + y, far - usual(far) + nearer]; if (far - e[2] < 30 || e[2] < site.most(x, e[1], 4, 4) + 5) continue;
    const yaw = Math.atan2(-e[0], far - e[2]), down = Math.atan2(e[1] - deck - 1.5, Math.hypot(e[0], far - e[2]));
    // The rays: where they go, and which of them have been stopped.
    const to = [...AIMS.map((a): V => [top[0] + a[0], top[1] + a[1], top[2] + a[2]]), ...ROUND.map(([a, b]): V => { const c = Math.cos(b - down); return [e[0] + Math.sin(yaw + a) * c * CLEAR, e[1] + Math.sin(b - down) * CLEAR, e[2] + Math.cos(yaw + a) * c * CLEAR]; })], stopped = to.map(() => false);
    const lo = [0, 1, 2].map((k) => Math.min(e[k], ...to.map((t) => t[k]))), hi = [0, 1, 2].map((k) => Math.max(e[k], ...to.map((t) => t[k])));
    for (let i = 0; i < many; i += 3) {
      if (i % 6000 === 5997) yield; const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2];
      if (ax < lo[0] && P[b] < lo[0] && P[c] < lo[0] || ax > hi[0] && P[b] > hi[0] && P[c] > hi[0] || az < lo[2] && P[b + 2] < lo[2] && P[c + 2] < lo[2] || az > hi[2] && P[b + 2] > hi[2] && P[c + 2] > hi[2] || ay < lo[1] && P[b + 1] < lo[1] && P[c + 1] < lo[1] || ay > hi[1] && P[b + 1] > hi[1] && P[c + 1] > hi[1]) continue;
      const ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az, sx = e[0] - ax, sy = e[1] - ay, sz = e[2] - az, qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux;
      for (let k = 0; k < to.length; k++) {
        if (stopped[k]) continue; const dx = to[k][0] - e[0], dy = to[k][1] - e[1], dz = to[k][2] - e[2], px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-9) continue;
        const u = (sx * px + sy * py + sz * pz) / det, v = (dx * qx + dy * qy + dz * qz) / det, t = (vx * qx + vy * qy + vz * qz) / det; if (u >= 0 && v >= 0 && u + v <= 1 && t > 0 && t < 1) stopped[k] = true;
      }
    }
    yield; const bad = stopped.reduce((n, s, k) => n + (s ? k === 0 ? 4 : k < AIMS.length ? 2 : 1 : 0), 0); if (bad < least) { least = bad; best = e; } if (!bad) break;
  }
  return best;
}
