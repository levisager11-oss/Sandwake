// Builds everything that is hard: hull, bones, joints, rods, legs. All of it ends up in one mesh
// whose parts are bound to joints, so the whole machine costs a single draw call.
import { BufferAttribute, BufferGeometry } from "three";
import { copy, frame, place, type Frame } from "./frame";

/** A piece of the painted sheet, in texture coordinates. `metres` is how much surface it shows. */
export interface Cell { u: number; v: number; w: number; h: number; metres: number }

/** One stop along a turned or tapered part: radius `r` upwards, `q` sideways, moved by y and z. */
export interface Stop { x: number; r: number; q?: number; y?: number; z?: number }

const CREASE = Math.cos(34 * Math.PI / 180);

export class Solid {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uvs: number[] = [];
  private readonly tone: number[] = [];
  private readonly bones: number[] = [];
  private readonly weights: number[] = [];
  private readonly index: number[] = [];

  /** Everything added from now on hangs on this joint. */
  bone = 0;
  /** Builds the left side: seen in a mirror. */
  mirror = false;
  /** Shade from neighbouring parts, 0 to 1. */
  shade = 1;
  cell: Cell = { u: 0, v: 0, w: 1, h: 1, metres: 1 };
  /** Where parts are placed, in the joint's space. */
  readonly at: Frame = frame();
  /** For parts that bend: which joint a place (x, z) hangs on, and the next joint's share of it. */
  bend: ((x: number, z: number) => { bone: number; next: number }) | null = null;
  private slip = 0;

  get triangles(): number { return this.index.length / 3; }

  place(f: Frame): this { copy(this.at, f); return this; }
  /** Back to the joint's own zero point. */
  home(): this { place(this.at, 0, 0, 0); return this; }

