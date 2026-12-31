// What the bones of a whale look like that are no plain rods: its skull, the joints of its backbone, the bone of its ear. Each is a sum of round bodies: metres to
// its surface, less than 0 in it. From these sums the picture is cut (render/bones/cut.ts), and they stop whoever flies or walks into them (bones.ts).
//
// Every one in its own space: x to its right, y to where its back is, z towards its tail. A skull as that of a whale 180 m long, a joint for a body that is 1 m thick.

const { abs, cos, max, min, sin, sqrt } = Math;
/** (Not that of `Math`: whoever stands among the bones asks for it some thousand times in a picture, and that one lays down a list for every answer, which is swept up later.) */
export const hypot = (a: number, b: number, c = 0): number => sqrt(a * a + b * b + c * c);
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** The nearer of two, grown together over `k` metres; and the farther one, with an edge as round as that. */
const both = (a: number, b: number, k: number): number => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const only = (a: number, b: number, k: number): number => -both(-a, -b, k);
/** An egg: its middle and its three half lengths. */
const egg = (x: number, y: number, z: number, a: number, b: number, c: number): number => { const k = hypot(x / a, y / b, z / c), q = hypot(x / a / a, y / b / b, z / c / c); return q < 1e-9 ? -min(a, b, c) : k * (k - 1) / q; };
/** A rod from one point to another, thick `ra` at its beginning and `rb` at its end, `flat` times flatter than wide. */
function rod(x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb: number, flat = 1): number {
  const ux = bx - ax, uy = (by - ay) * flat, uz = bz - az, px = x - ax, py = (y - ay) * flat, pz = z - az, t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1);
  return (hypot(px - ux * t, py - uy * t, pz - uz * t) - ra - (rb - ra) * t) / flat;
}

export type ShapeName = "skull" | "chest" | "loin" | "tail" | "ear";
export interface Shape {
  /** The box it lies in: so far to both sides, from and to in y and z. */
  x: number; y: readonly [number, number]; z: readonly [number, number];
  at(x: number, y: number, z: number): number;
}

/** The hall in the skull: its middle and its half lengths; and where the two slits of the blowhole open over it: so far before it that at noon, when the sun stands 36 degrees high, its light falls into the middle of the hall. */
export const HALL = { y: 3.1, z: 10.6, a: 4.3, b: 5.2, c: 7.0 } as const, SLITS = { x: 1.12, z: 3.3, a: 0.94, c: 3.5 } as const;
/** The round windows in the thin walls beside the posts: where, and how large. */
export const WINDOWS = { x: 4.95, y: 3.4, z: 7.3, r: 1.35 } as const;
/** How high the beak's middle line lies over the ground on its way from the tip (0) to where it grows out of the skull (1), and half its width there. */
export const beakAt = (t: number): number => 0.9 + 7.9 * (1 - (1 - t) * (1 - t));
export const beakWide = (t: number): number => 1.35 + 8.2 * Math.pow(t, 0.78);
const TIP = -23, BASE = 8;
/** What has broken out of it: one temple, and a piece of the beak's edge on the other side; metres to where it is gone. */
const stove = (x: number, y: number, z: number): number => egg(x - 6.6, y - 7.7, z - 12.6, 3.6, 1.75, 2.5) + 0.35 * sin(x * 2.1 + z * 1.3) * cos(y * 2.7 - z), bitten = (x: number, y: number, z: number): number => egg(x - 6.4, y - 5.4, z + 9.5, 2.3, 4, 3.6) + 0.30 * sin(z * 2.3) * cos(x * 1.9 + z * 0.8);
/** How far a place on the skull is from where it has broken (m): there one sees its inside. */
export const brokenAt = (x: number, y: number, z: number): number => x > 0 ? stove(x, y, z) : z < 0 ? bitten(-x, y, z) : 9;
/**
 * The skull, 46 m long, as it stands on level ground with its tip in the sand: the long beak, arched so that one walks upright below it, two beams along the
 * top of it with a groove between them, that end at the blowhole; the wings over the eyes; the cheeks, that reach forward again and leave a window each; the sloping back of the
 * head with the two knobs on which it turned, and between them the hole of the spinal cord, a round window now.
 */
