// Bodies of small living things, put together from nets of points: every point knows what part it belongs
// to, and the graphics card moves the parts.
import { BufferGeometry, Float32BufferAttribute } from "three";
import { clamp, TAU } from "./kit";

export class Body {
  private readonly at: number[] = []; private readonly normal: number[] = []; private readonly part: number[] = []; private readonly index: number[] = [];

  /** A net of nu by nv pieces; closed: it runs all round. Points carry the part, and how far along it they
   * lie (0 to 1), or `mark` in place of that. */
  net(nu: number, nv: number, what: number, f: (u: number, v: number) => readonly number[], closed = true, mark?: number): void {
    const { at, normal, part, index } = this, first = at.length / 3, P = (i: number, j: number): readonly number[] => f(closed ? ((i % nu) + nu) % nu / nu : clamp(i / nu, 0, 1), clamp(j / nv, 0, 1));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = f(closed && i === nu ? 0 : i / nu, j / nv), a = P(i - 1, j), b = P(i + 1, j), c = P(i, j - 1), d = P(i, j + 1), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-7) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
      at.push(p[0], p[1], p[2]); normal.push(nx, ny, nz); part.push(what, mark ?? j / nv);
      if (i < nu && j < nv) { const o = first + j * (nu + 1) + i; index.push(o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1); }
    }
  }
  /** A body of rings about the upright axis: height, half its width, half its depth, how far forward (and aside). */
  rings(what: number, sides: number, list: readonly (readonly number[])[], mark?: number): void {
    this.net(sides, list.length - 1, what, (u, v) => { const [y, w, d, z, x] = list[Math.round(v * (list.length - 1))], a = -u * TAU; return [Math.cos(a) * w + (x ?? 0), y, Math.sin(a) * d + z]; }, true, mark);
  }
  /** A tube through some places: x, y, z, its radius, and how much higher than wide it is. */
  tube(what: number, sides: number, path: readonly (readonly number[])[], mark?: number): void {
    const n = path.length - 1;
    this.net(sides, n, what, (u, v) => {
      const i = Math.round(v * n), [x, y, z, r, tall] = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(n, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      // Two directions across it: one level, the other as upright as the way it runs allows.
      let sx = tz, sz = -tx; const m = Math.hypot(sx, sz); if (m < 0.05) { sx = 1; sz = 0; } else { sx /= m; sz /= m; }
      const ux = ty * sz, uy = tz * sx - tx * sz, uz = -ty * sx, g = u * TAU, c = Math.cos(g) * r, s = Math.sin(g) * r * (tall ?? 1);
      return [x + sx * c + ux * s, y + uy * s, z + sz * c + uz * s];
    }, true, mark);
  }
  /** A flat piece between four places, seen from both sides. */
  leaf(what: number, a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], nu = 1, nv = 1, mark?: number): void {
    this.net(nu, nv, what, (u, v) => [0, 1, 2].map((q) => (a[q] * (1 - u) + b[q] * u) * (1 - v) + (d[q] * (1 - u) + c[q] * u) * v), false, mark);
  }
  /** The shadow on the ground: a square the shader lays away from the light. */
  shade(what: number): void {
    const o = this.at.length / 3; for (const [x, z] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { this.at.push(x, 0, z); this.normal.push(0, 1, 0); this.part.push(what, 0); } this.index.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("aAt", new Float32BufferAttribute(this.at, 3)); g.setAttribute("aNormal", new Float32BufferAttribute(this.normal, 3)); g.setAttribute("aPart", new Float32BufferAttribute(this.part, 2)); g.setIndex(this.index);
    return g;
  }
}
