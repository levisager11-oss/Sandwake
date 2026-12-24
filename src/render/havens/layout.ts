// The large shape of a haven that has grown: which caves there are, on which floors one lives, where the
// ledges lie before them. Seven ways, so that no two neighbours look alike.
import { caves, type CavePlan, type Floor, type LedgePlan } from "./caves";
import { clamp, type Kit } from "./kit";
import type { Site } from "./site";

export interface Layout {
  scheme: number; left: number; right: number;
  floors: Floor[];
  /** The ledge the bridge leads to, the floor right behind it, other ledges, and everything higher up. */
  ground: Floor; first: Floor; wings: Floor[]; upper: Floor[];
  caves: CavePlan[]; main: CavePlan;
}
/** GREAT: one high cave. PAIR: a large and a small one. GALLERY: long and low, a second one over it. CLEFT: a tall
 * split in the rock. STEPS: ledge over ledge under the open sky. For narrow rocks TOWER: one cave as wide as the rock; and STACK: small
 * ones over one another, to the left and to the right, with ladders between them. */
export const GREAT = 0, PAIR = 1, GALLERY = 2, CLEFT = 3, STEPS = 4, TOWER = 5, STACK = 6;

export function* layout(k: Kit, s: Site): Generator<void, Layout> {
  // Where the wall is far from the table everything is built larger, to be seen from there.
  const large = clamp(s.far / 112, 1, 1.4), left = Math.max(s.left, -52), right = Math.min(s.right, 44), span = right - left, { i, j } = s.haven;
  // Neighbours in the net always differ.
  let scheme = (((i * 2 + j * 3 + Math.floor(i / 5) + Math.floor(j / 5)) % 5) + 5) % 5;
  if (span < 48) scheme = (((i + Math.floor(j / 2)) % 2) + 2) % 2 ? STACK : TOWER; else if (span < 56 && (scheme === PAIR || scheme === GALLERY)) scheme = k.chance(0.5) ? CLEFT : GREAT;
  // Caves end where the rock bends away: past that there would be nothing left to cut into.
  const bends = (x: number, way: number): boolean => [0, 7, 14].some((y) => { const z = s.wall(x, y); return z < s.wall(x - way * 5, y) - 8.5 || z < -20 || s.wall(x + way * 2.5, y) < z - 6; }), end = (from: number, way: number): number => { let x = from; while (Math.abs(x) > 8 && x * way > 0 && bends(x, way)) x -= way; return x; };
  const lo = end(left + 2.5, -1), hi = end(right - 2.5, 1);
  const y0 = k.between(-8.6, -6.2), list: CavePlan[] = [], ledges: LedgePlan[] = [], put = (want: number, at: number): { x0: number; x1: number; mid: number } => { const half = Math.min(want, (hi - lo) / 2), mid = Math.min(hi - half, Math.max(lo + half, at)); return { x0: mid - half, x1: mid + half, mid }; };
  let core: [number, number] = [k.between(-24, -15), k.between(13, 21)], out = k.between(9, 12), wings = true;
  if (scheme === GREAT) {
    const { x0, x1 } = put(Math.min(k.between(28, 37) * large, span / 2 - 4), k.between(-10, -2));
    list.push({ x0, x1, high: k.between(26, 33) * large, crown: k.between(-0.4, 0.4), deep: k.between(18, 21), floors: [{ y: -1.2, back: 1.0 }, { y: k.between(4.6, 6.2), back: k.between(7.6, 9) }, { y: k.between(11, 12.6), back: 14 }] });
  } else if (scheme === PAIR) {
    const flip = k.chance(0.5), big = Math.min(k.between(20, 25), span * 0.30), { x0, x1 } = put(big, flip ? right - big - 4 : left + big + 4), a = flip ? lo : x1 + 4, b = flip ? x0 - 4 : hi;
    list.push({ x0, x1, high: k.between(20, 26) * large, crown: k.between(-0.3, 0.3), deep: 17, floors: [{ y: -1.2, back: 1.0 }, { y: k.between(4.8, 6.2), back: 8.4 }] });
    if (b - a > 13) list.push({ x0: a, x1: b, high: k.between(11, 16), crown: flip ? 0.2 : -0.2, deep: 13, floors: [{ y: k.between(3.5, 9), back: 0.6 }, ...(b - a > 26 ? [{ y: k.between(13, 14.5), back: 7.5 }] : [])] });
    core = [Math.max(left, x0 - 3), Math.min(right, x1 + 3)];
  } else if (scheme === GALLERY) {
    const { x0, x1, mid } = put(Math.min(k.between(37, 44), span / 2 - 3), k.between(-6, 0));
    list.push({ x0, x1, high: k.between(11.5, 14), crown: k.between(-0.5, 0.5), deep: 15, floors: [{ y: -1.2, back: 0.8 }] });
    const h2 = k.between(15, 23), m2 = mid + k.between(-0.45, 0.45) * (x1 - x0 - 2 * h2) * 0.8; list.push({ x0: m2 - h2, x1: m2 + h2, high: k.between(9.5, 13), crown: k.between(-0.3, 0.3), deep: 12, floors: [{ y: k.between(16.5, 18.5), back: 0.4 }] });
    out = k.between(10, 13); core = [left, right]; wings = false;
  } else if (scheme === CLEFT) {
    const half = k.between(10, 13.5), { x0, x1 } = put(half, k.between(-12, -2));
    list.push({ x0, x1, high: k.between(38, 46), crown: k.between(-0.5, 0.5), deep: 24, floors: [{ y: -1.2, back: 0.8 }, { y: 5.6, back: 7 }, { y: 12.2, back: 12.5 }, { y: 18.6, back: 17.5 }] });
    const a = x1 + 5; if (hi - a > 15) list.push({ x0: a, x1: Math.min(hi, a + k.between(15, 22)), high: k.between(8.5, 12), crown: 0, deep: 10, floors: [{ y: k.between(4, 10), back: 0.5 }] });
    out = k.between(10, 13);
  } else if (scheme === STEPS) {
    ledges.push({ x0: left + 3, x1: right - 3, y: -1.2, out: k.between(5.5, 7) }, { x0: left + k.between(5, 9), x1: right - k.between(5, 12), y: k.between(5, 6), out: k.between(0.8, 2) });
    const { x0, x1 } = put(Math.min(k.between(17, 24), span / 2 - 9), k.between(-12, 2)); list.push({ x0, x1, high: k.between(9, 12), crown: k.between(-0.4, 0.4), deep: 11, floors: [{ y: ledges[1].y, back: 2.5 }] });
    out = k.between(13, 15); core = [left, right]; wings = false;
  } else if (scheme === STACK) {
    const n = Math.round(k.between(3, 4)), mid = (lo + hi) / 2, room = (hi - lo) / 2; let y = -1.2, way = k.chance(0.5) ? 1 : -1;
    for (let q = 0; q < n; q++) { const half = Math.min(room, k.between(q ? 5.5 : 7.5, q ? 8.5 : 11)), at = Math.min(hi - half, Math.max(lo + half, mid + way * (q ? k.between(3, 7) : 0))), high = k.between(q ? 6 : 8, q ? 8.5 : 10.5); list.push({ x0: at - half, x1: at + half, high, crown: k.between(-0.4, 0.4), deep: k.between(8, 11), floors: [{ y, back: q ? 0 : 0.8 }] }); y += high + k.between(2.6, 4.2); way = -way; }
    core = [left, right]; wings = false; out = k.between(8, 11);
  } else {
    ledges.push({ x0: left + 2, x1: right - 2, y: -1.2, out: 5 });
    const half = Math.max(7, span / 2 - 4), { x0, x1 } = put(half, (left + right) / 2); list.push({ x0, x1, high: k.between(20, 37), crown: k.between(-0.3, 0.3), deep: 12, floors: [{ y: -1.0, back: -1 }, { y: 5.4, back: 6 }] });
    ledges.pop(); core = [left, right]; wings = false; out = k.between(9, 11);
  }
  // The ledge before it is not one long wall: its ends lie higher or lower and stand out differently.
  const way = k.chance(0.5) ? 1 : -1, wing = (a: number, b: number, up: number): void => { if (b - a > 13) ledges.push({ x0: a, x1: b, y: y0 + up * k.between(2.4, 4.4), out: k.between(4, 7) }); };
  ledges.unshift({ x0: Math.max(left, core[0] - 7), x1: Math.min(right, core[1] + 7), y: y0, out });
  if (wings) { wing(left, Math.max(left, core[0] - 7) + 9, way); wing(Math.min(right, core[1] + 7) - 9, right, -way); }
  const floors = yield* caves(k, s, ledges, list), ground = floors[0], first = floors.find((f) => Math.abs(f.y + 1.1) < 0.2)!, side = floors.filter((f) => f.cave < 0 && f !== ground && f !== first && f.y < first.y);
  return { scheme, left, right, floors, ground, first, wings: side, upper: floors.filter((f) => f !== ground && f !== first && !side.includes(f)), caves: list, main: list[0] };
}