  /** Adds a point given in the part's own space. */
  point(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, shade = 1, worn = 0): number {
    const m = this.at, side = this.mirror ? -1 : 1;
    const px = m[0] * x + m[3] * y + m[6] * z + m[9];
    this.pos.push(px * side, m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]);
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    this.nor.push((m[0] * nx + m[3] * ny + m[6] * nz) * side, m[1] * nx + m[4] * ny + m[7] * nz, m[2] * nx + m[5] * ny + m[8] * nz);
    this.uvs.push(u, v);
    const t = Math.round(255 * Math.min(1, Math.max(0, this.shade * shade)));
    this.tone.push(t, Math.round(255 * Math.min(1, Math.max(0, worn))), 0);
    if (this.bend) {
      const b = this.bend(px, m[2] * x + m[5] * y + m[8] * z + m[11]);
      this.bones.push(b.bone, b.bone + 1, 0, 0);
      this.weights.push(1 - b.next, b.next, 0, 0);
    } else {
      this.bones.push(this.bone, 0, 0, 0);
      this.weights.push(1, 0, 0, 0);
    }
    return this.pos.length / 3 - 1;
  }

  tri(a: number, b: number, c: number): void {
    if (this.mirror) this.index.push(a, c, b); else this.index.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number): void { this.tri(a, b, c); this.tri(a, c, d); }

  /** Texture coordinates inside the cell for a place given in metres, never leaving the cell. */
  private patch(length: number, girth: number): (a: number, b: number) => [number, number] {
    const c = this.cell, pad = 0.012;
    const su = Math.min(1, length / c.metres), sv = Math.min(1, girth / c.metres);
    // Every part takes another piece of the painted surface, so that no scratch repeats side by side.
    this.slip = (this.slip + 0.381966) % 1;
    const ou = (1 - su) * this.slip, ov = (1 - sv) * ((this.slip * 7.13) % 1);
    const span = 1 - 2 * pad;
    return (a, b) => [c.u + c.w * (pad + span * (ou + a * su)), c.v + c.h * (pad + span * (ov + b * sv))];
  }

  /**
   * A turned or tapered part along x. Where the outline turns sharply the edge stays sharp.
   * `sides` 4 makes a square bar.
   */
  turned(stops: readonly Stop[], sides = 10, caps = true): this {
    const n = stops.length, first = stops[0], last = stops[n - 1];
    const span = last.x - first.x || 1e-6;
    let widest = 0;
    for (const s of stops) widest = Math.max(widest, s.r, s.q ?? s.r);
    const uv = this.patch(Math.abs(span), widest * Math.PI);
    const flat = sides <= 4;
    // Slope of the outline on each stretch, as a normal in the (along, outwards) plane.
    const slope: [number, number][] = [];
    for (let i = 0; i < n - 1; i++) {
      const dx = stops[i + 1].x - stops[i].x, dr = stops[i + 1].r - stops[i].r;
      const l = Math.hypot(dx, dr) || 1;
      slope.push([-dr / l, dx / l]);
    }
    // An edge is worn where the outline turns outwards sharply, or ends in a lid.
    const proud = stops.map((s, i) => {
      if (flat) return 0.42;
      if (i === 0 || i === n - 1) return caps && s.r > 0.008 ? 1 : 0;
      const a = slope[i - 1], b = slope[i];
      return a[0] * b[0] + a[1] * b[1] < CREASE && a[1] * b[0] - a[0] * b[1] > 0 ? 1 : 0;
    });
    const ring = (s: Stop, along: number, out: number, worn: number): number => {
      let start = -1;
      const q = s.q ?? s.r, most = Math.max(s.r, q);
      // An oval's normal leans towards its flat side.
      const wide = most > 1e-4 ? q / most : 1, high = most > 1e-4 ? s.r / most : 1;
      for (let k = 0; k <= sides; k++) {
        const pair = flat ? 2 : 1;
        for (let e = 0; e < pair; e++) {
          const a = (k / sides) * Math.PI * 2 + (flat ? Math.PI / 4 : 0);
          const na = flat ? ((k + (e ? 0.5 : -0.5)) / sides) * Math.PI * 2 + Math.PI / 4 : a;
          const c = Math.cos(a), d = Math.sin(a);
          const [u, v] = uv((s.x - first.x) / span, k / sides);
          const id = this.point(s.x, (s.y ?? 0) + c * s.r, (s.z ?? 0) + d * q,
            along, out * Math.cos(na) * wide, out * Math.sin(na) * high, u, v, 1, worn);
          if (start < 0) start = id;
        }
      }
      return start;
    };
    for (let i = 0; i < n - 1; i++) {
      const [ax, ay] = slope[i];
      let a0 = ax, o0 = ay, a1 = ax, o1 = ay;
      if (i > 0) { const p = slope[i - 1]; if (p[0] * ax + p[1] * ay > CREASE) { a0 += p[0]; o0 += p[1]; } }
      if (i < n - 2) { const p = slope[i + 1]; if (p[0] * ax + p[1] * ay > CREASE) { a1 += p[0]; o1 += p[1]; } }
      // On long stretches the wear ends a finger's breadth from the edge.
      const A = stops[i], B = stops[i + 1], reach = 0.035 / Math.hypot(B.x - A.x, B.r - A.r), wa = proud[i], wb = proud[i + 1];
      const cuts = [0];
      if (!flat && reach < 0.35) { if (wa) cuts.push(reach); if (wb) cuts.push(1 - reach); }
      cuts.push(1);
      let p = -1;
      for (const t of cuts) {
        const h = 1 - t, l = Math.hypot(a0 * h + a1 * t, o0 * h + o1 * t);
        const at: Stop = t === 0 ? A : t === 1 ? B : { x: A.x * h + B.x * t, r: A.r * h + B.r * t, q: (A.q ?? A.r) * h + (B.q ?? B.r) * t, y: (A.y ?? 0) * h + (B.y ?? 0) * t, z: (A.z ?? 0) * h + (B.z ?? 0) * t };
        const q = ring(at, (a0 * h + a1 * t) / l, (o0 * h + o1 * t) / l, t === 0 ? wa : t === 1 ? wb : cuts.length > 2 ? 0 : wa * h + wb * t);
        if (p >= 0) for (let k = 0; k < sides; k++) {
          const j = flat ? k * 2 + 1 : k, j2 = j + 1;
          this.quad(p + j, p + j2, q + j2, q + j);
        }
        p = q;
      }
    }
    if (caps) {
      if (first.r > 1e-3) this.lid(first, sides, -1, uv);
      if (last.r > 1e-3) this.lid(last, sides, 1, uv);
    }
    return this;
  }

  private lid(s: Stop, sides: number, way: number, uv: (a: number, b: number) => [number, number]): void {
    const q = s.q ?? s.r, turn = sides <= 4 ? Math.PI / 4 : 0;
    const [cu, cv] = uv(0.5, 0.5);
    const mid = this.point(s.x, s.y ?? 0, s.z ?? 0, way, 0, 0, cu, cv);
    let prev = -1;
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2 + turn, c = Math.cos(a), d = Math.sin(a);
      const [u, v] = uv(0.5 + c * 0.2, 0.5 + d * 0.2);
      const id = this.point(s.x, (s.y ?? 0) + c * s.r, (s.z ?? 0) + d * q, way, 0, 0, u, v, 1, 0.55);
      if (prev >= 0) { if (way > 0) this.tri(mid, prev, id); else this.tri(mid, id, prev); }
      prev = id;
    }
  }

  /**
   * A plate lying in the xz plane, seen from above as `outline` (going round so that it turns from
   * x towards z), with broken edges so that light catches them.
   */
  plate(outline: readonly (readonly [number, number])[], thick: number, bevel: number, y = 0): this {
    const n = outline.length;
    let cx = 0, cz = 0, reach = 0;
    for (const p of outline) { cx += p[0] / n; cz += p[1] / n; }
    for (const p of outline) reach = Math.max(reach, Math.hypot(p[0] - cx, p[1] - cz));
    const uv = this.patch(reach * 2, reach * 2);
    const at = (p: readonly [number, number]): [number, number] => uv(0.5 + (p[0] - cx) / (2 * reach), 0.5 + (p[1] - cz) / (2 * reach));
    const inset = outline.map((p, i) => {
      const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n];
      const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
      return { x: p[0], z: p[1], nx: tz / l, nz: -tx / l };
    });
    const half = thick / 2;
    for (const way of [1, -1]) {
      const [cu, cv] = at([cx, cz]);
      const mid = this.point(cx, y + half * way, cz, 0, way, 0, cu, cv);
      const flat: number[] = [], rim: number[] = [], low: number[] = [];
      inset.forEach((p, i) => {
        const [u, v] = at(outline[i]);
        flat.push(this.point(p.x - p.nx * bevel, y + half * way, p.z - p.nz * bevel, 0, way, 0, u, v, 1, 0.8));
        rim.push(this.point(p.x, y + (half - bevel) * way, p.z, p.nx, 0.7 * way, p.nz, u, v, 1, 1));
        low.push(this.point(p.x, y, p.z, p.nx, 0, p.nz, u, v, 0.8, 0.3));
      });
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n;
        if (way > 0) {
          this.tri(mid, flat[k], flat[i]);
          this.quad(flat[i], flat[k], rim[k], rim[i]);
          this.quad(rim[i], rim[k], low[k], low[i]);
        } else {
          this.tri(mid, flat[i], flat[k]);
          this.quad(flat[k], flat[i], rim[i], rim[k]);
          this.quad(rim[k], rim[i], low[i], low[k]);
        }
      }
    }
    return this;
  }

  /** A box with broken edges, centred on the placement. */
  block(w: number, h: number, d: number, bevel = 0.012): this {
    const x = w / 2, z = d / 2, c = Math.min(bevel * 1.5, x * 0.6, z * 0.6);
    return this.plate([[x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c], [-x + c, -z], [x - c, -z]], h, Math.min(bevel, h * 0.4));
  }

  /** A curved sheet from a grid of points, with normals from its neighbours. `flip` turns it over. */
  sheet(nu: number, nv: number, at: (i: number, j: number, out: number[]) => void,
    uv: (i: number, j: number) => [number, number], flip = false, shade?: (i: number, j: number) => number, worn?: (i: number, j: number) => number): this {
    const grid = new Float64Array((nu + 1) * (nv + 1) * 3), p = [0, 0, 0];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      at(i, j, p);
      grid.set(p, (j * (nu + 1) + i) * 3);
    }
    const g = (i: number, j: number, k: number): number => grid[(j * (nu + 1) + i) * 3 + k];
    const base = this.pos.length / 3, way = flip ? -1 : 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(nu, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1);
      const ax = g(i1, j, 0) - g(i0, j, 0), ay = g(i1, j, 1) - g(i0, j, 1), az = g(i1, j, 2) - g(i0, j, 2);
      const bx = g(i, j1, 0) - g(i, j0, 0), by = g(i, j1, 1) - g(i, j0, 1), bz = g(i, j1, 2) - g(i, j0, 2);
      const [u, v] = uv(i, j);
      this.point(g(i, j, 0), g(i, j, 1), g(i, j, 2),
        way * (ay * bz - az * by), way * (az * bx - ax * bz), way * (ax * by - ay * bx), u, v, shade ? shade(i, j) : 1, worn ? worn(i, j) : 0);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      if (flip) { this.tri(a, c, b); this.tri(b, c, d); } else { this.tri(a, b, c); this.tri(b, d, c); }
    }
    return this;
  }

  /** Texture coordinates of a sheet laid on the current cell. */
  spread(nu: number, nv: number, length: number, width: number): (i: number, j: number) => [number, number] {
    const uv = this.patch(length, width);
    return (i, j) => uv(j / nv, i / nu);
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    const count = this.pos.length / 3;
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(this.uvs), 2));
    g.setAttribute("color", new BufferAttribute(new Uint8Array(this.tone), 3, true));
    g.setAttribute("skinIndex", new BufferAttribute(new Uint8Array(this.bones), 4));
    g.setAttribute("skinWeight", new BufferAttribute(new Float32Array(this.weights), 4));
    g.setIndex(new BufferAttribute(count > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1));
    return g;
  }
}
