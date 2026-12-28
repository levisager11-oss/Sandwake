// The stair in the sand beside Varrak, the first haven everybody reaches. It has always been there, at the foot of the great dune on
// which that haven stands: a low ring of very old squared stone, half drowned, and in it a slab that lies in its frame like a cellar
// door, with six empty places as large as a tile. Whoever has found the six finds the slab aside, and steps that go down under the haven.
//
// All of it in its own space, like the couriers: x to the right, z to the back. One comes from +z and goes down towards -z, which is
// where Varrak stands. Heights count from the sand in the middle of the ring.
import { TILE } from "../inside/tiles";
import type { Under } from "../inside/kinds";
import { heading, heap, heapUp, out } from "./couriers";
import { noise, rand2 } from "./noise";
import type { Heap, Place } from "./places";

const { abs, cos, hypot, max, min, sin } = Math;
/** Where it lies (tests/stair.test.ts asks the world whether the ground there is still level and free), and where one looks who goes down. */
export const SPOT = { x: -16999, z: -13247, turn: 4.887 } as const;
/** Nothing of it lies farther from its middle, its sand included (m). */
export const REACH = 12;
/** The slab: half as wide, how long, how thick, how it leans (30 degrees), and where its middle lies while it covers the opening and once it has slid aside. */
export const SLAB = { half: 1.30, long: 3.40, thick: 0.24, up: 0.5, over: Math.sqrt(0.75), shut: 1.30, open: -1.42 } as const;
/** The frame it slides in: the edge on which its foot stands, how high; from there it rises to the wall behind. The outer walls, and the two bays between them. */
export const FRAME = { foot: 0.75, high: 0.32, back: 0.75 - 3.40 * Math.sqrt(0.75), left: -2.95, right: 2.75, front: 1.17, rear: -2.69, top: 2.18, bay: [-2.55, -0.35], hole: [0.25, 2.35] } as const;
/** How high the upper edge of the frame is over the way in. */
export const railAt = (z: number): number => FRAME.high + (FRAME.foot - z) * SLAB.up / SLAB.over;
/** The steps: how high and how deep each is, as those they lead to (inside/sea/stair.ts); and how tall the way down is over their edges. */
export const STEP = { rise: 0.19, run: 0.365, tall: 2.45 } as const;
/** The six places on the slab: across it, and up along it; the picture stands upright for whoever stands before it. */
export const PLACES: readonly { u: number; t: number }[] = Array.from({ length: 6 }, (_, k) => ({ u: (k % 3 - 1) * 0.46, t: k < 3 ? 2.17 : 1.71 }));
/** Half the side of one (a tile and a little room), how deep it is, and how wide and high the worn rim round it. */
export const HOLLOW = { half: TILE.side / 2 + 0.006, deep: 0.050, rim: 0.056, high: 0.024 } as const;
/** From the slab's own space (across it, up along it, out of it) into that of the place. */
export const onSlab = (open: boolean, u: number, t: number, n: number): [number, number, number] => [(open ? SLAB.open : SLAB.shut) + u + (open ? 0.014 * (t - 1.7) : 0), FRAME.high + t * SLAB.up + n * SLAB.over, FRAME.foot - t * SLAB.over + n * SLAB.up];
/** Where one stands to go down, and comes out again. */
export const DOOR = { x: 1.30, z: 2.35 } as const;

/** A squared stone: its middle, half its size along its own x, y and z, how it is turned, how far it leans to its right and to its back (radians), how round its edges have become (m), and its dice. */
export interface Stone { x: number; y: number; z: number; a: number; h: number; b: number; turn: number; lean: number; tip: number; round: number; dice: number; /** What it is. */ of: "ring" | "standing" | "lying" | "frame" | "rail" | "flag" | "rubble" }
/** The ring: how far out, and the seven places at which a stone once stood upright: how high it is now, and how it leans. One of them has fallen, of two only the stump is left. */
export const RING = 5.15;
const STOOD = [[2.34, 0.05, -0.04], [0, 0, 0], [0.42, 0.10, 0.06], [2.02, -0.07, 0.05], [2.62, 0.03, -0.06], [0.30, -0.05, 0.12], [1.72, -0.06, 0.03]] as const, SEVENTH = Math.PI * 2 / 7, /** Its gap lies before the way in, so that nothing stands before whoever comes up (radians). */ GAP = Math.asin(DOOR.x / RING);

