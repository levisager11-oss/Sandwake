// A kid of the desert antelopes, a few weeks old, in numbers: where its joints are while it stands, looking along +z, x to its left, y up. Metres. It is as large as arms can hold: some 60 cm at the shoulder,
// and most of that is legs. And the basket in which it travels.

/** Its joints. Those that follow one another bend into each other: rump, breast, neck, head; and in each leg the upper part, the shank and the hoof. */
export const BASKET = 0, RUMP = 1, BREAST = 2, NECK = 3, HEAD = 4, EAR = 5 /* the left one; the right one comes next */, TAIL = 7, LEG = 8, STRAP = 20, LID = 22 /* (both: only there while its eyes are shut) */, JOINTS = 23;
/** Each leg has three joints: the left foreleg, the right one, the left hind leg, the right one. */
export const EACH = 3, LEGS = 4;
type P3 = readonly [number, number, number];
/** Where each of them turns. */
export const AT: Readonly<Record<"rump" | "breast" | "neck" | "head" | "ear" | "tail", P3>> = { rump: [0, 0.49, -0.17], breast: [0, 0.50, 0.08], neck: [0, 0.545, 0.195], head: [0, 0.752, 0.284], ear: [0.037, 0.793, 0.278], tail: [0, 0.545, -0.285] };
/** The left legs: where they are hung in, the knee (behind: the hock), the fetlock, and the tip of the hoof. The right ones are their mirror images. */
export const FORE: readonly [P3, P3, P3, P3] = [[0.062, 0.440, 0.140], [0.056, 0.235, 0.148], [0.052, 0.066, 0.140], [0.052, 0, 0.168]], HIND: readonly [P3, P3, P3, P3] = [[0.064, 0.470, -0.200], [0.058, 0.265, -0.312], [0.052, 0.066, -0.250], [0.052, 0, -0.222]];
export const spot = (leg: number, k: 0 | 1 | 2 | 3): P3 => { const p = (leg < 2 ? FORE : HIND)[k]; return leg % 2 ? [-p[0], p[1], p[2]] : p; };
/** The basket: half as wide and as long as it is at its foot, how high, how much wider at its rim, and how high the straw lies in it. */
export const WIDE = 0.34, LONG = 0.43, HIGH = 0.31, FLARE = 1.17, STRAW = 0.11;
/** How many triangles it may have in all, near by. */
export const MOST = 2200;

export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
