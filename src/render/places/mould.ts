// The points of a place: everything that lies there ends up in one mesh, twice: plainly, for from afar, and in full for
// whoever stands before it. What is torn is not cut here but tells how far each point is from where it is torn; the
// shader frays it there.
import type { BufferGeometry } from "three";
import type { Frame } from "../craft/frame";

/** What something is made of. */
export const HULL = 0, HARD = 1, CLOTH = 2, WOOD = 3, SAND = 4, GLASS = 5, MIRROR = 6, BIRD = 7;
/** Room for this many points and corners in one place, both forms together. */
export const POINTS = 62000, CORNERS = 330000;
/** Whole: nothing of it is torn anywhere near. */
export const WHOLE = 9;

/** What a point is told before it is laid down, in the space of what it belongs to. */
export interface Point {
  x: number; y: number; z: number; nx: number; ny: number; nz: number;
  /** On the painted sheet; or metres along and across for what is not painted. */
  u: number; v: number;
  /** Metres to where it is torn, less than 0 past it. How far cloth swings here (m, up to 1). */
  left: number; sway: number;
  /** Light that gets there, and how worn an edge is, 0 to 1. */
  shade: number; worn: number;
}

/** Which corners of a mesh are for what: from, to. */
export interface Parts {
  /** All of it for whoever stands before it, and what one sees of it from afar. The birds have to go along with either. */
  near: [number, number]; far: [number, number];
  birds: [number, number];
  /** What throws shadows. */
  cast: [number, number];
}

export class Mould {
  readonly at: Float32Array<ArrayBuffer>;
  /** The normal, and how far it swings. */
  readonly normal: Int8Array<ArrayBuffer>;
  /** u, v, what is left, height over the sand. */
  readonly on: Float32Array<ArrayBuffer>;
  /** What it is, shade, wear, age. */
  readonly how: Uint8Array<ArrayBuffer>;
  readonly index: Uint16Array<ArrayBuffer>;
  points = 0; corners = 0;
  /** For whoever stands before it; otherwise for from afar. */
  fine = true;
  age = 0;
  /** Which quarter of the painted sheets the aircraft has (0 to 3). */
  sheet = 0;
  private mirror = false; private c = 1; private s = 0;
  constructor(private readonly room = POINTS, private readonly most = CORNERS) {
    this.at = new Float32Array(room * 3); this.normal = new Int8Array(room * 4); this.on = new Float32Array(room * 4); this.how = new Uint8Array(room * 4); this.index = new Uint16Array(most);
  }
  /** Height of the sand in the place's own space. */
  ground: (x: number, z: number) => number = () => 0;
  /** How the open sand rises there along the own x and z, without what has been blown against the thing. */
  slope: readonly [number, number] = [0, 0];
  /** Points up to here tell how large it is: those of one of its forms. */
  body = 0;
  /** Points and corners that found no room. */
  lost = 0;

  /** Begins anew. Everything is given in the space of the place and kept as it lies in the world, round the same zero: turned, and as in a mirror if `mirror`. */
  clear(turn: number, mirror: boolean): void { this.points = this.corners = this.lost = 0; this.c = Math.cos(turn); this.s = Math.sin(turn); this.mirror = mirror; }

  /** The sand the thing lies on, in the world's directions round it: `sand` with its mounds, `open` without them. */
  lie(sand: (x: number, z: number) => number, open: (x: number, z: number) => number): void {
    const { c, s } = this, side = this.mirror ? -1 : 1, E = 4, x = (open(E, 0) - open(-E, 0)) / (2 * E), z = (open(0, E) - open(0, -E)) / (2 * E);
    this.ground = (a, b) => sand(c * a * side - s * b, s * a * side + c * b);
    this.slope = [(c * x + s * z) * side, c * z - s * x];
  }
  /** A place in the world's directions (as in `at`) back in the own space. */
  own(k: number): [number, number, number] { const x = this.at[k * 3], z = this.at[k * 3 + 2]; return [(this.c * x + this.s * z) * (this.mirror ? -1 : 1), this.at[k * 3 + 1], this.c * z - this.s * x]; }

  /** One more point, as it lies in the place. */
  put(p: Point, what: number, told?: readonly number[]): number {
    if (this.points >= this.room) { this.lost++; return this.room - 1; }
    const k = this.points++, l = 127 / (Math.hypot(p.nx, p.ny, p.nz) || 1), a = k * 3, b = k * 4, side = this.mirror ? -1 : 1, { c, s } = this;
    this.at[a] = c * p.x * side - s * p.z; this.at[a + 1] = p.y; this.at[a + 2] = s * p.x * side + c * p.z;
    this.normal[b] = (c * p.nx * side - s * p.nz) * l; this.normal[b + 1] = p.ny * l; this.normal[b + 2] = (s * p.nx * side + c * p.nz) * l; this.normal[b + 3] = 127 * Math.min(1, Math.max(0, p.sway));
    if (told) this.on.set(told, b); else { this.on[b] = p.u; this.on[b + 1] = p.v; this.on[b + 2] = p.left; this.on[b + 3] = p.y - this.ground(p.x, p.z); }
    // (The quarter goes along with what it is.)
    this.how[b] = what + 16 * this.sheet; this.how[b + 1] = 255 * Math.min(1, Math.max(0, p.shade)); this.how[b + 2] = 255 * Math.min(1, Math.max(0, p.worn)); this.how[b + 3] = 255 * this.age;
    return k;
  }
  tri(a: number, b: number, c: number): void {
    if (this.corners + 3 > this.most) { this.lost++; return; }
    this.index[this.corners++] = a; this.index[this.corners++] = this.mirror ? c : b; this.index[this.corners++] = this.mirror ? b : c;
  }

