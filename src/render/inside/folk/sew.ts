// The tailor's table. Everything the people inside wear is a net bent into shape, laid twice: finely for close by, plainly for farther off. Each
// piece (a robe, a hood, a mask) is cut once and kept; whoever comes in gets the pieces that belong to them, copied together (index.ts).
import { mirrored, SKIRT, WAIST, AT_HIPS } from "./form";
import { foldAt, placed, FALLS, BODICE, WOUND, type FieldName, type Folds } from "./weave";

/** What something is made of (the shader knows how each looks), and which of the five dyes it has. */
export const WOOL = 0, THIN = 1, LEATHER = 2, BRASS = 3, GLASS = 4, GAUZE = 5, WOOD = 6, CLAY = 7, IRON = 8, BANDAGE = 9, GREEN = 10, PLATE = 11, SNOUT = 12, CORD = 13;
export const ROBE = 0, OVER = 1, HEADCLOTH = 2, SASH = 3, UNDER = 4;

/** A point while it is laid: its place (on a net that swings: column, row, metres off it); metres on its cloth; where it lies in a field of folds (0 to 1) and how deep they are (m); the joint it hangs on, the next one and that one's share;
 *  light that gets there, how worn it is (0 to 1); and how far it is from a hem (m). */
export interface Point { x: number; y: number; z: number; u: number; v: number; fu: number; fv: number; deep: number; a: number; b: number; w: number; shade: number; wear: number; edge: number }
export interface Lay { /** Its last column is its first one. */ closed?: boolean; /** The other side is the outer one. */ flip?: boolean; folds?: FieldName; /** A solid thing on a net that swings: laid in metres (right, down, out). */ thing?: boolean }
/** Pieces round and along, near and far. What has none is left out there. */
export type Size = readonly (readonly [number, number])[];
export type Give = (u: number, v: number, p: Point) => void;

export const FORMS = 2;
/** The deepest folds that can be told (m), and the farthest hem. */
export const DEEPEST = 0.064, FARTHEST = 0.5;
const LAYER: Record<FieldName, number> = { skirt: FALLS, cloak: FALLS, trunk: BODICE, sleeve: BODICE, wound: WOUND };
/** A piece: where its points and corners are, for both forms. */
export interface Piece { points: [number, number][]; index: [number, number][] }
export interface Store { at: Float32Array; on: Float32Array; fold: Float32Array; normal: Int8Array; how: Uint8Array; more: Uint8Array; look: Uint8Array; index: Uint32Array; pieces: Map<string, Piece> }

const byte = (v: number): number => Math.round(255 * Math.min(1, Math.max(0, v)));
export class Table {
  private at: number[] = []; private on: number[] = []; private fold: number[] = []; private normal: number[] = []; private how: number[] = []; private more: number[] = []; private look: number[] = []; private index: number[] = [];
  private asked: (() => void)[] = []; private mirror = false;
  readonly pieces = new Map<string, Piece>();
  form = 0;
  constructor(private readonly folds: Folds) {}

