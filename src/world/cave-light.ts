// How much daylight finds its way into a cave: the hollow is cut into cubes, and from each one looks out in many
// directions. What one sees of the sky is light, and what one sees of a wall throws back some of the light that is there.
import type { Form } from "./cave-form";
import { late, rest } from "./steps";

/** Cubes to a side, their size (m), and where the lowest one begins. */
export const NX = 70, NY = 28, CUBE = 0.72, LOW = -3.6, MID = NX * CUBE / 2;
/** Of these are the coarse ones, in which the stone is looked for first. */
export const BX = NX / 2, BY = NY / 2, BLOCK = CUBE * 2;
const AIR = 0, STONE = 1, GROUND = 2;
/** Ways in which one looks, and how much light stone and sand throw back. */
const RAYS = 64, BACK = 0.44, STEP = 0.5, FAR = 46;
/** In the open: as much from below as sand throws back. */
const OPEN = [0.75, 0, 0.125, 0] as const;

export interface Light {
  /** Metres to the stone from the middle of each coarse cube. */
  readonly near: Float32Array;
  /** 0 air, 1 stone, 2 under the sand. */
  readonly kind: Uint8Array;
  /** Light that reaches a surface at a place that faces n, 1 in the open. `from`: gets the way it comes from. */
  at(x: number, y: number, z: number, nx: number, ny: number, nz: number, from?: Float64Array): number;
  /** The same for an eye there, wherever it looks. */
  seen(x: number, y: number, z: number): number;
  /** Whether there is stone overhead. */
  covered(x: number, z: number): boolean;
}

const cube = (i: number, j: number, k: number): number => (k * NX + i) * NY + j;
export const blockOf = (i: number, j: number, k: number): number => (k * BX + i) * BY + j;