/** All of its stones but the slab. `sand`: how high the open sand lies there. */
export function stonesOf(sand: (x: number, z: number) => number): Stone[] {
  const all: Stone[] = [], d = (a: number, b: number): number => rand2(a, b, 781), add = (of: Stone["of"], x: number, y: number, z: number, a: number, h: number, b: number, turn: number, lean = 0, tip = 0, round = 0.07): void => { all.push({ of, x, y, z, a, h, b, turn, lean, tip, round, dice: d(all.length, 9) }); };
  STOOD.forEach(([tall, lean, tip], k) => {
    const a = GAP + (k + 0.5) * SEVENTH, x = sin(a) * RING, z = cos(a) * RING, up = sand(x, z);
    // (Upright they stand with their broad side to the middle, a metre deep in the sand.)
    if (tall) add("standing", x, up + tall / 2 - 0.5, z, 0.36 + 0.07 * d(k, 1), tall / 2 + 0.5, 0.25 + 0.04 * d(k, 2), -a, lean, tip, 0.085);
    // Between one and the next the low ones, where they have not gone under. In front the ring is open.
    if (k < 6) for (let q = 0; q < 4; q++) {
      // (Whole stretches of it have sunk, others hardly at all.)
      const b = a + (q + 0.98) * SEVENTH / 4.9 + 0.02 * (d(k, 20 + q) - 0.5), r = RING + 0.16 * (d(k, 30 + q) - 0.5), px = sin(b) * r, pz = cos(b) * r, over = 0.27 + 0.25 * noise(b * 1.9 + 0.7, 4.4, 788) + 0.13 * (d(k, 40 + q) - 0.5);
      if (over < 0.05 || k === 1 && (q === 1 || q === 2)) continue;
      add("ring", px, sand(px, pz) + over - 0.40, pz, 0.42 + 0.05 * d(k, 50 + q), 0.40, 0.25 + 0.05 * d(k, 60 + q), -b + 0.12 * (d(k, 70 + q) - 0.5), 0.10 * (d(k, 80 + q) - 0.5), 0.14 * (d(k, 90 + q) - 0.5), 0.06 + 0.03 * d(k, 95 + q));
    }
  });
  // The one that has fallen: outwards, across the ring, its foot still in its place.
  { const a = GAP + 1.5 * SEVENTH, r = RING + 1.12, x = sin(a) * r, z = cos(a) * r; add("lying", x, sand(x, z) + 0.11, z, 0.39, 1.30, 0.27, -a + 0.22, 0, 1.52, 0.085); }
  // The frame. Its wall behind, three rows of it.
  const { left, right, rear, back, foot, high, front, top } = FRAME, long = right - left;
  for (let j = 0; j < 3; j++) {
    const many = j === 1 ? 5 : 4, h = 0.36, y = top - h - j * 2 * h; let x = left;
    for (let k = 0; k < many; k++) { const w = long / many * (1 + 0.24 * (k < many - 1 ? d(j * 7 + k, 101) - 0.5 : 0)), wide = k === many - 1 ? right - x : w; add("frame", x + wide / 2, y - 0.012 * d(k, 102 + j), (rear + back) / 2 + 0.02 * (d(k, 103 + j) - 0.5), wide / 2 - 0.006, h - 0.006, (back - rear) / 2, 0.012 * (d(k, 104 + j) - 0.5), 0, 0, 0.045); x += wide; }
  }
  // Three walls that rise towards it, each under a row of long stones: on these the slab lies.
  const along = Math.atan2(SLAB.up, SLAB.over), rail = (x0: number, x1: number, n: number): void => { for (let q = 0; q < 3; q++) { const l = SLAB.long / 3, t = (q + 0.5) * l, thick = 0.17; add("rail", (x0 + x1) / 2, high + t * SLAB.up - thick * SLAB.over - 0.004 * d(q, n), foot - t * SLAB.over - thick * SLAB.up, (x1 - x0) / 2, thick, l / 2 - 0.006, 0, 0, along, 0.035); } };
  rail(left, FRAME.bay[0], 110); rail(FRAME.bay[1], FRAME.hole[0], 111); rail(FRAME.hole[1], right, 112);
  // The sill, a little higher in front, so that the foot of the slab cannot slip; before the way in it has been worn down by feet.
  { let x = left; for (let k = 0; k < 4; k++) { const wide = [1.42, 1.60, 1.40, 1.28][k], worn = k === 2 ? 0.10 : k === 3 ? 0.03 : 0; add("frame", x + wide / 2, high + 0.07 - 0.36 - worn, (foot + front) / 2, wide / 2 - 0.006, 0.36, (front - foot) / 2, 0.01 * (d(k, 120) - 0.5), 0, 0, 0.05); x += wide; } }
  // Flags before it, two of them, and one farther out that has sunk.
  add("flag", 0.84, 0.070 - 0.15, 1.72, 0.55, 0.15, 0.50, 0.03, 0.008, 0.010, 0.06); add("flag", 1.98, 0.052 - 0.15, 1.69, 0.50, 0.15, 0.46, -0.05, -0.012, 0.012, 0.06);
  // (That one lies as the sand does.)
  add("flag", 1.30, sand(1.30, 2.95) + 0.012 - 0.12, 2.95, 0.60, 0.12, 0.46, 0.09, sand(0.8, 2.95) - sand(1.8, 2.95), sand(1.3, 2.45) - sand(1.3, 3.45), 0.07);
  // What has broken off lies about.
  for (let k = 0; k < 9; k++) { const a = d(k, 130) * 6.283, r = 3.5 + 3.6 * d(k, 131), x = sin(a) * r, z = cos(a) * r, s = 0.07 + 0.15 * d(k, 132) ** 2; if (abs(x) < 3.3 && z > -3 && z < 5.6) continue; add("rubble", x, sand(x, z) + s * 0.25, z, s * 1.3, s * 0.7, s, d(k, 133) * 3, 0.5 * (d(k, 134) - 0.5), 0.5 * (d(k, 135) - 0.5), s * 0.42); }
  return all;
}

