// The ground plan of a haven that has grown: ledges before the wall and great caves cut into it, floor
// over floor, under a vault. Houses, stairs and everything else are put onto these floors.
import { clamp, Kit, mix, RAW, ROCK, smooth, SAND } from "./kit";
import type { Depth } from "./pieces";
import type { Site } from "./site";

/** A cave: from x0 to x1, its vault `high` over its first floor; the floors in it (heights) and how far
 * behind the face of the rock each of them begins; how far back its end wall is. */
export interface CavePlan { x0: number; x1: number; high: number; floors: { y: number; back: number }[]; deep: number; crown: number }
export interface LedgePlan { x0: number; x1: number; y: number; out: number }
/** A floor to put things on. */
export interface Floor {
  y: number; x0: number; x1: number;
  /** Its outer edge and what is behind it. */
  edge(x: number): number; rear(x: number): number;
  /** Height up to which there is something behind it, and how high the vault is over a place. */
  top(x: number): number; roof(x: number, z: number): number;
  height(x: number, z: number): number;
  /** The wall below its edge, if it is a ledge. */
  wall?: Depth;
  cave: number;
}

/** A line across the front: a value at every metre, read smoothly. */
export function lineOf(x0: number, x1: number, f: (x: number) => number): (x: number) => number {
  const n = Math.ceil(x1 - x0) + 3, v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = f(x0 - 1 + i);
  return (x) => { const u = clamp(x - x0 + 1, 0, n - 1.001), i = Math.floor(u), t = u - i, s = t * t * (3 - 2 * t); return v[i] + (v[i + 1] - v[i]) * s; };
}

/** A cave whose floor lies higher than this over the ledge before it (m) begins right at the face of the rock,
 * and the rock under it stays as it is. */
const STEP_UP = 7.6;

/** Sand that has run in: how high it lies at a place, or far below everything. */
export type Drift = (x: number, z: number) => number;

