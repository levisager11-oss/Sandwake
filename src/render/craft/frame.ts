// A place and a direction in space, moved like a turtle: turn, walk on, turn again.
//
// Kept as twelve plain numbers so that a hundred joints a frame leave no rubbish behind:
// 0..2 the local x axis, 3..5 y, 6..8 z, 9..11 the position.

export type Frame = Float64Array;

export function frame(x = 0, y = 0, z = 0): Frame {
  return Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z);
}

export function copy(out: Frame, a: Frame): Frame {
  for (let i = 0; i < 12; i++) out[i] = a[i];
  return out;
}

export function place(f: Frame, x: number, y: number, z: number): Frame {
  f[0] = f[4] = f[8] = 1;
  f[1] = f[2] = f[3] = f[5] = f[6] = f[7] = 0;
  f[9] = x; f[10] = y; f[11] = z;
  return f;
}

/** Rows a and b of the axes (0 x, 3 y, 6 z) turned into each other. */
function turn(f: Frame, a: number, b: number, angle: number): Frame {
  const c = Math.cos(angle), s = Math.sin(angle);
  for (let i = 0; i < 3; i++) {
    const p = f[a + i], q = f[b + i];
    f[a + i] = p * c + q * s;
    f[b + i] = q * c - p * s;
  }
  return f;
}

/** Turns x towards z: a right wing swings back. */
export const back = (f: Frame, angle: number): Frame => turn(f, 0, 6, angle);
/** Turns x towards y: a right wing lifts its tip. */
export const lift = (f: Frame, angle: number): Frame => turn(f, 0, 3, angle);
/** Turns y towards z: a right wing raises its leading edge. */
export const pitch = (f: Frame, angle: number): Frame => turn(f, 3, 6, angle);

/** Moves by a step in the frame's own directions. */
export function walk(f: Frame, x: number, y = 0, z = 0): Frame {
  f[9] += f[0] * x + f[3] * y + f[6] * z;
  f[10] += f[1] * x + f[4] * y + f[7] * z;
  f[11] += f[2] * x + f[5] * y + f[8] * z;
  return f;
}

/**
 * Stands at `a` with x pointing to `b` and y as close to `up` as it gets. Returns the distance.
 * For rods, pistons and cables, which only know their two ends.
 */
export function aim(
  f: Frame,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  ux: number, uy: number, uz: number,
): number {
  let x = bx - ax, y = by - ay, z = bz - az;
  const d = Math.hypot(x, y, z) || 1e-6;
  x /= d; y /= d; z /= d;
  // z = x cross up, then y = z cross x.
  let p = y * uz - z * uy, q = z * ux - x * uz, r = x * uy - y * ux;
  const n = Math.hypot(p, q, r) || 1e-6;
  p /= n; q /= n; r /= n;
  f[0] = x; f[1] = y; f[2] = z;
  f[3] = q * z - r * y; f[4] = r * x - p * z; f[5] = p * y - q * x;
  f[6] = p; f[7] = q; f[8] = r;
  f[9] = ax; f[10] = ay; f[11] = az;
  return d;
}

/** What stands at `f` in the space of `a` stands at `out` in the space `a` itself is in. (`out` may be `f`.) */
export function outOf(a: Frame, f: Frame, out: Frame): Frame {
  for (let r = 0; r < 12; r += 3) {
    const x = f[r], y = f[r + 1], z = f[r + 2], m = r === 9 ? 1 : 0;
    out[r] = a[0] * x + a[3] * y + a[6] * z + m * a[9]; out[r + 1] = a[1] * x + a[4] * y + a[7] * z + m * a[10]; out[r + 2] = a[2] * x + a[5] * y + a[8] * z + m * a[11];
  }
  return out;
}
/** The way back: what `f` is, seen from `a`, which is not stretched. */
export function into(a: Frame, f: Frame, out: Frame): Frame {
  for (let r = 0; r < 12; r += 3) {
    const m = r === 9 ? 1 : 0, x = f[r] - m * a[9], y = f[r + 1] - m * a[10], z = f[r + 2] - m * a[11];
    out[r] = a[0] * x + a[1] * y + a[2] * z; out[r + 1] = a[3] * x + a[4] * y + a[5] * z; out[r + 2] = a[6] * x + a[7] * y + a[8] * z;
  }
  return out;
}
