// Builds everything that is hard: hull, bones, joints, rods, legs. All of it ends up in one mesh
// whose parts are bound to joints, so the whole machine costs a single draw call.
//
// The same plans are built three times: in full, for close by; as they look from where one flies, without
// what is smaller there than a pixel or two; and once more very plainly, only to throw a shadow.
import { BufferAttribute, BufferGeometry } from "three";
import { copy, frame, place, type Frame } from "./frame";

/** A piece of the painted sheet, in texture coordinates. `metres` is how much surface it shows. */
export interface Cell { u: number; v: number; w: number; h: number; metres: number }

/** One stop along a turned or tapered part: radius `r` upwards, `q` sideways, moved by y and z. */
export interface Stop { x: number; r: number; q?: number; y?: number; z?: number }

/** How much of a part is built. */
export const FULL = 0, AFAR = 1, CAST = 2;

const CREASE = Math.cos(34 * Math.PI / 180);

export class Solid {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uvs: number[] = [];
  private readonly tone: number[] = [];
  private readonly bones: number[] = [];
  private readonly weights: number[] = [];
  private index: number[] = [];
  private shadow: Solid | null = null;

  /**
   * `seen` (m) is what one can just make out from where one flies: a pixel and a half. `spare` (m) says how far a
   * plainer form may lie beside the true one, where that is not simply a share of it; also for the full form then.
   */
  constructor(readonly detail = FULL, private readonly seen = 0, private readonly spare = 0) {}
  /** Also what is this much thinner than usual throws a shadow: feet that stand on the sand. */
  thin = 1;
  /** Parts of which only one set is shown at a time: triangles by name. */
  readonly variants = new Map<string, number[]>();
  /** Parts that only show at times, any number of them together: they cost nothing while they do not. */
  readonly extras = new Map<string, number[]>();

  /** Everything added from now on hangs on this joint. */
  bone = 0;
  /** Builds the left side: seen in a mirror. */
  mirror = false;
  /** Shade from neighbouring parts, 0 to 1. */
  shade = 1;
  /** How much of the lamp's light it shows (0 to 1): the lamp itself 1, what stands in its light less. By place in its joint's space. */
  glow: number | ((x: number, y: number, z: number) => number) = 0;
  cell: Cell = { u: 0, v: 0, w: 1, h: 1, metres: 1 };
  /** Where parts are placed, in the joint's space. */
  readonly at: Frame = frame();
  /** For parts that bend: which joint a place (x, z, and how high) hangs on, and the next joint's share of it. */
  bend: ((x: number, z: number, y: number) => { bone: number; next: number }) | null = null;
  /** Its cockpit can be opened: what lies under the glass hangs on a joint of its own. */
  opens = false;
  /** The way between two joints of what bends (in its own measure): there it needs a ring at the least. */
  every = 0;
  private slip = 0;

  get triangles(): number { return this.index.length / 3; }

  /** How far a plainer form may lie beside the true one (m). */
  private get slack(): number { return this.spare || this.seen * (this.detail === CAST ? 1 : 0.3); }
  /** Corners for a round part of this radius. */
  private corners(r: number, most: number): number {
    if ((this.detail === FULL && !this.spare) || most <= 4) return most;
    return Math.min(most, Math.max(this.detail === CAST ? 3 : 4, Math.ceil(Math.PI / Math.acos(Math.max(0, 1 - this.slack / Math.max(r, this.slack))))));
  }

