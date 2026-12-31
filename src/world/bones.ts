// The graveyard of whales: where it lies, the sand that has gathered behind every bone, what stops an aircraft there and what keeps a walker out of the bones, how dark it is in the oldest
// one's skull, and what lies in there. There is exactly one, always at the same place. What it is made of stands in bones-form.ts.
import { heapUp, ROUND } from "./couriers";
import { WIND } from "./dunes";
import { bonesOf, driftsOf, gateOf, MIDDLE, SIZE, tuskOf, WHALES, type Block, type Drift, type Rod, type Sand, type Skeleton } from "./bones-form";
import { HALL, SHAPES } from "./bones-shape";
import { hypot } from "./length";
import { noise } from "./noise";
import type { Heap, Place } from "./places";

const { abs, atan2, cos, max, min, PI, sin } = Math, TAU = PI * 2;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export interface Graveyard {
  skeletons: readonly Skeleton[];
  /** The skull of the oldest, in which one can walk about. */
  skull: Block;
  /** What lies in it, where the light falls in: the bone of an ear, with a whale scratched into it. In the world. */
  mark: { x: number; y: number; z: number; turn: number };
}
export interface BonesPlace extends Place { bones: Graveyard }
export const isBones = (p: Place): p is BonesPlace => p.kind === "bones";
/** Nothing of it lies farther from its middle, its sand included (m); and all but the one on the crest lies as near as this. */
export const REACH = 460, YARD = 300;
/** Whoever comes as near as this to its middle has found it: from then on it stands on the map (m). And whoever stands as near as that to what lies in the skull has found that. */
export const SEEN = 330, BY = 2.6;

/** Sand behind something that stands in the wind: steep where the wind comes from, a long tail where it blows to. */
function drift(d: Drift, n: number): Heap {
  const at = new Float32Array(ROUND * 3), wind = d.way ?? atan2(WIND.z, WIND.x); let swept = 0;
  for (let k = 0; k < ROUND; k++) {
    const a = k / ROUND * TAU, along = cos(a - wind), off = sin(a - wind), far = (1 + 0.13 * noise(cos(a) * 1.7 + n * 7, sin(a) * 1.7, 921)) / hypot(along / (along > 0 ? d.behind : d.before), off / d.wide);
    at[k * 3 + 1] = -d.high; at[k * 3 + 2] = far; swept = max(swept, far);
  }
  return { x: MIDDLE.x + d.x, z: MIDDLE.z + d.z, at, swept };
}

/** How far a place is from a rod (m), less than 0 in it. */
export function fromRod(rod: Rod, x: number, y: number, z: number): number {
  const { at, n } = rod; let least = 1e18, seg = 0, on = 0;
  for (let k = 0; k + 1 < n; k++) {
    const o = k * SIZE, q = o + SIZE, ux = at[q] - at[o], uy = at[q + 1] - at[o + 1], uz = at[q + 2] - at[o + 2], px = x - at[o], py = y - at[o + 1], pz = z - at[o + 2], t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1), dx = px - ux * t, dy = py - uy * t, dz = pz - uz * t, d = dx * dx + dy * dy + dz * dz;
    if (d < least) { least = d; seg = o; on = t; }
  }
  const o = seg, q = o + SIZE, m = (k: number): number => at[o + k] + (at[q + k] - at[o + k]) * on, dx = x - m(0), dy = y - m(1), dz = z - m(2), r = Math.sqrt(least), a = m(6); let b = m(7);
  if (r < 1e-6) return -min(a, b);
  const ux = m(3), uy = m(4), uz = m(5), wide = (dx * ux + dy * uy + dz * uz) / r;
  if (at[o + 8] + at[q + 8] > 0) { const tx = at[q] - at[o], ty = at[q + 1] - at[o + 1], tz = at[q + 2] - at[o + 2]; if (dx * (ty * uz - tz * uy) + dy * (tz * ux - tx * uz) + dz * (tx * uy - ty * ux) > 0) b += m(8); }
  // (Its cut is an oval: so far it is to its edge in this direction.)
  return r - 1 / Math.sqrt(wide * wide / (a * a) + max(0, 1 - wide * wide) / (b * b));
}
/** A place in the world of the graveyard in a bone's own space. */
export const ownOf = (b: Block, x: number, y: number, z: number): [number, number, number] => { const p = x - b.o[0], q = y - b.o[1], r = z - b.o[2]; return [(p * b.x_[0] + q * b.x_[1] + r * b.x_[2]) / b.size[0], (p * b.y_[0] + q * b.y_[1] + r * b.y_[2]) / b.size[1], (p * b.z_[0] + q * b.z_[1] + r * b.z_[2]) / b.size[2]]; };
export const outOf = (b: Block, x: number, y: number, z: number): [number, number, number] => { const p = x * b.size[0], q = y * b.size[1], r = z * b.size[2]; return [b.o[0] + b.x_[0] * p + b.y_[0] * q + b.z_[0] * r, b.o[1] + b.x_[1] * p + b.y_[1] * q + b.z_[1] * r, b.o[2] + b.x_[2] * p + b.y_[2] * q + b.z_[2] * r]; };
export function fromBlock({ o, x_, y_, z_, size, shape }: Block, x: number, y: number, z: number): number {
  // (As `ownOf`, but without its list: this is asked very often.)
  const p = x - o[0], q = y - o[1], r = z - o[2]; return SHAPES[shape].at((p * x_[0] + q * x_[1] + r * x_[2]) / size[0], (p * y_[0] + q * y_[1] + r * y_[2]) / size[1], (p * z_[0] + q * z_[1] + r * z_[2]) / size[2]) * min(size[0], size[1], size[2]);
}