function skull(x0: number, y: number, z: number): number {
  const x = abs(x0), t = clamp((z - TIP) / (BASE - TIP), 0, 1), mid = beakAt(t), wide = beakWide(t), u = min(x / wide, 1.3), thick = (0.48 + 0.78 * t) * (1 - 0.66 * min(1, u * u)) + 0.20;
  // The beak is a plate whose edges hang, with a keel below.
  let d = only(abs(y - mid + (0.35 + 2.3 * t) * u * u) - thick, only(x - wide, max(TIP - z, z - BASE - 1), 0.8), 0.45) * 0.80;
  const top = mid + thick * 0.62, side = 0.80 + 1.05 * t;
  if (z < BASE + 6) {
    d = both(d, hypot(x, (y - mid + thick + 0.1) * 0.8) - 0.42 - 0.75 * t + max(0, TIP + 5 - z) * 0.4 + max(0, z - BASE) * 0.4, 0.9);
    d = both(d, hypot(x - side, y - top) - 0.42 - 0.52 * t + max(0, TIP - z) + max(0, z - BASE - 3) * 0.5, 0.35);
    // (The groove runs out before the tip.)
    d = only(d, -(hypot(x * 1.15, y - top - 0.42) - 0.30 - 0.62 * t + max(0, TIP + 3.5 - z) * 0.35 + max(0, z - BASE + 6) * 0.5), 0.3);
  }
  if (z > -4) {
    let h = egg(x, y - 4.2, z - 14.6, 7.2, 7.4, 7.6);
    // The back of the head: a plate that slopes down from the crown to the knobs, narrow above and broad below, a little hollow, its rim standing out.
    { const s = 0.447, c = 0.894, p = y - 9.0, q = z - 16.4, down = q * c - p * s, off = p * c + q * s + 0.55 * (1 - x * x / 40), w = 2.6 + 6.0 * smooth(-8.6, 1.5, down) - 2.2 * smooth(3.5, 8.2, down); h = both(h, only(only(abs(off) - 0.62, x - w, 1.0), abs(down) - 7.9, 1.2) * 0.9, 1.7); }
    h = both(h, rod(x, y, z, 2.2, 10.3, 10.4, 12.4, 7.3, 8.4, 2.6, 1.75, 2.1), 1.1); // over the eye
    h = both(h, rod(x, y, z, 12.0, 7.4, 8.8, 12.9, 6.0, 10.6, 1.0, 0.55), 0.8);
    h = both(h, rod(x, y, z, 5.0, 6.4, 17.6, 11.4, 4.4, 17.0, 3.0, 2.25), 1.6); // the cheek
    h = both(h, rod(x, y, z, 11.4, 4.3, 17.0, 13.2, 3.5, 10.9, 1.95, 0.85, 1.25), 0.9);
    h = both(h, rod(x, y, z, 10.9, 3.6, 17.6, 10.6, -2.6, 17.9, 1.9, 1.6), 1.2);
    h = both(h, egg(x - 1.75, y - 4.5, z - 21.9, 1.75, 2.3, 1.7), 0.7);
    h = both(h, egg(x, y - 10.6, z - 9.9, 3.1, 1.9, 2.8), 1.2);
    d = both(d, h, 1.5);
    // The two posts between which one goes in.
    d = both(d, rod(x, y, z, 4.8, 6.6, 4.4, 4.2, -4.6, 6.2, 1.30, 1.25), 1.0);
    // (Between them and the back of the head a thin wall, with a round window in it.)
    d = both(d, only(only(abs(x - WINDOWS.x + 0.05 * (z - 7) * (z - 7)) - 0.42, abs(z - 7.6) - 3.6, 0.3), only(only(y - 7.6, -4.4 - y, 0.3), -(hypot(y - WINDOWS.y, (z - WINDOWS.z) * 0.9) - WINDOWS.r), 0.3), 0.3), 0.7);
    d = only(d, -egg(x, y - HALL.y, z - HALL.z, HALL.a, HALL.b, HALL.c), 0.7);
    d = only(d, -egg(x - SLITS.x, y - 9.5, z - SLITS.z, SLITS.a, 5.2, SLITS.c), 0.4);
    d = only(d, -rod(x, y, z, 0, 4.9, 15, 0, 5.3, 25, 1.75, 1.45), 0.5);
    // One temple has been stove in.
    if (x0 > 0) d = only(d, -stove(x, y, z), 0.25);
  }
  // And the edge of the beak has broken away on the other side.
  if (x0 < 0 && z < 0) d = only(d, -bitten(x, y, z), 0.2);
  return d;
}