/** Sand the wind has left: x, z, how high, half its length along `heading`, half its width, heading. A high bank behind the wall; on the way in there is none, that side lies in the lee. */
const DRIFTS = [[-0.2, -4.75, 1.08, 4.2, 5.0, 0.10], [3.75, -4.0, 0.42, 2.9, 2.3, -0.3], [-4.55, -2.7, 0.52, 3.3, 2.1, 0.25], [-4.7, 2.35, 0.30, 2.8, 1.5, 0.15], [4.85, 1.35, 0.26, 2.6, 1.3, -0.1]] as const;

export interface StairPlace extends Place { stair: { /** The slab has slid aside. */ open: boolean; stones: readonly Stone[]; /** Height of the sand in its middle. */ level: number; /** Where one stands to go down, and which way one looks then. */ door: { x: number; z: number; yaw: number } } }
export const isStair = (p: Place): p is StairPlace => p.kind === "stair";
/** What it leads to (inside/kinds.ts). Its numbers are those of no haven. */
export const UNDER: Under = { under: true, i: 1000, j: 1000, wall: SPOT.turn };

/** Metres from a spot to a stone, less than 0 in it; as if it stood upright, but for the one that lies. */
function off(s: Stone, x: number, z: number, more = 0): { far: number; nx: number; nz: number } {
  const c = cos(s.turn), n = sin(s.turn), dx = x - s.x, dz = z - s.z, u = c * dx + n * dz, v = c * dz - n * dx, A = s.a + more, B = (s.of === "lying" ? s.h : s.b) + more, a = abs(u) - A, b = abs(v) - B, su = Math.sign(u) || 1, sv = Math.sign(v) || 1;
  if (a > 0 && b > 0) { const l = hypot(a, b); return { far: l, nx: (c * su * a - n * sv * b) / l, nz: (n * su * a + c * sv * b) / l }; }
  return a > b ? { far: a, nx: c * su, nz: n * su } : { far: b, nx: -n * sv, nz: c * sv };
}
/** So near one's middle comes to a wall (m); and stones that stand out of the sand no higher than this one steps onto. */
const BODY = 0.34, LOW = 0.36;
const middle = { x: (FRAME.left + FRAME.right) / 2, z: (FRAME.front + FRAME.rear) / 2, a: (FRAME.right - FRAME.left) / 2, b: (FRAME.front - FRAME.rear) / 2 };