  /** Cuts a piece, a net at a time. (Corners count from the piece's own first point.) */
  *piece(name: string, lay: (t: Table) => void): Generator<void> {
    const it: Piece = { points: [], index: [] }; this.pieces.set(name, it);
    for (let form = 0; form < FORMS; form++) {
      const p = this.at.length / 3, i = this.index.length; this.form = form; this.mirror = false; this.first = p; lay(this);
      while (this.asked.length) { this.asked.shift()!(); yield; }
      it.points[form] = [p, this.at.length / 3 - p]; it.index[form] = [i, this.index.length - i];
    }
  }
  private first = 0;
  both(lay: (side: 1 | -1) => void): void { this.mirror = false; lay(1); this.mirror = true; lay(-1); this.mirror = false; }
  net(size: Size, stuff: number, dye: number, f: Give, how: Lay = {}): void {
    const n = size[this.form], { mirror } = this;
    if (n?.[0]) this.asked.push(() => this.lay(n[0], n[1], stuff + 16 * dye, f, how, mirror));
  }
  private lay(nu: number, nv: number, stuff: number, f: Give, { closed = false, flip = false, folds, thing = false }: Lay, mirror: boolean): void {
    const row = nu + 1, first = this.at.length / 3 - this.first, side = mirror ? -1 : 1, n = row * (nv + 1), all: Point[] = [], raw = new Float64Array(n * 3), turn = new Float64Array(n * 3);
    let loose = false;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p: Point = { x: 0, y: 0, z: 0, u: 0, v: 0, fu: 0, fv: 0, deep: 0, a: 0, b: 0, w: 0, shade: 1, wear: 0, edge: FARTHEST }, end = closed && i === nu;
      f(end ? 0 : i / nu, j / nv, p); if (end) { const q = all[all.length - nu], r = all[all.length - 1]; p.u = r.u + (r.u - all[all.length - 2].u); p.fu = q.fu + Math.round(r.fu + (r.fu - all[all.length - 2].fu) - q.fu); }
      all.push(p); loose = p.a >= SKIRT; raw.set([p.x, p.y, p.z], (j * row + i) * 3);
    }
    // Which way it faces: from what lies beside it, before any folds are pressed in.
    const get = (i: number, j: number, k: number): number => raw[(j * row + i) * 3 + k];
    if (loose && !thing) for (let k = 0; k < n; k++) turn[k * 3 + 2] = 1;
    else for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const i0 = closed ? (i - 1 + nu) % nu : Math.max(0, i - 1), i1 = closed ? (i + 1) % nu : Math.min(nu, i + 1); let x = 0, y = 0, z = 0;
      // (At a pole or a sharp edge a neighbour helps out.)
      for (let r = 0; r < 3 && x * x + y * y + z * z < 1e-16; r++) for (const jj of r ? [j + r, j - r] : [j]) {
        if (jj < 0 || jj > nv) continue; const j0 = Math.max(0, jj - 1), j1 = Math.min(nv, jj + 1), ax = get(i1, jj, 0) - get(i0, jj, 0), ay = get(i1, jj, 1) - get(i0, jj, 1), az = get(i1, jj, 2) - get(i0, jj, 2), bx = get(i, j1, 0) - get(i, j0, 0), by = get(i, j1, 1) - get(i, j0, 1), bz = get(i, j1, 2) - get(i, j0, 2);
        x += ay * bz - az * by; y += az * bx - ax * bz; z += ax * by - ay * bx;
      }
      if (x * x + y * y + z * z < 1e-20) y = 1; const l = (flip ? -1 : 1) / Math.sqrt(x * x + y * y + z * z), k = (j * row + i) * 3; turn[k] = x * l; turn[k + 1] = y * l; turn[k + 2] = z * l;
    }
    const layer = folds ? LAYER[folds] : 0;
    for (let k = 0; k < n; k++) {
      const p = all[k], o = k * 3; let { x, y, z } = p; const fv = folds ? placed(folds, p.fv) : 0;
      if (folds && !loose && p.deep > 0) {
        // Folds are pressed into the net itself, as far as it is fine enough to hold them; the picture does the rest.
        const e = 0.4 / nu * (closed ? 1 : 0.5); let h = 0; for (let q = -2; q <= 2; q++) h += foldAt(this.folds, layer, p.fu + q * e * 0.5, fv); const d = p.deep * (h / 5 - 1); x += turn[o] * d; y += turn[o + 1] * d; z += turn[o + 2] * d;
      }
      if (thing) { x /= AT_HIPS; y /= 0.15; }
      const joint = (j: number): number => mirror && j < SKIRT ? mirrored(j) : j, w = byte(p.w);
      this.at.push(x * (loose && !thing ? 1 : side), y, z); this.on.push(p.u, p.v); this.fold.push(p.fu, fv); this.normal.push(Math.round(turn[o] * 127 * side), Math.round(turn[o + 1] * 127), Math.round(turn[o + 2] * 127), 0);
      this.how.push(joint(w > 254 ? p.b : p.a), joint(p.b), w > 254 ? 0 : w, stuff); this.more.push(0, layer, byte(p.deep / DEEPEST), byte(p.edge / FARTHEST)); this.look.push(byte(p.shade), byte(p.wear), 0, 0);
    }
    const turned = flip !== mirror;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * row + i, b = a + 1, c = a + row, d = c + 1; this.face(a, b, c, turned); this.face(b, d, c, turned); }
  }
  /** (Triangles that have shrunk to a line at a pole are left out.) */
  private face(a: number, b: number, c: number, turned: boolean): void {
    const { at, index, first: f } = this, A = (a + f) * 3, B = (b + f) * 3, C = (c + f) * 3, x = at[B] - at[A], y = at[B + 1] - at[A + 1], z = at[B + 2] - at[A + 2], u = at[C] - at[A], v = at[C + 1] - at[A + 1], w = at[C + 2] - at[A + 2];
    if (Math.abs(y * w - z * v) + Math.abs(z * u - x * w) + Math.abs(x * v - y * u) < 1e-9) return;
    if (turned) index.push(a, c, b); else index.push(a, b, c);
  }
  /** All of it as the graphics card wants it, a list at a time. */
  *store(): Generator<void, Store> {
    const { pieces } = this, at = new Float32Array(this.at); yield; const on = new Float32Array(this.on), fold = new Float32Array(this.fold); yield; const normal = new Int8Array(this.normal); yield; const how = new Uint8Array(this.how); yield; const more = new Uint8Array(this.more); yield; const look = new Uint8Array(this.look); yield;
    const index = new Uint32Array(this.index); yield; return { at, on, fold, normal, how, more, look, index, pieces };
  }
}
export { WAIST };
