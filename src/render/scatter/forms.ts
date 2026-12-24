// The shapes of what lies on the sand, built from numbers: a stone, a dead tree, and the pieces ruins
// are made of (cut blocks and drums of columns).
import { noise, rand2 } from "../../world/noise";

/** Triangles being gathered. `extra` numbers per point follow place and normal. */
export class Shape {
  at: number[] = []; normal: number[] = []; index: number[] = [];
  /** Where a point lies on its own face, in metres: what the grain of the stone is drawn with. */
  face: number[] = [];
  get points(): number { return this.at.length / 3; }
  point(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.at.push(x, y, z); this.normal.push(nx / l, ny / l, nz / l);
    return this.points - 1;
  }
  /** Normals from the triangles, shared by all that use a point. */
  smooth(): this {
    const n = new Array<number>(this.at.length).fill(0), a = this.at;
    for (let t = 0; t < this.index.length; t += 3) {
      const [i, j, k] = [this.index[t] * 3, this.index[t + 1] * 3, this.index[t + 2] * 3];
      const ux = a[j] - a[i], uy = a[j + 1] - a[i + 1], uz = a[j + 2] - a[i + 2], vx = a[k] - a[i], vy = a[k + 1] - a[i + 1], vz = a[k + 2] - a[i + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const o of [i, j, k]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
    }
    for (let o = 0; o < n.length; o += 3) { const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || (n[o + 1] = 1); this.normal[o] = n[o] / l; this.normal[o + 1] = n[o + 1] / l; this.normal[o + 2] = n[o + 2] / l; }
    return this;
  }
}

/** A stone, one metre wide, broken and then worn by blown sand. Its underside is left out. */
export function stone(rows = 3, cols = 8): Shape {
  const s = new Shape();
  for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) {
    const v = j / rows, a = (i + (j & 1) * 0.5) / cols * Math.PI * 2, up = -0.35 + 1.35 * Math.sin(v * Math.PI / 2), r = Math.cos(v * Math.PI / 2 * 0.98) ** 0.72;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, k = 1 + 0.42 * noise(x * 1.6 + 3, z * 1.6 + up * 1.9, 91) + 0.16 * noise(x * 4 + 9, z * 4 + up * 3, 92);
    s.point(x * 0.54 * k, up * 0.40 * k, z * 0.46 * k, x, up, z);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * cols + i, b = j * cols + (i + 1) % cols, c = a + cols, d = b + cols;
    if (j & 1) s.index.push(a, c, b, b, c, d); else s.index.push(a, c, d, a, d, b);
  }
  return s.smooth();
}

/** A stone for somebody who stands before it, one metre wide like the other: broken along flat faces, whose edges have worn round. */
export function boulder(rows = 15, cols = 34): Shape {
  const s = new Shape(), faces = Array.from({ length: 17 }, (_, i) => {
    // Spread evenly over a ball and then shaken; no two are equally far from the middle.
    const up = 1 - 1.45 * (i + 0.3 + 0.4 * rand2(i, 1, 96)) / 17, a = i * 2.399963 + rand2(i, 2, 96) * 0.9, r = Math.sqrt(1 - up * up);
    return [Math.cos(a) * r, up, Math.sin(a) * r, 0.80 + 0.30 * rand2(i, 3, 96)] as const;
  });
  const point = (tilt: number, turn: number): void => {
    const x = Math.sin(tilt) * Math.cos(turn), y = Math.cos(tilt), z = Math.sin(tilt) * Math.sin(turn);
    let sum = 0;
    for (const [a, b, c, d] of faces) { const dot = a * x + b * y + c * z; if (dot > 0.08) sum += Math.exp(-17 * d / dot); }
    const r = -Math.log(sum) / 17 * (1 + 0.05 * noise(x * 2.6 + 7, z * 2.6 + y * 3, 94) + 0.022 * noise(x * 8, z * 8 + y * 9, 95));
    s.point(x * r * 0.60, y * r * 0.47, z * r * 0.52, x, y, z);
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) point(2.0 * (1 - j / rows), (i + (j & 1) * 0.5) / cols * Math.PI * 2);
  point(0, 0);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * cols + i, b = j * cols + (i + 1) % cols, c = a + cols, d = b + cols;
    if (j === rows - 1) s.index.push(a, rows * cols, b); else if (j & 1) s.index.push(a, c, b, b, c, d); else s.index.push(a, c, d, a, d, b);
  }
  return s.smooth();
}

