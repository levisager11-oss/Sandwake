// Where the whale and the ground meet: the line on its skin at which the sand begins, all round it, found anew as it moves; and how the sand lies heaped against it there. Never a sharp cut: a drift that has blown up against it as
// long as it sleeps, and a torn ring that boils where it breaks through. (The drift is part of the mesh of falling sand, see pours.ts.)
import { hypot } from "../../world/length";
import { frameAt, newFrame, type Body } from "../../world/whale-body";
import { FLUKE, HINGE, lower, MOUTH, trunk, upper } from "../../world/whale-form";
import type { PerLevel } from "../stage";

/** Places round it at which that is asked; and points from its skin out over the sand at each. */
export const STATIONS: PerLevel = [28, 36, 48, 60, 72], ROWS = 6;
const { abs, max, min, PI, sign, sin } = Math, clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export type Ground = (x: number, z: number) => number;
/** One place on that line: where it is, which way out of the body (level), which way along its skin upwards; how much sand lies there (0: none), and how much it boils. */
export interface Place { x: number; y: number; z: number; ox: number; oz: number; tx: number; ty: number; tz: number; high: number; wide: number; much: number; boils: number }
export interface Heap { readonly places: readonly Place[]; /** It goes on from its last place to its first. */ readonly closed: boolean; step(b: Body, dt: number, ground: Ground): void; clear(): void }

export function createHeap(level: number): Heap {
  const N = STATIONS[level], places: Place[] = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, ox: 1, oz: 0, tx: 0, ty: 1, tz: 0, high: 0, wide: 1, much: 0, boils: 0 })), at = new Float64Array(N), f = newFrame(), r = { b: 0, h: 0 }, p = { x: 0, y: 0, z: 0 }; let round: boolean | null = null, grown = 0, turn = 0, quick = 0; const last = { x: NaN, y: 0, z: 0 };
  /** The skin, shut: `a` round it, 0 its ridge. */
  const skin = (s: number, a: number): void => { if (s >= HINGE) trunk(s, a, r); else if (abs(a) <= MOUTH) upper(s, a / MOUTH, r); else lower(s, sign(a) * (1 - (abs(a) - MOUTH) / (PI - MOUTH)), r); };
  const put = (b: Body, s: number, a: number): void => { frameAt(b, s, f); skin(s, a); p.x = f.x + f.ax * r.b + f.ux * r.h; p.y = f.y + f.ay * r.b + f.uy * r.h; p.z = f.z + f.az * r.b + f.uz * r.h; };
  const heap: Heap = {
    places, get closed() { return round === true; },
    clear() { grown = quick = 0; round = null; last.x = NaN; for (const q of places) q.much = 0; },
    step(b, dt, ground) {
      if (!b.there) { heap.clear(); return; } frameAt(b, 34, f); const stands = f.wy > (round ? 0.24 : 0.34);
      if (round !== stands) { round = stands; grown = 0; places.forEach((q, k) => { q.much = 0; at[k] = stands ? 40 : 1.4; }); turn = 0; } grown = min(1, grown + dt * 3.2);
      // (How fast it goes through the sand: so much that boils.)
      const lies = b.lies && !stands, pace = grown > 0 && dt > 0 && last.x === last.x ? hypot(b.at[12] - last.x, b.at[13] - last.y, b.at[14] - last.z) / dt : 0; last.x = b.at[12]; last.y = b.at[13]; last.z = b.at[14]; quick += (min(1, pace / 13) - quick) * min(1, dt * (pace / 13 > quick ? 9 : 1.1));
      // While it lies still a few of them in each picture are enough.
      const still = lies && pace < 0.6 && grown >= 1, n = still ? 5 : N; for (let i = 0; i < n; i++) {
        const k = still ? turn = (turn + 1) % N : i, q = places[k]; let s: number, a: number, found: boolean;
        if (stands) {
          // Round it: along each line from its nose to its tail, where does that go into the sand?
          a = k / N * PI * 2 - PI; s = at[k]; put(b, s, a); let over = p.y - ground(p.x, p.z), step = over > 0 ? 5 : -5, lo = s, hi = s; for (let m = 0; m < 9; m++) { const s1 = clamp(s + step, -1, FLUKE.s); put(b, s1, a); const o1 = p.y - ground(p.x, p.z); if (o1 > 0 !== over > 0) { lo = min(s, s1); hi = max(s, s1); break; } s = s1; over = o1; lo = hi = s; if (s <= -1 || s >= FLUKE.s) break; step *= 1.5; }
          found = hi > lo; for (let m = 0; m < 5 && found; m++) { const mid = (lo + hi) / 2; put(b, mid, a); if (p.y > ground(p.x, p.z)) lo = mid; else hi = mid; } s = at[k] = (lo + hi) / 2; put(b, s, a);
        } else {
          // Along it: down its right side from tail to nose, and up its left; at each place, how far down its flank does the sand begin?
          const half = N / 2, u = (k + 0.5) / half, side = k < half ? 1 : -1, t = k < half ? 1 - u : u - 1; s = -0.8 + 101 * t ** 1.25; let lo = 0, hi = PI; put(b, s, 0.02 * side); const top = p.y > ground(p.x, p.z); put(b, s, 0.96 * PI * side); found = top && p.y < ground(p.x, p.z); if (found) { const had = at[k]; lo = 0.02; hi = 0.96 * PI; for (let m = 0; m < 9; m++) { const mid = m === 0 ? clamp(had - 0.06, 0.05, 2.9) : m === 1 ? clamp(had + 0.06, 0.1, 2.95) : (lo + hi) / 2; if (mid <= lo || mid >= hi) continue; put(b, s, mid * side); if (p.y > ground(p.x, p.z)) lo = mid; else hi = mid; } } at[k] = (lo + hi) / 2; a = at[k] * side; put(b, s, a);
        }
        const { x, y, z } = p; let ox: number, oz: number, tx: number, ty: number, tz: number;
        if (stands) { ox = x - f.x; oz = z - f.z; tx = f.wx; ty = f.wy; tz = f.wz; } else { const e = a > 0 ? 1 : -1; ox = f.ax * e; oz = f.az * e; put(b, s, a - 0.12 * e); tx = p.x - x; ty = p.y - y; tz = p.z - z; }
        const l = hypot(ox, oz) || 1, m = hypot(tx, ty, tz) || 1; q.x = x; q.y = y; q.z = z; q.ox = ox / l; q.oz = oz / l; q.tx = tx / m; q.ty = ty / m; q.tz = tz / m;
        // Uneven, as everything is that the wind has made, or something this large has torn open.
        const wave = 0.5 + 0.5 * sin(k * 1.7 + 0.9 * sin(k * 0.61)), other = 0.5 + 0.5 * sin(k * 0.83 + 2), ends = stands ? 1 : smooth(-1.5, 5, s) * smooth(101, 84, s); q.boils = quick; q.high = (stands ? 1.5 + 2.9 * quick * (0.45 + 0.9 * wave) : 0.22 + 0.50 * wave + 2.6 * quick * (0.4 + 0.8 * other)) * (0.35 + 0.65 * ends); q.wide = stands ? 4.2 + 4.5 * quick * (0.6 + 0.6 * other) : 1.3 + 1.7 * other + 4.0 * quick; q.much = found ? grown * (0.55 + 0.45 * ends) : 0;
      }
    },
  };
  return heap;
}