export function* caves(k: Kit, s: Site, ledges: LedgePlan[], list: CavePlan[]): Generator<void, Floor[]> {
  const out: Floor[] = [], face = lineOf(s.left - 14, s.right + 14, (x) => { let sum = 0; for (let i = -3; i <= 3; i++) sum += s.most(x + i * 2.2, 3, 2.2, 7) * (4 - Math.abs(i)); return sum / 16; });
  const step = k.fine > 1 ? 1.5 : k.fine > 0 ? 2.3 : 3.2, walls: { l: LedgePlan; wall: Depth }[] = [];

  // --- Ledges: built out from the foot of the wall, or a worn shoulder of the rock itself.
  for (const [n, l] of ledges.entries()) {
    const ends = (x: number): number => Math.max(smooth(l.x0 + 6, l.x0, x), smooth(l.x1 - 6, l.x1, x));
    const edge = lineOf(l.x0, l.x1, (x) => mix(Math.max(face(x) + l.out + 2.6 * k.uneven(x, n * 9, 17, 21) + 1.1 * k.uneven(x, n * 9, 6, 22), s.wall(x, l.y) + 1.4), s.wall(x, l.y) - 0.6, ends(x)));
    const height = (x: number, z: number): number => l.y + 0.10 * k.uneven(x, z, 6, 23) + 0.04 * k.uneven(x, z, 1.7, 24);
    let low = l.y - 3; for (let x = l.x0; x <= l.x1; x += 3) low = Math.min(low, s.sand(x, edge(x) + 2), s.sand(x, edge(x) + 6));
    const down = low - 2.5, lean = 0.10 + 0.05 * k.roll();
    // Its wall: rough, with buttresses that run down into the sand.
    k.use(ROCK, RAW, 0.42);
    const wall: Depth = (x, y) => { 
      // It bulges and draws in like the rock it is made of, with soft beds that have weathered back.
      const q = l.y - y, on = smooth(0, 3.5, q), e = ends(x), bed = 0.5 + 0.5 * Math.sin(q * 1.25 + 2.2 * k.uneven(x, n, 21, 25) + n);
      return mix(edge(x) + q * lean + on * (2.1 * k.uneven(x, y * 0.35, 9.5, 28) - 0.55 * bed * bed + 0.7 * k.uneven(x, y, 4.2, 26)) + 0.16 * k.uneven(x, y, 1.5, 27), Math.max(s.wall(x, y), s.wall(x, l.y) - q * 0.2) - 1.3, e);
    };
    const nu = Math.round((l.x1 - l.x0) / step), nv = Math.min(16, Math.max(2, Math.round((l.y - down) / 2.4)));
    k.sheet(nu, nv, (u, v, p) => { p.x = mix(l.x0, l.x1, u); p.y = mix(down, l.y, v); p.z = wall(p.x, p.y); p.a = 9; p.b = p.y - s.sand(p.x, p.z + 1); p.open = 0.88; });
    yield;
    walls.push({ l, wall });
    k.built.push((x, y, z) => x > l.x0 && x < l.x1 && z < wall(x, Math.max(y, down)) - 1);
    const inside = (x: number): CavePlan | undefined => list.find((c) => x > c.x0 && x < c.x1 && c.floors[0].y - l.y < STEP_UP && c.floors[0].y >= l.y - 0.5), rear = lineOf(l.x0, l.x1, (x) => s.wall(x, l.y + 1) - 0.8);
    /** A higher ledge that stands on this one. */
    const over = (x: number): Depth | undefined => walls.find((w) => w.l.y > l.y + 1 && x > w.l.x0 + 1 && x < w.l.x1 - 1)?.wall;
    const floor: Floor = { y: l.y, x0: l.x0 + 1.5, x1: l.x1 - 1.5, edge, rear: (x) => { const c = inside(x), o = over(x), z = c && backs.has(c) ? backs.get(c)!(x) : rear(x); return o ? Math.max(z, o(x, l.y + 0.5)) : z; }, wall, top: (x) => inside(x)?.floors[0].y ?? l.y + 30, roof: () => 1e3, height, cave: -1 };
    out.push(floor);
  }

  // --- Caves.
  for (const [n, c] of list.entries()) {
    const mid = (c.x0 + c.x1) / 2, half = (c.x1 - c.x0) / 2, first = c.floors[0].y, END = Math.min(half * 0.55, 3.5 + c.deep * 0.35);
    /** 0 in the cave, 1 at its two ends, where every wall comes forward to the face of the rock. */
    const ends = (x: number): number => Math.max(smooth(c.x0 + END, c.x0, x), smooth(c.x1 - END, c.x1, x));
    // The brow: highest a little off the middle, uneven, coming down to the floor at both ends.
    const brow = lineOf(c.x0, c.x1, (x) => { const t = clamp((x - mid - c.crown * half) / (half * (x > mid + c.crown * half ? 1 - c.crown : 1 + c.crown)), -1, 1); return first + (c.high + 1.1 * k.uneven(x, n * 31, 7, 31) + 0.6 * k.uneven(x, n * 31, 3, 32)) * Math.max(0.02, 1 - Math.abs(t) ** 2.6) ** 0.62; });
    k.cut.push((x, y) => x > c.x0 - 0.5 && x < c.x1 + 0.5 && y > first - 9 && y < brow(x) + 0.8);
    const lip = (x: number, y: number): number => s.wall(x, y) + 0.34, under = out.find((f) => f.cave < 0 && f.x0 < mid && f.x1 > mid && first - f.y < STEP_UP && f.y < first - 0.3), loft = !out.some((f) => f.cave < 0 && f.x0 < mid && f.x1 > mid && first - f.y < STEP_UP);
    const levels = c.floors.map((f, i) => {
      const at = lineOf(c.x0, c.x1, (x) => face(x) - f.back + 1.3 * k.uneven(x, i * 13 + n, 12, 33) + 0.7 * k.uneven(x, i * 13 + n, 5, 34));
      return { ...f, at };
    }), end = lineOf(c.x0, c.x1, (x) => face(x) - c.deep + 1.6 * k.uneven(x, 77 + n, 10, 35));
    /** The wall behind floor i, up to the next one; behind the last one, the end of the cave. */
    const behind = (i: number): Depth => { const line = i + 1 < levels.length ? levels[i + 1].at : end; return (x, y) => mix(line(x) - 0.05 * (y - levels[i].y) + 0.34 * k.uneven(x, y, 3.8, 36) + 0.13 * k.uneven(x, y, 1.4, 37), lip(x, y), ends(x)); };
    // Columns of the cave, closer towards its ends, where everything bends. The lid has to use the same ones.
    const nu = Math.max(10, Math.round((c.x1 - c.x0) / step) + 3), col = (u: number): number => { const t = Math.round(u * nu) / nu; return mix(c.x0, c.x1, mix(t, (1 - Math.cos(t * Math.PI)) / 2, 0.8)); };
    const back = (x: number): number => { const l = levels[levels.length - 1].y, b = brow(x); return b < l ? b : mix(l, b, 0.62); };
    levels.forEach((l, i) => {
      const wall = behind(i), last = i + 1 === levels.length, dark = 0.5 + 0.12 * (levels.length - i), up = (x: number): number => Math.min(last ? back(x) : levels[i + 1].y, brow(x));
      k.use(ROCK, 0, 0.5);
      k.sheet(nu, Math.max(2, Math.round((last ? c.high * 0.6 : levels[i + 1].y - l.y) / 2)), (u, v, p) => { p.x = col(u); const y0 = Math.min(l.y, brow(p.x)); p.y = mix(y0, Math.max(y0 + 0.02, up(p.x)), v); p.z = wall(p.x, p.y); p.a = 9; p.b = p.y - l.y; p.c = last ? 0.30 * v : 0; p.open = dark * (0.55 + 0.45 * smooth(0, 3, p.y - l.y)); });
      // Its floor, from its edge to the wall behind it. The first one begins at the face of the rock.
      const edge = (x: number): number => i === 0 ? loft ? lip(x, l.y) : mix(l.at(x), lip(x, l.y), ends(x)) : behind(i - 1)(x, l.y), height = (x: number, z: number): number => Math.min(l.y + 0.09 * k.uneven(x, z, 6, 23) + 0.04 * k.uneven(x, z, 1.7, 24), brow(x) + 0.05);
      k.sheet(nu, 3, (u, v, p) => { p.x = col(u); p.z = mix(edge(p.x), wall(p.x, l.y) - 0.2, v); p.y = height(p.x, p.z); p.a = 9; p.b = 0.3 + 0.7 * Math.sin(v * Math.PI); p.open = mix(0.95, dark, 0.3 + 0.7 * v); });
      out.push({ y: l.y, x0: c.x0 + END * 0.7, x1: c.x1 - END * 0.7, edge, rear: (x) => wall(x, l.y + 1), top: (x) => up(x), roof: (x, z) => { const z0 = wall(x, up(x)), z1 = lip(x, brow(x)), t = clamp((z - z0) / Math.max(0.5, z1 - z0), 0, 1); return mix(back(x), brow(x), Math.sin(t * Math.PI / 2)); }, height, cave: n });
    });
    yield;
    // What is below the first floor of a cave that begins behind the ledge before it.
    if (!loft) backs.set(c, (x) => mix(levels[0].at(x), lip(x, first), ends(x)));
    if (under) {
      k.use(ROCK, 0, 0.5);
      k.sheet(nu, Math.max(2, Math.round((first - under.y) / 2)), (u, v, p) => { p.x = col(u); p.y = mix(under.y - 0.2, first, v); p.z = mix(levels[0].at(p.x) + 0.05 * (first - p.y) + 0.3 * k.uneven(p.x, p.y, 3.8, 36), s.wall(p.x, p.y) + 0.34, ends(p.x)); p.a = 9; p.b = p.y - under.y; p.open = 0.75; });
      k.hole(nu, 3, (u, v, p) => { p.x = col(u); p.y = mix(under.y, first + 0.1, v); p.z = s.lid(p.x, p.y, Math.min(p.x - c.x0, c.x1 - p.x)); });
      // The ledge runs on to the foot of that wall.
    }
    // The vault, black with old smoke at the back, and its brow, worn round, that runs back into the wall.
    const wall = behind(levels.length - 1), zb = (x: number): number => wall(x, Math.min(back(x), brow(x)));
    k.use(ROCK, 0, 0.5);
    k.sheet(nu, 8, (u, v, p) => {
      const x = col(u), t = Math.min(1, v / 0.8), b = brow(x), y0 = Math.min(back(x), b);
      p.x = x; p.y = mix(y0, b, Math.sin(t * Math.PI / 2)) + 0.5 * k.uneven(x, t * 14, 4.5, 38) * Math.sin(t * Math.PI); p.z = mix(zb(x), lip(x, b), t);
      // (Outwards from the edge, whichever way that runs.)
      if (v > 0.8) { const o = (v - 0.8) * 5, slope = (brow(x + 0.4) - brow(x - 0.4)) / 0.8, q = Math.hypot(slope, 1); p.x = x - o * 1.6 * slope / q; p.y = b + o * 1.6 / q; p.z = mix(lip(x, b), s.wall(p.x, p.y) - 0.7, o * o); }
      p.a = 9; p.b = 5; p.c = 0.62 * (1 - t) ** 1.3 * (0.7 + 0.5 * k.uneven(x, t * 9, 6, 39)); p.open = 0.30 + 0.42 * t;
    });
    k.hole(nu, Math.round(c.high / 1.6), (u, v, p) => { p.x = col(u); p.y = mix(first, brow(p.x) + 0.05, v); p.z = s.lid(p.x, p.y, Math.min(p.x - c.x0, c.x1 - p.x, (1 - v) * (brow(p.x) - first))); });
    yield;
  }
  // The floors of the ledges last: now it is known where the walls behind them stand.
  for (const f of out) if (f.cave < 0) {
    k.use(ROCK, 0, 0.5);
    k.sheet(Math.round((f.x1 - f.x0 + 3) / step), 4, (u, v, p) => { p.x = mix(f.x0 - 1.5, f.x1 + 1.5, u); p.z = mix(f.edge(p.x), f.rear(p.x) - 0.3, v); p.y = f.height(p.x, p.z); p.a = 9; p.b = 0.3 + 0.7 * Math.sin(v * Math.PI); p.open = 0.95 - 0.3 * smooth(0.6, 1, v); });
    yield;
  }
  backs.clear();
  return out;
}
/** Where the wall under a cave stands, as long as its ledge needs to know. */
const backs = new Map<CavePlan, (x: number) => number>();

/** Sand that has blown in and lies on floors and before walls. `at` is its height; it is drawn where it lies
 * higher than `ground`. */
export function drift(k: Kit, x0: number, x1: number, z0: (x: number) => number, z1: (x: number) => number, at: Drift): void {
  k.use(SAND, 0, 0.5);
  k.sheet(Math.max(3, Math.round((x1 - x0) / (k.fine > 1 ? 1.3 : 2))), k.fine > 1 ? 12 : 8, (u, v, p) => { p.x = mix(x0, x1, u); p.z = mix(z1(p.x), z0(p.x), v); p.y = at(p.x, p.z); p.a = 9; p.b = 9; p.open = 0.9; });
}