/** A tree that died standing, one metre high: a twisted stem and a few bare limbs. */
export function tree(): Shape {
  const s = new Shape();
  let dice = 0;
  const roll = (): number => rand2(dice++, 5, 93);
  function limb(x: number, y: number, z: number, dx: number, dy: number, dz: number, long: number, thick: number, deep: number): void {
    const sides = deep === 0 ? 6 : 3, steps = deep === 0 ? 5 : deep === 1 ? 4 : 2, first = s.points;
    const forks: number[][] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, r = thick * (deep === 0 ? 1 - 0.45 * t + 0.5 * (1 - t) ** 6 : 1 - 0.88 * t);
      // Two directions square to the limb.
      const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      let ux = dy, uy = -dx, uz = 0; const m = Math.hypot(ux, uy) || 1; ux /= m; uy /= m; if (m < 1e-3) { ux = 1; uy = 0; }
      const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
      for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2 + t * 1.5, c = Math.cos(a), n = Math.sin(a), nx = ux * c + vx * n, ny = uy * c + vy * n, nz = uz * c + vz * n; s.point(x + nx * r, y + ny * r, z + nz * r, nx, ny, nz); }
      if (k > (deep === 0 ? 2 : 0) && k < steps + 1) forks.push([x, y, z, dx, dy, dz, r]);
      const go = long / steps;
      x += dx * go; y += dy * go; z += dz * go;
      dx += (roll() - 0.5) * 0.85; dz += (roll() - 0.5) * 0.85; dy += deep === 0 ? 0.25 : 0.10 + (roll() - 0.45) * 0.5;
    }
    for (let k = 0; k < steps; k++) for (let i = 0; i < sides; i++) { const a = first + k * sides + i, b = first + k * sides + (i + 1) % sides; s.index.push(a, a + sides, b, b, a + sides, b + sides); }
    if (deep >= 2) return;
    let turn = roll() * 6.28;
    for (const f of forks) for (let n = 0; n < (deep === 0 ? 2 : 1); n++) {
      turn += 2.2 + roll() * 1.1;
      const c = Math.cos(turn), q = Math.sin(turn), out = 1.0 + 0.5 * roll();
      limb(f[0], f[1], f[2], f[3] * 0.4 + c * out, f[4] * 0.5 + 0.35 * roll(), f[5] * 0.4 + q * out, long * (deep === 0 ? 0.62 + 0.4 * roll() : 0.45 + 0.35 * roll()), f[6] * (deep === 0 ? 0.62 : 0.6), deep + 1);
    }
  }
  limb(0, -0.06, 0, 0.12, 1, 0.05, 0.52, 0.045, 0);
  return s;
}

/**
 * A block of cut stone with sides of 2 * (a, b, c) metres. Its faces are flat, its edges broken by age:
 * a narrow worn rim all round, and here and there a corner or a piece of an edge is gone. `cut` takes off
 * the top aslant, `taper` draws it in towards the top. A `fine` one can also lose a piece in the middle of an edge.
 */
