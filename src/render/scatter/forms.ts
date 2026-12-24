// The shapes of what lies on the sand, built from numbers: a stone, a dead tree, and the pieces ruins
// are made of (blocks, drums of columns, a face, fingers, drifts of sand).
import { noise, rand2 } from "../../world/noise";

/** Triangles being gathered. `extra` numbers per point follow place and normal. */
export class Shape {
  at: number[] = []; normal: number[] = []; index: number[] = [];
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

/** A sheet of points from a function of two numbers from 0 to 1, with smooth normals. */
function sheet(cols: number, rows: number, f: (u: number, v: number) => [number, number, number]): Shape {
  const s = new Shape();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const [x, y, z] = f(i / cols, j / rows); s.point(x, y, z, 0, 1, 0); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1; s.index.push(a, b, c, b, c + 1, c); }
  return s.smooth();
}

/** A squared stone (each side from -1 to 1) whose edges the sand has worn; `seed` picks one of many. */
export function block(seed: number): Shape {
  const s = new Shape(), N = 2;
  const worn = (x: number, y: number, z: number): [number, number, number] => {
    const edges = (Math.abs(x) > 0.9 ? 1 : 0) + (Math.abs(y) > 0.9 ? 1 : 0) + (Math.abs(z) > 0.9 ? 1 : 0);
    const n = 0.5 + 0.7 * noise(x * 1.7 + seed * 3.1, z * 1.7 + y * 2.3, 94), pull = edges === 3 ? 0.07 + 0.17 * Math.max(0, n) : edges === 2 ? 0.02 + 0.07 * Math.max(0, n) : -0.03 * n;
    return [x * (1 - pull), y * (1 - pull), z * (1 - pull)];
  };
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const first = s.points;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const u = i / N * 2 - 1, v = j / N * 2 - 1, p: [number, number, number] = axis === 0 ? [side, u, v] : axis === 1 ? [v, side, u] : [u, v, side];
      const [x, y, z] = worn(...p);
      s.point(x, y, z, (axis === 0 ? side : 0) + p[0] * 0.22, (axis === 1 ? side : 0) + p[1] * 0.22, (axis === 2 ? side : 0) + p[2] * 0.22);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = first + j * (N + 1) + i, b = a + 1, c = a + N + 1; if (side > 0) s.index.push(a, b, c, b, c + 1, c); else s.index.push(a, c, b, b, c, c + 1); }
  }
  return s;
}

/** A drum of a column, radius 1 and from -1 to 1 high, with shallow flutes. `broken` tears its top off aslant. */
export function drum(seed: number, broken: boolean): Shape {
  const s = new Shape(), cols = 14;
  const top = (c: number, n: number): number => broken ? 0.15 + 0.55 * c + 0.5 * noise(c * 2 + seed, n * 2, 95) : 1 - 0.05 * Math.max(0, noise(c * 2 + seed, n * 2, 95));
  for (let j = 0; j <= 2; j++) for (let i = 0; i <= cols; i++) {
    const a = i / cols * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), r = ((i & 1) ? 0.94 : 1) * (j === 1 ? 1 : 0.95) * (1 + 0.04 * noise(c * 2 + seed, n * 2 + j, 96));
    s.point(c * r, -1 + (top(c, n) + 1) * j / 2, n * r, c, 0, n);
  }
  for (let j = 0; j < 2; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1; s.index.push(a, c, b, b, c, c + 1); }
  const mid = s.point(0, top(0, 0), 0, broken ? -0.45 : 0, 1, 0), first = s.points;
  for (let i = 0; i <= cols; i++) { const a = i / cols * Math.PI * 2, c = Math.cos(a), n = Math.sin(a); s.point(c * 0.93, top(c, n), n * 0.93, broken ? -0.45 : 0, 1, 0); }
  for (let i = 0; i < cols; i++) s.index.push(mid, first + i + 1, first + i);
  return s;
}

const bell = (x: number, at: number, wide: number): number => Math.exp(-(((x - at) / wide) ** 2));
const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The face of a statue nobody remembers, looking along +z: 2 high (y from -1 to 1) and 1.3 wide. Long and
 * calm, the eyes closed to slits, three grooves down each cheek and a disc on the brow. */