/** How a joint of the backbone is made: half its length; how far its wings reach out, how wide and how low they end; how high its thorn stands over the arch, how far it leans back, how broad it is. */
interface Joint { half: number; wing: number; broad: number; falls: number; thorn: number; leans: number; plate: number }
const joint = (j: Joint) => (x0: number, y: number, z: number): number => {
  const x = abs(x0), r = hypot(x, y), w = z / j.half;
  // The drum: narrower in the middle, with a rim at both ends, and faces that have sunk in a little.
  let d = only(r - 1.0 + 0.15 * (1 - min(1, w * w)), abs(z) - j.half + 0.07 * max(0, 1 - r * r * 1.7), 0.16);
  if (j.wing > 0) { const t = clamp((x - 0.6) / (j.wing - 0.6), 0, 1), hb = j.broad * (0.62 + 0.38 * t), q = z + 0.12 * t; d = both(d, only(only(abs(y - 0.12 + j.falls * t * t) - 0.17 + 0.03 * t, abs(q) - hb + 0.22 * smooth(0.75, 1, t) * smooth(0, 0.6, abs(q)), 0.2), x - j.wing, 0.3) * 0.94, 0.34); }
  if (j.thorn > 0) {
    // The arch over the cord, and the thorn on top of it.
    d = both(d, only(abs(hypot(x * 1.08, y - 1.42) - 0.54) - 0.155, abs(z + 0.04) - j.half * 0.62, 0.16), 0.16);
    const t = clamp((y - 1.85) / j.thorn, 0, 1), q = z - j.leans * t * j.thorn;
    d = both(d, only(only(x - 0.13 - 0.12 * t * t * t, abs(q) - j.plate * (0.80 + 0.30 * t), 0.16), only(1.75 - y, y - 1.85 - j.thorn, 0.2), 0.2) * 0.93, 0.22);
    d = both(d, rod(x, y, z, 0.42, 1.72, -0.30, 0.62, 2.05, -j.half * 0.95, 0.20, 0.13), 0.16);
  }
  return d;
};

/** The bone of its ear, the only small one it has: rolled up like a shell, 1.3 m long. */
function ear(x: number, y: number, z: number): number {
  const d = both(egg(x, y - 0.02, z, 0.40, 0.44, 0.64), egg(x + 0.22, y + 0.10, z - 0.10, 0.34, 0.30, 0.50), 0.18);
  return only(d, -(hypot((x - 0.30) * 0.9, (y - 0.16) * 1.0) - 0.20 + 0.25 * z * z), 0.10);
}

export const SHAPES: Readonly<Record<ShapeName, Shape>> = {
  skull: { x: 15.4, y: [-4.8, 14.2], z: [-24.4, 24.8], at: skull },
  // (The first over the ribs: small wings, a tall thorn. Then the great ones of the loins. Then those of the tail, that have hardly anything but their drum.)
  chest: { x: 2.2, y: [-1.2, 4.9], z: [-1.4, 2.4], at: joint({ half: 0.80, wing: 1.85, broad: 0.50, falls: -0.25, thorn: 2.7, leans: 0.40, plate: 0.42 }) },
  loin: { x: 3.4, y: [-1.2, 5.0], z: [-1.4, 2.0], at: joint({ half: 0.86, wing: 3.05, broad: 0.72, falls: 0.35, thorn: 2.8, leans: 0.22, plate: 0.58 }) },
  tail: { x: 1.8, y: [-1.2, 3.1], z: [-1.4, 1.6], at: joint({ half: 0.84, wing: 1.45, broad: 0.48, falls: 0.15, thorn: 0.9, leans: 0.30, plate: 0.45 }) },
  ear: { x: 0.8, y: [-0.7, 0.7], z: [-0.9, 0.9], at: ear },
};