/** In small steps. `sand`: how high it lies, inside and out. */
export function* lighten(form: Form, sand: (x: number, z: number) => number): Generator<void, Light> {
  const near = new Float32Array(BX * BX * BY), kind = new Uint8Array(NX * NX * NY), roof = new Uint8Array(NX * NX);
  for (let k = 0; k < BX; k++) for (let i = 0; i < BX; i++) {
    const x = (i + 0.5) * BLOCK - MID, z = (k + 0.5) * BLOCK - MID, far = Math.hypot(x, z) > form.r + 5;
    for (let j = 0; j < BY; j++) {
      if (late()) yield* rest();
      const y = LOW + (j + 0.5) * BLOCK, d = far || y > form.top + 1.5 ? 3 : form.rock(x, y, z);
      near[blockOf(i, j, k)] = d;
      for (let n = 0; n < 8; n++) {
        const a = n & 1, b = n >> 1 & 1, c = n >> 2, one = Math.abs(d) > 1.35 ? d : form.rock(x + (a - 0.5) * CUBE, y + (b - 0.5) * CUBE, z + (c - 0.5) * CUBE);
        if (one < 0) { kind[cube(i * 2 + a, j * 2 + b, k * 2 + c)] = STONE; if (y > 1.5) roof[(k * 2 + c) * NX + i * 2 + a] = 1; }
      }
    }
  }
  // The holes are closed for all who look about (they would see the sky through them by chance, or not); what comes in there is worked out after.
  for (const h of form.holes) {
    const wide = Math.max(h.wide, h.high) + 0.7, i0 = Math.floor((h.x + MID) / CUBE), j0 = Math.floor((h.y - LOW) / CUBE), k0 = Math.floor((h.z + MID) / CUBE), m = Math.ceil(wide / CUBE);
    for (let k = k0 - m; k <= k0 + m; k++) for (let i = i0 - m; i <= i0 + m; i++) for (let j = j0 - m; j <= j0 + m; j++) {
      const x = (i + 0.5) * CUBE - MID - h.x, y = LOW + (j + 0.5) * CUBE - h.y, z = (k + 0.5) * CUBE - MID - h.z;
      if (Math.abs(x * h.dx + y * h.dy + z * h.dz) < 0.45 && Math.hypot(x, y, z) < wide && kind[cube(i, j, k)] === AIR) kind[cube(i, j, k)] = STONE;
    }
  }
  yield;
  for (let k = 0; k < NX; k++) { for (let i = 0; i < NX; i++) { const s = sand((i + 0.5) * CUBE - MID, (k + 0.5) * CUBE - MID); for (let j = 0; j < NY && LOW + (j + 0.5) * CUBE < s; j++) kind[cube(i, j, k)] ||= GROUND; } if (late()) yield* rest(); }

  // Where it is worth looking: beside stone, and wherever there is stone overhead.
  const which = new Int32Array(NX * NX * NY).fill(-1), list: number[] = [];
  for (let k = 1; k < NX - 1; k++) {
    for (let i = 1; i < NX - 1; i++) for (let j = 1; j < NY - 1; j++) {
      if (j === 1 && late()) yield* rest();
      const o = cube(i, j, k);
      if (kind[o] !== AIR) continue;
      let beside = false;
      for (let c = -1; c < 2 && !beside; c++) for (let a = -1; a < 2 && !beside; a++) { const q = o + (c * NX + a) * NY; beside = kind[q - 1] === STONE || kind[q] === STONE || kind[q + 1] === STONE; }
      // (In a cleft that is open above there is stone on two sides.)
      if (!beside && i > 4 && k > 4 && i < NX - 5 && k < NX - 5) for (const q of [NY, NX * NY]) { let left = 0, right = 0; for (let b = 1; b < 5; b++) { if (kind[o - q * b] === STONE) left = 1; if (kind[o + q * b] === STONE) right = 1; } if (left && right) beside = true; }
      if (!beside && roof[k * NX + i]) for (let b = j + 1; b < Math.min(NY, j + 12) && !beside; b++) beside = kind[cube(i, b, k)] === STONE;
      if (beside) { which[o] = list.length; list.push(o); }
    }
  }
  const ways = Array.from({ length: RAYS * 2 }, (_, n) => { const m = n >> 1, y = 1 - (m + 0.5) * 2 / RAYS, r = Math.sqrt(1 - y * y), a = m * 2.399963 + (n & 1) * 1.2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  // What each of them meets: -1 the sky, else the last cube before the wall; and the light from outside that is seen at once.
  const N = list.length, met = new Int32Array(N * RAYS), odd = new Uint8Array(N), sum = new Float32Array(N * 4), direct = new Float32Array(N * 4);
  yield;
  const reach = (x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): number => {
    let last = -2;
    for (let t = STEP; t < far; t += STEP) {
      const i = Math.floor((x + dx * t + MID) / CUBE), j = Math.floor((y + dy * t - LOW) / CUBE), k = Math.floor((z + dz * t + MID) / CUBE);
      if (i < 0 || k < 0 || i >= NX || k >= NX || j >= NY || j < 0) return j < 0 || dy < -0.02 ? -3 : -1;
      const o = cube(i, j, k);
      if (kind[o] !== AIR) return last;
      last = which[o] < 0 ? -3 : which[o];
    }
    return dy < -0.02 ? -3 : -1;
  };
  for (let n = 0; n < N; n++) {
    const o = list[n], j = o % NY, c = (o - j) / NY, i = c % NX, k = (c - i) / NX, x = (i + 0.5) * CUBE - MID, y = LOW + (j + 0.5) * CUBE, z = (k + 0.5) * CUBE - MID;
    odd[n] = i + j + k & 1;
    for (let q = 0; q < RAYS; q++) { const w = ways[q * 2 + odd[n]]; met[n * RAYS + q] = reach(x, y, z, w[0], w[1], w[2], FAR); if (met[n * RAYS + q] === -2) met[n * RAYS + q] = n; }
    for (const h of form.holes) {
      const dx = h.x - x, dy = h.y - y, dz = h.z - z, r = Math.hypot(dx, dy, dz) + 1e-6, through = (dx * h.dx + dy * h.dy + dz * h.dz) / r;
      if (r > 14 || through < 0.3 || (r > 1.2 && reach(x, y, z, dx / r, dy / r, dz / r, r - 0.9) !== -1)) continue;
      const share = Math.min(0.3, h.wide * h.high * through / (4 * (r * r + 0.4))) * Math.min(1, (through - 0.3) * 2.2), p = n * 4;
      direct[p] += share; direct[p + 1] += share * dx / r; direct[p + 2] += share * dy / r; direct[p + 3] += share * dz / r;
    }
    if (late()) yield* rest();
  }
  for (let run = 0; run < 7; run++) {
    const before = sum.slice();
    for (let n = 0; n < N; n++) {
      let a = 0, b = 0, c = 0, d = 0;
      for (let q = 0; q < RAYS; q++) {
        const m = met[n * RAYS + q], w = ways[q * 2 + odd[n]], l = m === -1 ? 1 : m === -3 ? 0.5 : before[m * 4] * BACK;
        a += l; b += l * w[0]; c += l * w[1]; d += l * w[2];
      }
      const p = n * 4;
      sum[p] = a / RAYS + direct[p]; sum[p + 1] = b / RAYS + direct[p + 1]; sum[p + 2] = c / RAYS + direct[p + 2]; sum[p + 3] = d / RAYS + direct[p + 3];
      if ((n & 31) === 31 && late()) yield* rest();
    }
  }
  yield;

  const got = new Float64Array(4);
  /** Between the eight cubes round a place, those in the stone left out. */
  const read = (x: number, y: number, z: number): void => {
    const u = (x + MID) / CUBE - 0.5, v = (y - LOW) / CUBE - 0.5, w = (z + MID) / CUBE - 0.5, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w);
    let all = 0; got.fill(0);
    if (i >= 0 && j >= 0 && k >= 0 && i < NX - 1 && j < NY - 1 && k < NX - 1) for (let n = 0; n < 8; n++) {
      const a = n & 1, b = n >> 1 & 1, c = n >> 2, o = cube(i + a, j + b, k + c);
      if (kind[o] !== AIR) continue;
      const s = (0.02 + (a ? u - i : 1 - u + i)) * (0.02 + (b ? v - j : 1 - v + j)) * (0.02 + (c ? w - k : 1 - w + k)), q = which[o];
      for (let e = 0; e < 4; e++) got[e] += s * (q < 0 ? OPEN[e] : sum[q * 4 + e]);
      all += s;
    }
    if (all > 0) for (let e = 0; e < 4; e++) got[e] /= all; else got.set(kind[cube(Math.min(NX - 1, Math.max(0, i)), Math.min(NY - 1, Math.max(0, j)), Math.min(NX - 1, Math.max(0, k)))] === AIR ? OPEN : [0, 0, 0, 0]);
  };
  return {
    near, kind,
    at(x, y, z, nx, ny, nz, from) {
      read(x + nx * 0.42, y + ny * 0.42, z + nz * 0.42);
      if (from) { const l = Math.hypot(got[1], got[2], got[3]) + 1e-5; from[0] = got[1] / l; from[1] = got[2] / l; from[2] = got[3] / l; }
      return Math.max(got[0] * 0.18, got[0] + 2 * (got[1] * nx + got[2] * ny + got[3] * nz)) / (0.75 + 0.25 * ny);
    },
    seen(x, y, z) { read(x, y, z); return got[0] / 0.75; },
    covered: (x, z) => roof[Math.min(NX - 1, Math.max(0, Math.floor((z + MID) / CUBE))) * NX + Math.min(NX - 1, Math.max(0, Math.floor((x + MID) / CUBE)))] > 0,
  };
}