export function face(fine: boolean): Shape {
  return sheet(fine ? 44 : 22, fine ? 60 : 30, (u, v) => {
    // Points lie closer together in the middle, where there is more to see.
    const p = (u - 0.5) * 2, q = (v - 0.5) * 2, a = (p * 0.62 + p * p * p * 0.38) * 1.75, y = q * 1.02;
    const wide = 0.64 * Math.sqrt(Math.max(0.02, 1 - Math.abs(y) ** 2.6)) * (1 - 0.20 * step(-0.1, -1, y)) + 0.03;
    const x = Math.sin(a) * wide, side = Math.abs(x);
    let z = Math.cos(a) * 0.62 * Math.sqrt(Math.max(0.0, 1 - 0.72 * y * y));
    const front = step(0.1, 0.6, Math.cos(a));
    let d = 0;
    d += 0.060 * bell(y, 0.30 - 0.10 * side, 0.055) * step(0.52, 0.40, side); // brow
    d -= 0.115 * bell(side, 0.25, 0.13) * bell(y, 0.17, 0.085); // sockets
    d += 0.060 * bell(side, 0.25, 0.10) * bell(y, 0.155, 0.045); // lids
    d -= 0.030 * bell(y, 0.135 - 0.05 * bell(side, 0.25, 0.1), 0.012) * step(0.38, 0.33, side) * step(0.12, 0.17, side); // slits
    d += (0.07 + 0.13 * step(0.28, -0.12, y)) * bell(side, 0, 0.060 + 0.035 * step(0.2, -0.12, y)) * step(-0.18, -0.12, y) * step(0.40, 0.26, y); // nose
    d += 0.045 * (bell(y, -0.325, 0.032) + bell(y, -0.405, 0.036)) * step(0.23, 0.10, side); // lips
    d -= 0.030 * bell(y, -0.365, 0.014) * step(0.25, 0.18, side);
    d += 0.070 * bell(y, -0.70, 0.13) * bell(side, 0, 0.20); // chin
    d += 0.030 * bell(side, 0.36, 0.13) * bell(y, -0.05, 0.16); // cheeks
    for (const g of [0.34, 0.41, 0.48]) d -= 0.022 * bell(side, g, 0.011) * step(0.04, -0.03, y) * step(-0.46, -0.36, y);
    const disc = Math.hypot(x, y - 0.55); d += 0.035 * step(0.125, 0.105, disc) - 0.02 * bell(disc, 0.062, 0.012);
    // A cap with a band and flutes above the brow and down both sides.
    const cap = Math.max(step(0.70, 0.74, y), step(0.545, 0.575, side) * step(-0.95, -0.7, y));
    d += cap * (0.06 + 0.018 * Math.cos(a * 34));
    // Worn, and one piece of the cheek has broken off.
    d += 0.010 * noise(x * 7, y * 7, 97) - 0.10 * step(0.02, 0.10, 0.17 - Math.hypot(x - 0.42, (y + 0.52) * 0.8) + 0.07 * noise(x * 6 + 4, y * 6, 98));
    z += d * front;
    return [x * (1 + 0.10 * d), y, z - 0.18];
  });
}

/** A stone finger, 1 high, its root at zero, bending towards +z. `cut` breaks it off at this height. */
export function finger(cut: number): Shape {
  const cols = 12, rows = 14;
  return sheet(cols, rows + 2, (u, v) => {
    const t = Math.min(1, v * (rows + 2) / rows), end = v >= 1 ? 1 : 0, y = t * cut, a = -u * Math.PI * 2;
    const tip = cut >= 1 ? Math.sqrt(Math.max(0, 1 - Math.max(0, (y - 0.90) / 0.10) ** 2)) : end ? 0 : 1;
    const r = (0.150 - 0.045 * y + 0.014 * (bell(y, 0.36, 0.05) + bell(y, 0.68, 0.045)) - 0.008 * (bell(y, 0.355, 0.012) + bell(y, 0.675, 0.012))) * tip;
    const nail = cut >= 1 ? 0.02 * step(0.80, 0.83, y) * step(-0.4, -0.7, Math.sin(a)) : 0;
    const bend = 0.30 * y * y;
    return [Math.cos(a) * r, y - 0.10 * y * y * y - (cut < 1 && t === 1 ? 0.03 * Math.cos(a) : 0), Math.sin(a) * (r - nail) * 0.92 + bend];
  });
}

/** Sand blown against something: a low back, 1 long (x from 0 to 1), 1 wide (z from -0.5 to 0.5), 1 high. */
export function drift(): Shape {
  return sheet(7, 8, (u, v) => {
    const z = 0.5 - v, w = Math.max(0, 1 - (2 * z) ** 2), up = step(-0.02, 0.16, u) * (1 - u) ** 1.6 * w * w;
    return [u, up, z * (1 - 0.45 * u)];
  });
}