/** From farther off than this only the balls round the bones count, which never promise more room than there is (m). */
const NEAR = 14;
/** How far a place is from all of it. */
export function fromBones(all: readonly Skeleton[], x: number, y: number, z: number): number {
  let least = 1e9;
  for (const s of all) {
    const about = hypot(x - s.x, y - s.y, z - s.z) - s.r;
    if (about >= least) continue;
    if (about > NEAR * 2) { least = about; continue; }
    for (const b of s.blocks) { const d = hypot(x - b.x, y - b.y, z - b.z) - b.r; if (d < least) least = min(least, d > NEAR ? d : fromBlock(b, x, y, z)); }
    for (const r of s.rods) { if (r.part === "rope") continue; const d = hypot(x - r.x, y - r.y, z - r.z) - r.r; if (d < least) least = min(least, d > NEAR ? d : fromRod(r, x, y, z)); }
  }
  return least;
}

/** In small steps. */
export function* raiseBones(ground: Sand): Generator<undefined, BonesPlace> {
  const { x, z } = MIDDLE, heaps: Heap[] = [];
  driftsOf().forEach((d, n) => heaps.push(drift(d, n)));
  yield;
  const mound = (wx: number, wz: number): number => { let up = 0; for (const h of heaps) { const dx = wx - h.x, dz = wz - h.z; if (abs(dx) < h.swept && abs(dz) < h.swept) up = max(up, heapUp(h, dx, dz)); } return up; };
  const sand: Sand = (a, b) => ground(x + a, z + b) + mound(x + a, z + b), skeletons: Skeleton[] = [];
  for (let n = 0; n < WHALES.length; n++) skeletons.push(yield* bonesOf(n, sand));
  skeletons.push(gateOf(sand)); yield; skeletons.push(tuskOf(sand));
  const skull = skeletons[0].blocks.find((b) => b.shape === "skull")!, [mx, , mz] = outOf(skull, 0.3, 0, HALL.z + 3.9);
  const mark = { x: x + mx, y: sand(mx, mz), z: z + mz, turn: WHALES[0].skull!.way + 0.5 };
  /** How deep in the hall a place is, 0 (outside) to 1. */
  const deep = (wx: number, wz: number, y: number): number => { const [p, q, r] = ownOf(skull, wx - x, y - 0, wz - z); return smooth(1.06, 0.72, hypot(p / HALL.a, max(0, q - HALL.y) / HALL.b, (r - HALL.z) / HALL.c)); };
  const inside = (wx: number, wz: number, y?: number): number => hypot(wx - mark.x, wz - mark.z) > 14 ? 0 : deep(wx, wz, (y ?? sand(wx - x, wz - z)) + 1.6);
  return {
    kind: "bones", i: -200000, j: 0, x, z, turn: 0, mirror: false, seed: 0.5, layout: 0, craft: "heron", age: 1, finds: [], heaps, mound, bones: { skeletons, skull, mark },
    solid(at, y) {
      // Knees, hips, chest and head: none of them gets into a bone.
      for (let go = 0; go < 6; go++) {
        let worst = ROOM, up = 0;
        for (const h of BODY) { const d = fromBones(skeletons, at.x - x, y + h, at.z - z); if (d < worst) { worst = d; up = h; } }
        if (worst >= ROOM - 0.004) return;
        const e = 0.12, f = (a: number, b: number): number => fromBones(skeletons, at.x - x + a, y + up, at.z - z + b), du = f(e, 0) - f(-e, 0), dv = f(0, e) - f(0, -e), l = hypot(du, dv);
        if (l < 1e-5) { at.x += 0.05; continue; }
        // (Under something that slopes the way out is longer than the way to it.)
        const go_ = min(0.6, (ROOM - worst) / clamp(l / (2 * e), 0.35, 1) + 0.002); at.x += du / l * go_; at.z += dv / l * go_;
      }
    },
    dark: (wx, wz, y) => 0.56 * inside(wx, wz, y),
    shelter: (wx, wz, y) => 0.85 * inside(wx, wz, y),
    stone: (wx, wy, wz) => fromBones(skeletons, wx - x, wy, wz - z),
  };
}
/** How near one's middle comes to a bone (m), and the heights over the sand at which that is asked. */
const ROOM = 0.42, BODY = [0.42, 0.9, 1.35, 1.75] as const;