export function raiseStair(open: boolean, ground: (x: number, z: number) => number): StairPlace {
  const { x, z, turn } = SPOT, seat = { x, z, turn, mirror: false }, level = ground(x, z), c = cos(turn), s = sin(turn), own = (wx: number, wz: number): [number, number] => [c * (wx - x) + s * (wz - z), c * (wz - z) - s * (wx - x)];
  const heaps: Heap[] = DRIFTS.map(([a, b, high, long, wide, way], k) => { const w = out(seat, a, b); return heap(w.x, w.z, high, long, wide, heading(seat, way), 0.1 * k); });
  const mound = (wx: number, wz: number): number => { let up = 0; for (const h of heaps) up = max(up, heapUp(h, wx - h.x, wz - h.z)); return up; };
  const open_ = (a: number, b: number): number => { const w = out(seat, a, b); return ground(w.x, w.z) - level; }, sand = (a: number, b: number): number => { const w = out(seat, a, b); return ground(w.x, w.z) + mound(w.x, w.z) - level; };
  const stones = stonesOf(open_), topOf = (q: Stone): number => q.of === "lying" ? q.y + q.b : q.y + q.h, over = stones.map((q) => topOf(q) - sand(q.x, q.z));
  // What one walks round, and what one steps onto.
  const walls = stones.filter((q, k) => q.of !== "frame" && q.of !== "rail" && q.of !== "flag" && over[k] > LOW), treads = stones.filter((q, k) => q.of !== "frame" && q.of !== "rail" && over[k] <= LOW && over[k] > 0.02 && q.of !== "rubble");
  const door = { ...out(seat, DOOR.x, DOOR.z), yaw: turn };
  const on = (wx: number, wz: number): number => { const [a, b] = own(wx, wz); if (hypot(a, b) > REACH) return -Infinity; let high = -Infinity; for (const q of treads) if (off(q, a, b).far < 0) high = max(high, topOf(q)); return high; };
  return {
    kind: "stair", i: 200000, j: 200000, x, z, turn, mirror: false, seed: 0.41, layout: 0, craft: "heron", age: 0.98, finds: [], heaps, mound, stair: { open, stones, level, door },
    solid(at) {
      if (hypot(at.x - x, at.z - z) > REACH) return;
      let [a, b] = own(at.x, at.z); const was = [a, b];
      // (Two stones may stand so close that one throws whoever comes between them against the other.)
      for (let k = 0; k < 4; k++) {
        let moved = false;
        for (const q of walls) { const o = off(q, a, b); if (o.far < BODY) { a += o.nx * (BODY - o.far + 1e-4); b += o.nz * (BODY - o.far + 1e-4); moved = true; } }
        const du = abs(a - middle.x) - middle.a - BODY, dv = abs(b - middle.z) - middle.b - BODY;
        if (du < 0 && dv < 0) { if (du > dv) a = middle.x + (Math.sign(a - middle.x) || 1) * (middle.a + BODY); else b = middle.z + (Math.sign(b - middle.z) || 1) * (middle.b + BODY); moved = true; }
        if (!moved) break;
      }
      if (a !== was[0] || b !== was[1]) { const w = out(seat, a, b); at.x = w.x; at.z = w.z; }
    },
    floor(wx, wz) { const y = on(wx, wz); return y > -Infinity ? y + level : y; },
    firm: (wx, wz) => on(wx, wz) > -Infinity ? 1 : 0,
    /** (For whoever flies: the frame with its slab, and what stands upright.) */
    stone(wx, wy, wz) {
      const [a, b] = own(wx, wz), y = wy - level, dx = abs(a - middle.x) - middle.a, dz = abs(b - middle.z) - middle.b, dy = y - (railAt(max(FRAME.back, min(FRAME.foot, b))) + SLAB.thick);
      let far = hypot(max(0, dx), max(0, dy), max(0, dz)) + min(0, max(dx, dy, dz));
      for (const q of stones) if (q.of === "standing") { const flat = off(q, a, b).far, up = y - topOf(q); far = min(far, hypot(max(0, flat), max(0, up)) + min(0, max(flat, up))); }
      return far;
    },
  };
}

/** How uneven its stones have become: a little to and fro over every place of them (m). */
export const worn = (x: number, y: number, z: number, dice: number): number => 0.55 * noise(x * 2.1 + y * 1.3 + dice * 31, z * 2.1 - y * 1.7, 782) + 0.45 * noise(x * 5.3 - y * 3.9, z * 5.3 + y * 4.1 + dice * 17, 783);