  private readonly map = new Int32Array(70000);
  private readonly held: Point[] = [];
  /**
   * Takes over a piece of a mesh. `lay` is given every point as it was built (in `p`) with its number, and leaves it
   * as it lies in the place; what it gives back is what it is made of, or -1 to leave it out. What is torn off or deep
   * under the sand is left out.
   */
  take(g: BufferGeometry, lay: (p: Point, k: number) => number): void { for (const _ of this.taking(g, lay)) { /* all in one */ } }
  /** The same in small steps. */
  *taking(g: BufferGeometry, lay: (p: Point, k: number) => number): Generator<void> {
    const pos = g.getAttribute("position"), nor = g.getAttribute("normal"), uv = g.getAttribute("uv"), index = g.index!, n = pos.count, tone = g.getAttribute("color");
    while (this.held.length < n) this.held.push({ x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, u: 0, v: 0, left: 0, sway: 0, shade: 1, worn: 0 });
    const what = new Int8Array(n), { held, map } = this;
    for (let k = 0; k < n; k++) {
      const p = held[k];
      p.x = pos.getX(k); p.y = pos.getY(k); p.z = pos.getZ(k); p.nx = nor.getX(k); p.ny = nor.getY(k); p.nz = nor.getZ(k); p.u = uv.getX(k); p.v = uv.getY(k);
      p.left = WHOLE; p.sway = 0; p.shade = tone ? tone.getX(k) : 1; p.worn = tone ? tone.getY(k) : 0;
      what[k] = lay(p, k); map[k] = -1;
      if (k % STEP === STEP - 1) yield;
    }
    const { start, count } = g.drawRange, end = Math.min(index.count, start + count), id = (k: number): number => map[k] < 0 ? map[k] = this.put(held[k], what[k]) : map[k];
    const gone = (k: number): boolean => held[k].left < FRAY;
    for (let i = start; i < end; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
      if (what[a] < 0 || what[b] < 0 || what[c] < 0 || (gone(a) && gone(b) && gone(c))) continue;
      const p = held[a], q = held[b], r = held[c], x = (p.x + q.x + r.x) / 3, z = (p.z + q.z + r.z) / 3;
      if (Math.max(p.y, q.y, r.y) < this.ground(x, z) - DEEP) continue;
      this.tri(id(a), id(b), id(c));
      if (i % (STEP * 6) === STEP * 6 - 3) yield;
    }
  }
  /** Points for each other as many as `f` gives: nu by nv pieces, normals from the neighbours. `f` fills the point. */
  net(nu: number, nv: number, what: number, f: (u: number, v: number, p: Point) => void): void {
    const row = nu + 1, all: Point[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p: Point = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: WHOLE, sway: 0, shade: 1, worn: 0 }; f(i / nu, j / nv, p); all.push(p); }
    const first = this.points;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = all[j * row + Math.max(0, i - 1)], b = all[j * row + Math.min(nu, i + 1)], c = all[Math.max(0, j - 1) * row + i], d = all[Math.min(nv, j + 1) * row + i], p = all[j * row + i];
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - c.x, vy = d.y - c.y, vz = d.z - c.z;
      p.nx = vy * uz - vz * uy; p.ny = vz * ux - vx * uz; p.nz = vx * uy - vy * ux;
      if (Math.hypot(p.nx, p.ny, p.nz) < 1e-9) p.ny = 1;
      this.put(p, what);
    }
    if (this.points - first !== all.length) return;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const o = j * row + i, p = all[o], q = all[o + 1], r = all[o + row], s = all[o + row + 1];
      if (p.left < FRAY && q.left < FRAY && r.left < FRAY && s.left < FRAY) continue;
      if (Math.max(p.y, q.y, r.y, s.y) < this.ground(p.x, p.z) - DEEP) continue;
      this.tri(first + o, first + o + row, first + o + 1); this.tri(first + o + 1, first + o + row, first + o + row + 1);
    }
  }
}
/** Points in one step. */
const STEP = 420;
/** Past this nothing is left of anything, however it frays (m); and what lies deeper under the sand than this is never seen. */
const FRAY = -0.3, DEEP = 0.25;
/** Less than this is left where there is a hole on the whole. */
export const FRAYED = 0;

/** A point and its normal moved by a frame. */
export function carry(p: Point, f: Frame): void {
  const { x, y, z, nx, ny, nz } = p;
  p.x = f[0] * x + f[3] * y + f[6] * z + f[9]; p.y = f[1] * x + f[4] * y + f[7] * z + f[10]; p.z = f[2] * x + f[5] * y + f[8] * z + f[11];
  p.nx = f[0] * nx + f[3] * ny + f[6] * nz; p.ny = f[1] * nx + f[4] * ny + f[7] * nz; p.nz = f[2] * nx + f[5] * ny + f[8] * nz;
}
