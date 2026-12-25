// Four bays in the foot of the coast's cliffs, each with a village in it that the sea took long ago: the wall draws back in a half circle, a round
// bar of shingle closes the bay off from the open sea, and behind that lies a level floor of sand with creeks in it, which the tide
// covers and lets go of (tide.ts). They always lie in the same four places. The graphics card works all this out once more, see
// render/bays.glsl.ts: change both together.
import { noise } from "./noise";

export interface Bay {
  /** Its middle, and which way it opens to the sea, as an aircraft's heading. */
  x: number; z: number; open: number;
  /** Where the village looks, and whether it lies there as in a mirror. (Its church stands so that the light of the evening, or of the morning, falls through it from end to end.) */
  turn: number; side: 1 | -1;
}
/** From west to east. Found by looking along the whole coast: far from all havens and stacks, where the sun gets in when the water is low. */
export const BAYS: readonly Bay[] = [
  { x: -44805, z: 54800, open: 2.14, turn: 2.95, side: -1 }, { x: 940, z: 50745, open: -3.10, turn: -3.05, side: 1 },
  { x: 25610, z: 55286, open: -1.92, turn: -3.0, side: 1 }, { x: 44200, z: 57462, open: -2.53, turn: 3.1, side: 1 },
];
/** Between these in x the next one is nearer. */
export const HALVES = [-21876, 13256, 34877] as const;
export const bayBy = (x: number): Bay => BAYS[x < HALVES[0] ? 0 : x < HALVES[1] ? 1 : x < HALVES[2] ? 2 : 3];

/** So far from its middle stands the edge of the cliffs, lies the crest of the bar, and washes the open sea round that (m): as it is towards the sea and the land; along the shore it is wider by so much. */
export const ROUND = 244, BAR = 205, SURF = 250, LONG = 1.15;
/** Nothing of a bay changes the coast farther from its middle than this, and nothing of its bar goes farther than that (m). */
export const AWAY = 720, SPIT = 440;
/** How high the bar is: higher than any tide (m). */
export const CREST = 6.5;

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** The larger of two, run into each other over `k`. */
const join = (a: number, b: number, k: number): number => { const d = Math.abs(a - b); return Math.max(a, b) + (d < k ? (k - d) * (k - d) / (4 * k) : 0); };
/** How far from its middle, as if it were as long along the shore as it is wide. */
function around(q: Bay, x: number, z: number): number { const c = Math.cos(q.open), s = Math.sin(q.open), dx = x - q.x, dz = z - q.z; return Math.hypot((c * dx + s * dz) / LONG, c * dz - s * dx); }

/** How far out from the edge of the cliffs a place lies (m) where they would be `out` without the bay; `b`, `c`: the two finer bends they have there. */
export function hollowed(x: number, z: number, out: number, b: number, c: number): number {
  const q = bayBy(x); if (Math.abs(x - q.x) > AWAY || Math.abs(z - q.z) > AWAY) return out;
  const d = around(q, x, z);
  // (Rounded off where the two meet: a sharper corner has another shape in every net that is coarser.)
  return join(out, ROUND - d + 0.25 * b + c - 5 * Math.max(0, d - 350), 130);
}

/** The village's own ground: a low rise, its middle and half as long and as wide as it is level (m); and how much higher it is. */
export const RISE = { x: 1, z: 1, a: 36, b: 29, soft: 24, up: 1.05 } as const;
/** The basin in its square, whose steps lead down into the water: middle, half its inside, how deep the ground goes there. */
export const BASIN = { x: 11, z: -8, a: 2.6, b: 3.5, low: -2.5, /** No sand lies higher than `under` where the flags round it lie, `apron` wide; from there on it may rise by a quarter. */ under: 0.61, apron: 2.5 } as const;
/** A place in the village's own space: x to its right, z to its back. */
export function ownOf(q: Bay, x: number, z: number): [number, number] { const c = Math.cos(q.turn), s = Math.sin(q.turn), dx = x - q.x, dz = z - q.z; return [(c * dx + s * dz) * q.side, c * dz - s * dx]; }

/** How far a place is from the middle of a bay, as its bar sees it, which has been moved about by many storms (m). */
export const wayOut = (q: Bay, x: number, z: number): number => around(q, x, z) + 24 * noise(x / 231, z / 231, 508) + 11 * noise(x / 97, z / 97, 501) + 3 * noise(x / 31, z / 31, 502);
/** The bay on whose floor a place lies, or null: within the crest of its bar it has its own water. */
export function bayAt(x: number, z: number): Bay | null { const q = bayBy(x); return Math.abs(x - q.x) < BAR * LONG + 40 && Math.abs(z - q.z) < BAR * LONG + 40 && wayOut(q, x, z) < BAR ? q : null; }
/** How far from the open sea a place on the outer side of the bar lies (m), less than 0 in the sea. The bar runs into the foot of the cliffs in long curves. `out`: how far out from the edge of the cliffs it is. */
export const ashore = (far: number, out: number): number => join(SURF - far, Math.min(68 - out, 40) - 0.7 * Math.max(0, far - 330), 120);

/** Height of the floor of a bay and of its bar, `far` as `wayOut` tells it. Below 0 in the open sea. */
export function bedAt(q: Bay, x: number, z: number, far: number, out: number): number {
  const top = CREST + 0.9 * noise(x / 83, z / 83, 503);
  if (far > BAR) return top - (top + 2) * (1 - smooth(-14, SURF - BAR, ashore(far, out)));
  const [u, v] = ownOf(q, x, z), e = Math.hypot(Math.max(0, Math.abs(u - RISE.x) - RISE.a), Math.max(0, Math.abs(v - RISE.z) - RISE.b)), rise = 1 - smooth(0, RISE.soft, e);
  // Sand that the water has laid down in low banks, and creeks between them in which it goes: some of it always stays in those.
  let h = -0.45 + 0.60 * noise(x / 74, z / 74, 504) * (1 - 0.55 * rise) + 0.17 * noise(x / 16, z / 16, 505) + RISE.up * rise;
  const way = Math.abs(noise((x + 19 * noise(x / 57, z / 57, 507)) / 139, (z + 19 * noise(x / 57 + 5.2, z / 57, 507)) / 139, 506));
  h -= 1.35 * (1 - smooth(0.015, 0.115, way)) * (1 - rise);
  h += (top - h) * smooth(BAR - 62, BAR, far);
  // The basin has been dug down to where there is water at any tide. (Wider than it is: its slopes lie under the flags round it, or the net of the ground would look into it.)
  const du = Math.max(0, Math.abs(u - BASIN.x) - BASIN.a), dv = Math.max(0, Math.abs(v - BASIN.z) - BASIN.b), b = Math.hypot(du, dv);
  h = Math.min(h, BASIN.under + 0.25 * Math.max(0, du - BASIN.apron, dv - BASIN.apron));
  return b < 1.5 ? h + (BASIN.low - h) * (1 - smooth(0.9, 1.5, b)) : h;
}