export function block(seed: number, a: number, b: number, c: number, cut = 0, taper = 0, fine = false): Shape {
  const s = new Shape(), half = [a, b, c], rim = half.map((h) => Math.min(0.085, h * 0.26) / h);
  const lattice = (axis: number): number[] => [-1, -1 + rim[axis] * 1.6, ...(fine ? [-0.2 + 0.4 * rand2(seed, axis, 120)] : []), 1 - rim[axis] * 1.6, 1];
  const lines = [0, 1, 2].map(lattice);
  const worn = (p: number[]): number[] => {
    // How many outer planes meet here: three at a corner, two along an edge.
    const outer = [0, 1, 2].filter((k) => Math.abs(p[k]) > 0.999), out = p.slice();
    if (outer.length > 1) {
      const key = p.reduce((sum, v, k) => sum + Math.round((v + 1) * 50) * [1, 131, 17161][k], 0), luck = rand2(key, seed, 121);
      const chip = outer.length === 3 ? (luck < 0.45 ? 0.05 + 0.22 * rand2(key, seed, 122) : 0.03) : luck < 0.22 ? 0.03 + 0.10 * rand2(key, seed, 122) : 0.016;
      // (Never past the inner end of the rim, or the stone would fold over.)
      for (const k of outer) out[k] -= Math.sign(p[k]) * Math.min(1.25 * rim[k], chip * (0.6 + 0.8 * rand2(key + k, seed, 123)) / half[k]);
    }
    // No face is quite flat any more.
    if (outer.length === 1) out[outer[0]] -= Math.sign(p[outer[0]]) * 0.014 * (0.5 + 0.5 * noise(p[0] * 2 + seed, p[1] * 2 + p[2] * 3, 124)) / half[outer[0]];
    const x = out[0] * a, z = out[2] * c, up = (out[1] + 1) / 2, y = out[1] * b - (cut ? up * up * b * (cut * (0.5 + 0.5 * out[0]) + 0.18 * cut * noise(out[0] * 1.7 + seed, out[2] * 2, 125)) : 0);
    return [x * (1 - taper * up), y, z * (1 - taper * up)];
  };
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const [i1, i2] = axis === 0 ? [1, 2] : axis === 1 ? [2, 0] : [0, 1], first = s.points, L1 = lines[i1], L2 = lines[i2];
    for (const v of L2) for (const u of L1) {
      const p = [0, 0, 0]; p[axis] = side; p[i1] = u; p[i2] = v;
      const [x, y, z] = worn(p), n = [0, 0, 0];
      n[axis] = side;
      // The rim catches the light: there the face turns over to its neighbour.
      if (Math.abs(u) > 0.999) n[i1] = Math.sign(u) * 0.75;
      if (Math.abs(v) > 0.999) n[i2] = Math.sign(v) * 0.75;
      s.point(x, y, z, n[0], n[1], n[2]);
      // The beds of the stone lie level: the second number is always the one that goes up.
      const e = u * half[i1], f = v * half[i2];
      s.face.push((axis === 0 ? f : e) + axis * 3.1, (axis === 0 ? e : f) + side * 1.7);
    }
    const N = L1.length;
    for (let j = 0; j < L2.length - 1; j++) for (let i = 0; i < N - 1; i++) { const k = first + j * N + i, l = k + N; if (side > 0) s.index.push(k, k + 1, l, k + 1, l + 1, l); else s.index.push(k, l, k + 1, k + 1, l, l + 1); }
  }
  return s;
}

/** A drum of a column, `r` wide from its middle and 2 * `h` high, worn round at its rims. `broken` tears
 * its top off aslant. */
export function drum(seed: number, r: number, h: number, broken: boolean): Shape {
  const s = new Shape(), cols = 22;
  const top = (c: number, n: number): number => broken ? h * (0.1 + 0.55 * c + 0.45 * noise(c * 2 + seed, n * 2, 95)) : h;
  const wide = (c: number, n: number, v: number): number => r * (1 + 0.025 * noise(c * 1.7 + seed, n * 1.7 + v, 96) - 0.10 * Math.max(0, noise(c * 3 + seed, n * 3 + v * 2, 97) - 0.25));
  // From the lower rim up and over onto the top.
  const rows: [number, number, number][] = [[-1, 0.955, -0.7], [-1 + 0.07 / h, 1, -0.1], [0, 1.0, 0], [1 - 0.07 / h, 1, 0.1], [1, 0.95, 0.7]];
  for (const [v, k, up] of rows) for (let i = 0; i <= cols; i++) {
    const a = i / cols * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), w = wide(c, n, v) * k * (i & 1 ? 0.982 : 1);
    s.point(c * w, -h + (v + 1) / 2 * (top(c, n) + h), n * w, c, up, n);
    s.face.push(a * r, v * h);
  }
  const N = cols + 1;
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < cols; i++) { const a = j * N + i, b = a + 1, c = a + N; s.index.push(a, c, b, b, c, c + 1); }
  for (const side of [1, -1]) {
    const mid = s.point(0, side > 0 ? top(0, 0) : -h, 0, side > 0 && broken ? -0.45 : 0, side, 0), first = s.points;
    s.face.push(5, 5);
    for (let i = 0; i <= cols; i++) { const a = i / cols * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), w = wide(c, n, side) * 0.95; s.point(c * w, side > 0 ? top(c, n) : -h, n * w, side > 0 && broken ? -0.45 : 0, side, 0); s.face.push(5 + c * r, 5 + n * r); }
    for (let i = 0; i < cols; i++) if (side > 0) s.index.push(mid, first + i + 1, first + i); else s.index.push(mid, first + i, first + i + 1);
  }
  return s;
}