  /** What `build` adds only shows when this name is chosen. */
  variant(name: string, build: () => void): void { this.apart(this.variants, name, build); }
  /** What `build` adds only shows while this name is among those that are. */
  extra(name: string, build: () => void): void { this.apart(this.extras, name, build); }
  private apart(into: Map<string, number[]>, name: string, build: () => void): void {
    const kept = this.index;
    this.index = [];
    build();
    into.set(name, this.index);
    this.index = kept;
  }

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
    const glow = typeof this.glow === "number" ? this.glow : this.glow(px * side, m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]);
    this.tone.push(t, Math.round(255 * Math.min(1, Math.max(0, worn))), Math.round(255 * Math.min(1, Math.max(0, glow))));
    if (this.bend) {
      const b = this.bend(px, m[2] * x + m[5] * y + m[8] * z + m[11], m[1] * x + m[4] * y + m[7] * z + m[10]);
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
    const span = stops[stops.length - 1].x - stops[0].x || 1e-6;
    let widest = 0;
    for (const s of stops) widest = Math.max(widest, s.r, s.q ?? s.r);
    const uv = this.patch(Math.abs(span), widest * Math.PI);
    const flat = sides <= 4, { detail, seen } = this;
    if (detail !== FULL) {
      // What is thinner than can be seen only stays if it is long, like a wire. A shadow only takes what is thick.
      if (detail === CAST ? 2 * widest < 2.1 * seen * this.thin : 2 * widest < seen && Math.abs(span) < 3 * seen) return this;
      stops = this.plainer(stops);
      if (!flat) sides = this.corners(widest, sides);
      caps = caps && detail === AFAR && widest > seen;
    } else if (this.spare && !flat) sides = this.corners(widest, sides);
    const n = stops.length, first = stops[0], last = stops[n - 1];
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
      if (!flat && detail === FULL && reach < 0.35 && !(this.spare && widest < 0.05)) { if (wa) cuts.push(reach); if (wb) cuts.push(1 - reach); }
      cuts.push(1);
      let p = -1;
      for (const t of cuts) {
        const h = 1 - t, l = Math.hypot(a0 * h + a1 * t, o0 * h + o1 * t);
        const at: Stop = t === 0 ? A : t === 1 ? B : { x: A.x * h + B.x * t, r: A.r * h + B.r * t, q: (A.q ?? A.r) * h + (B.q ?? B.r) * t, y: (A.y ?? 0) * h + (B.y ?? 0) * t, z: (A.z ?? 0) * h + (B.z ?? 0) * t };
        const worn = t === 0 ? wa : t === 1 ? wb : cuts.length > 2 ? 0 : wa * h + wb * t;
        // (Without the cut the wear would run over all of it: only its share is left.)
        const q = ring(at, (a0 * h + a1 * t) / l, (o0 * h + o1 * t) / l, detail === FULL || flat ? worn : worn * Math.min(1, reach));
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

  /** The outline of a turned part without the stops that hardly change it. What bends keeps enough to bend at. */
  private plainer(stops: readonly Stop[]): readonly Stop[] {
    const n = stops.length, { slack } = this, keep = new Uint8Array(n);
    const off = (a: Stop, b: Stop, p: Stop): number => {
      const t = Math.abs(b.x - a.x) > 1e-6 ? (p.x - a.x) / (b.x - a.x) : 0.5, on = (u: number, v: number, w: number): number => Math.abs(u + (v - u) * t - w);
      return Math.max(on(a.r, b.r, p.r), on(a.q ?? a.r, b.q ?? b.r, p.q ?? p.r), on(a.y ?? 0, b.y ?? 0, p.y ?? 0), on(a.z ?? 0, b.z ?? 0, p.z ?? 0));
    };
    const split = (i: number, j: number): void => {
      let most = 0, at = -1;
      for (let k = i + 1; k < j; k++) { const d = off(stops[i], stops[j], stops[k]); if (d > most) { most = d; at = k; } }
      if (at > 0 && most > slack) { keep[at] = 1; split(i, at); split(at, j); }
    };
    keep[0] = keep[n - 1] = 1;
    split(0, n - 1);
    if (this.bend && this.every) for (let i = 0, k = 1; k < n; k++) { if (keep[k]) i = k; else if (Math.abs(stops[Math.min(n - 1, k + 1)].x - stops[i].x) > this.every * 1.001) { keep[k] = 1; i = k; } }
    return stops.filter((_, i) => keep[i]);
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
    const { detail, seen } = this;
    if (detail !== FULL) {
      if (reach * 2 < seen * (detail === CAST ? 4 : 1)) return this;
      // Two faces, and a rim if it can be seen.
      const line = this.rounder(outline), m = line.length, faces: number[][] = [];
      for (const way of [1, -1]) {
        const [cu, cv] = at([cx, cz]), mid = this.point(cx, y + thick / 2 * way, cz, 0, way, 0, cu, cv);
        const rim = line.map((p) => { const [u, v] = at(p); return this.point(p[0], y + thick / 2 * way, p[1], 0, way, 0, u, v, 1, 0.8); });
        for (let i = 0; i < m; i++) { const k = (i + 1) % m; if (way > 0) this.tri(mid, rim[k], rim[i]); else this.tri(mid, rim[i], rim[k]); }
        faces.push(rim);
      }
      if (thick > 0.6 * seen) {
        const low = [1, -1].map((way) => line.map((p, i) => {
          const a = line[(i + m - 1) % m], b = line[(i + 1) % m], tx = b[0] - a[0], tz = b[1] - a[1], [u, v] = at(p);
          return this.point(p[0], y + thick / 2 * way, p[1], tz, 0, -tx, u, v, 0.85, 0.3);
        }));
        for (let i = 0; i < m; i++) { const k = (i + 1) % m; this.quad(low[0][i], low[0][k], low[1][k], low[1][i]); }
      }
      return this;
    }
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

  /** An outline without the corners that hardly change it. */
  private rounder(outline: readonly (readonly [number, number])[]): (readonly [number, number])[] {
    const line = [...outline], { slack } = this;
    for (let i = 0; line.length > 4 && i < line.length;) {
      const n = line.length, a = line[(i + n - 1) % n], b = line[(i + 1) % n], p = line[i], x = b[0] - a[0], z = b[1] - a[1];
      if (Math.abs((p[0] - a[0]) * z - (p[1] - a[1]) * x) / (Math.hypot(x, z) || 1) < slack) line.splice(i, 1); else i++;
    }
    return line;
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
    const base = this.pos.length / 3, way = flip ? -1 : 1, { detail } = this;
    if (detail === CAST) {
      let low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9];
      for (let q = 0; q < grid.length; q++) { low[q % 3] = Math.min(low[q % 3], grid[q]); high[q % 3] = Math.max(high[q % 3], grid[q]); }
      if (Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) < 9 * this.seen) return this;
    }
    // From afar only the rows and columns that make a difference, in form or in shade.
    const tone = (i: number, j: number): number => detail === CAST ? 0 : (shade ? shade(i, j) : 1) * 3 + (worn ? worn(i, j) : 0);
    const I = this.telling(nu, nv, g, tone, false), J = this.telling(nv, nu, (j, i, k) => g(i, j, k), (j, i) => tone(i, j), this.bend !== null);
    for (const j of J) for (const i of I) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(nu, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1);
      const ax = g(i1, j, 0) - g(i0, j, 0), ay = g(i1, j, 1) - g(i0, j, 1), az = g(i1, j, 2) - g(i0, j, 2);
      const bx = g(i, j1, 0) - g(i, j0, 0), by = g(i, j1, 1) - g(i, j0, 1), bz = g(i, j1, 2) - g(i, j0, 2);
      const [u, v] = uv(i, j);
      this.point(g(i, j, 0), g(i, j, 1), g(i, j, 2),
        way * (ay * bz - az * by), way * (az * bx - ax * bz), way * (ax * by - ay * bx), u, v, shade ? shade(i, j) : 1, worn ? worn(i, j) : 0);
    }
    const wide = I.length;
    for (let j = 0; j < J.length - 1; j++) for (let i = 0; i < wide - 1; i++) {
      const a = base + j * wide + i, b = a + 1, c = a + wide, d = c + 1;
      if (flip) { this.tri(a, c, b); this.tri(b, c, d); } else { this.tri(a, b, c); this.tri(b, d, c); }
    }
    return this;
  }

  /** Of `n` + 1 columns of a grid those without which it would look different. */
  private telling(n: number, m: number, at: (i: number, j: number, k: number) => number, tone: (i: number, j: number) => number, bends: boolean): number[] {
    const out = [0], { slack } = this;
    if (this.detail === FULL && !this.spare) { for (let i = 1; i <= n; i++) out.push(i); return out; }
    /** Whether column i lies close enough to the straight way from a to b. */
    const near = (a: number, b: number, i: number): boolean => {
      for (let j = 0; j <= m; j++) {
        let dot = 0, long = 0;
        for (let k = 0; k < 3; k++) { const d = at(b, j, k) - at(a, j, k); dot += (at(i, j, k) - at(a, j, k)) * d; long += d * d; }
        const t = long > 1e-12 ? Math.min(1, Math.max(0, dot / long)) : 0;
        let far = 0;
        for (let k = 0; k < 3; k++) far += (at(a, j, k) + (at(b, j, k) - at(a, j, k)) * t - at(i, j, k)) ** 2;
        if (far > slack * slack || Math.abs(tone(a, j) + (tone(b, j) - tone(a, j)) * t - tone(i, j)) > 0.45) return false;
      }
      return true;
    };
    for (let a = 0; a < n;) {
      let b = a + 1;
      grow: while (b < n && (!bends || b < a + 2)) { for (let i = a + 1; i <= b; i++) if (!near(a, b + 1, i)) break grow; b++; }
      out.push(a = b);
    }
    return out;
  }

  /** Texture coordinates of a sheet laid on the current cell. */
  spread(nu: number, nv: number, length: number, width: number): (i: number, j: number) => [number, number] {
    const uv = this.patch(length, width);
    return (i, j) => uv(j / nv, i / nu);
  }

  /** Darkens every point by what stands round it: `open` says how much of the light reaches a place (0 to 1). `rest` is where a joint is when nothing moves. */
  soften(open: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number, rest: (bone: number) => Frame): void {
    const { pos, nor } = this;
    for (let i = 0, n = pos.length / 3; i < n; i++) {
      const f = rest(this.bones[i * 4]), k = i * 3, x = pos[k], y = pos[k + 1], z = pos[k + 2], a = nor[k], b = nor[k + 1], c = nor[k + 2];
      this.tone[k] = Math.round(this.tone[k] * open(f[0] * x + f[3] * y + f[6] * z + f[9], f[1] * x + f[4] * y + f[7] * z + f[10], f[2] * x + f[5] * y + f[8] * z + f[11],
        f[0] * a + f[3] * b + f[6] * c, f[1] * a + f[4] * b + f[7] * c, f[2] * a + f[5] * b + f[8] * c));
    }
  }

  /** Lets another one throw the shadow for this. */
  castBy(shadow: Solid): this { this.shadow = shadow; return this; }

  /** With `show`, which chooses one of the variants, `wear`, which names the extras, and `cast`, which turns to the triangles for the shadow and back. */
  geometry(): BufferGeometry & { show(name: string): void; wear(names: readonly string[]): void; cast(on: boolean): void } {
    const other = this.shadow, own = this.pos.length / 3, all = (what: (s: Solid) => number[]): number[] => other ? what(this).concat(what(other)) : what(this);
    const g = new BufferGeometry(), pos = all((s) => s.pos), count = pos.length / 3;
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(all((s) => s.nor)), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(all((s) => s.uvs)), 2));
    g.setAttribute("color", new BufferAttribute(new Uint8Array(all((s) => s.tone)), 3, true));
    g.setAttribute("skinIndex", new BufferAttribute(new Uint8Array(all((s) => s.bones)), 4));
    g.setAttribute("skinWeight", new BufferAttribute(new Float32Array(all((s) => s.weights)), 4));
    // First what is always there, then room for the largest of the variants and for all extras; and the same again for the shadow, of whose extras few are built.
    const parts = [this, ...(other ? [other] : [])].map((s, i) => {
      const add = (list: readonly number[]): number[] => i ? list.map((v) => v + own) : list as number[];
      let room = 0;
      for (const v of s.variants.values()) room = Math.max(room, v.length);
      for (const v of s.extras.values()) room += v.length;
      return { fixed: add(s.index), room, variants: new Map([...s.variants].map(([k, v]) => [k, add(v)])), extras: new Map([...s.extras].map(([k, v]) => [k, add(v)])), from: 0, count: s.index.length };
    });
    let length = 0;
    for (const p of parts) { p.from = length; length += p.fixed.length + p.room; }
    const index = count > 65535 ? new Uint32Array(length) : new Uint16Array(length), buffer = new BufferAttribute(index, 1);
    for (const p of parts) index.set(p.fixed, p.from);
    g.setIndex(buffer);
    const turn = (p: typeof parts[number]): void => g.setDrawRange(p.from, p.count);
    turn(parts[0]);
    let chosen = "", worn: readonly string[] = [];
    const lay = (): void => {
      parts.forEach((p) => {
        p.count = p.fixed.length;
        for (const v of [p.variants.get(chosen), ...worn.map((name) => p.extras.get(name))]) if (v) { index.set(v, p.from + p.count); p.count += v.length; }
      });
      buffer.needsUpdate = true;
      turn(parts[0]);
    };
    return Object.assign(g, {
      show(name: string): void { chosen = name; lay(); },
      wear(names: readonly string[]): void { worn = names; lay(); },
      cast(on: boolean): void { turn(parts[on ? parts.length - 1 : 0]); },
    });
  }
}
