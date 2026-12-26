// The points the pilot is made of. Every part is a net bent into shape: it is laid three times, finely for close by, plainly
// for from 40 m on, and once more as a few dozen triangles for a speck far out. Points hang on one joint or between two.
import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Int8BufferAttribute, Uint8BufferAttribute } from "three";
import { EACH, SIDE, SKIRT, TAIL } from "./form";

/** What something is made of. (The shader knows how each of them looks.) */
export const COAT = 0, LEATHER = 1, BOOT = 2, GLOVE = 3, SCARF = 4, WOOL = 5, WRAP = 6, BRASS = 7, GLASS = 8, SOLE = 9, STICK = 10, FLAME = 11, HORN = 12, FLEECE = 13, CAP = 14, GROUND = 15;

/** A point while it is laid: its place; metres on its material; the joint it hangs on, the next one and that one's share. */
export interface Point {
  x: number; y: number; z: number; u: number; v: number;
  a: number; b: number; w: number;
  /** Light from the sky that gets there, how worn it is, and how much dust sits there, 0 to 1. */
  shade: number; wear: number; dust: number;
}
/** Pieces round and along, for each of the three forms. What has none is left out there. */
export type Size = readonly (readonly [number, number])[];
export interface Lay { /** Its last column is its first one. */ closed?: boolean; /** The other side is the outer one. */ flip?: boolean; /** It only knows its own rows and columns, not what lies between them. */ steps?: boolean }

export const FORMS = 3;

export class Cut {
  private readonly at: number[] = []; private readonly normal: number[] = []; private readonly on: number[] = []; private readonly how: number[] = []; private readonly look: number[] = [];
  private readonly index: number[] = [];
  /** Where the triangles of each form begin and how many corners they have. */
  readonly forms: { from: number; count: number }[] = [];
  /** Which form is being laid. */
  form = 0;
  /** Lays the left side: the right one in a mirror. */
  mirror = false;

  /** What has been asked for and is not laid yet: a net at a time. */
  private readonly asked: (() => void)[] = [];

  /** Everything asked for in `lay` ends up in this form, in small steps. */
  *all(form: number, lay: (cut: Cut) => void): Generator<void> {
    const f = this.forms[form] = { from: this.index.length, count: 0 };
    this.form = form; this.mirror = false; lay(this);
    while (this.asked.length) { this.asked.shift()!(); yield; }
    f.count = this.index.length - f.from;
  }
  /** Both sides, one after the other. */
  both(lay: (side: 1 | -1) => void): void { this.mirror = false; lay(1); this.mirror = true; lay(-1); this.mirror = false; }

  net(size: Size, part: number, f: (u: number, v: number, p: Point) => void, how: Lay = {}): void {
    const n = size[this.form], { mirror } = this;
    if (n?.[0]) this.asked.push(() => { this.mirror = mirror; this.lay(n[0], n[1], part, f, how); });
  }
  private lay(nu: number, nv: number, part: number, f: (u: number, v: number, p: Point) => void, { closed = false, flip = false, steps = false }: Lay): void {
    const row = nu + 1, { at, normal, on, how, look, mirror } = this, first = at.length / 3, side = mirror ? -1 : 1;
    const p: Point = { x: 0, y: 0, z: 0, u: 0, v: 0, a: 0, b: 0, w: 0, shade: 1, wear: 0, dust: 0 }, grid = new Float64Array((nu + 1) * (nv + 1) * 3), get = (i: number, j: number, k: number): number => grid[(j * row + i) * 3 + k];
    let loose = false;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      p.u = p.v = p.a = p.b = p.w = p.wear = p.dust = 0; p.shade = 1;
      f(closed && i === nu ? 0 : i / nu, j / nv, p);
      grid.set([p.x, p.y, p.z], (j * row + i) * 3);
      loose = p.a >= SKIRT;
      at.push(p.x * (loose ? 1 : side), p.y, p.z);
      on.push(closed && i === nu ? p.u + this.round(f, nu, j / nv) : p.u, p.v);
      const joint = (k: number): number => k >= SKIRT ? k + (mirror && k < TAIL ? 1 : 0) : k >= SIDE && mirror ? k + EACH : k, w = Math.round(255 * Math.min(1, Math.max(0, p.w)));
      how.push(joint(w > 254 ? p.b : p.a), joint(p.b), w > 254 ? 0 : w, part);
      look.push(byte(p.shade), byte(p.wear), byte(p.dust), 0);
    }
    // Which way it faces is asked closely round each point, so that a fold narrower than a piece of the net still shows in the light.
    const own = [0, 0, 0], q = [0, 1, 2, 3].map((): Point => ({ ...p })), hu = 0.30 / nu, hv = 0.30 / nv;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = closed && i === nu ? 0 : i / nu, v = j / nv, round = (w: number): number => closed ? w - Math.floor(w) : Math.min(1, Math.max(0, w));
      if (loose || !steps) {
        for (let k = 0; k < 4; k++) {
          const mid = k > 1 ? v : Math.min(0.985, Math.max(0.015, v)); q[k].shade = 1;
          f(round(u + (k === 0 ? -hu : k === 1 ? hu : 0)), Math.min(1, Math.max(0, mid + (k === 2 ? -hv : k === 3 ? hv : 0))), q[k]);
        }
        const [a, b, c, d] = q;
        if (loose) {
          // On cloth that swings z is how far it stands off the sheet: what is told is how that changes along and down it.
          normal.push(tilt((b.z - a.z) / ((b.x - a.x) || 1e9) * 7), tilt((d.z - c.z) / ((d.y - c.y) || 1e9) * 8), 0, 0);
          continue;
        }
        cross(b.x - a.x, b.y - a.y, b.z - a.z, d.x - c.x, d.y - c.y, d.z - c.z, own);
      } else this.across(get, i, j, nu, nv, closed, own);
      // (At a pole or a sharp edge a neighbour helps out.)
      for (let k = 1; k < 3 && Math.hypot(...own) < 1e-10; k++) { this.across(get, i, Math.min(nv, j + k), nu, nv, closed, own); if (Math.hypot(...own) < 1e-10) this.across(get, i, Math.max(0, j - k), nu, nv, closed, own); }
      const l = (flip ? -127 : 127) / (Math.hypot(...own) || 1);
      normal.push(Math.round(own[0] * l * side), Math.round(own[1] * l), Math.round(own[2] * l), 0);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = first + j * row + i, b = a + 1, c = a + row, d = c + 1;
      this.face(a, b, c, flip !== mirror); this.face(b, d, c, flip !== mirror);
    }
  }
  /** (What the coordinate round about has grown to when the net closes.) */
  private round(f: (u: number, v: number, p: Point) => void, nu: number, v: number): number {
    const a: Point = { x: 0, y: 0, z: 0, u: 0, v: 0, a: 0, b: 0, w: 0, shade: 1, wear: 0, dust: 0 }, b = { ...a };
    f(0, v, a); f((nu - 1) / nu, v, b);
    return (b.u - a.u) * nu / (nu - 1);
  }
  private across(get: (i: number, j: number, k: number) => number, i: number, j: number, nu: number, nv: number, closed: boolean, out: number[]): void {
    const i0 = closed ? (i - 1 + nu) % nu : Math.max(0, i - 1), i1 = closed ? (i + 1) % nu : Math.min(nu, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1);
    cross(get(i1, j, 0) - get(i0, j, 0), get(i1, j, 1) - get(i0, j, 1), get(i1, j, 2) - get(i0, j, 2), get(i, j1, 0) - get(i, j0, 0), get(i, j1, 1) - get(i, j0, 1), get(i, j1, 2) - get(i, j0, 2), out);
  }
  /** (Triangles that have shrunk to a line at a pole are left out.) */
  private face(a: number, b: number, c: number, turned: boolean): void {
    const { at, index } = this, x = at[b * 3] - at[a * 3], y = at[b * 3 + 1] - at[a * 3 + 1], z = at[b * 3 + 2] - at[a * 3 + 2], u = at[c * 3] - at[a * 3], v = at[c * 3 + 1] - at[a * 3 + 1], w = at[c * 3 + 2] - at[a * 3 + 2];
    if (Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) < 1e-9) return;
    if (turned) index.push(a, c, b); else index.push(a, b, c);
  }

  get points(): number { return this.at.length / 3; }
  triangles(form: number): number { return this.forms[form].count / 3; }
  /** All forms in one. */
  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.at, 3)); g.setAttribute("aNormal", new Int8BufferAttribute(this.normal, 4, true));
    g.setAttribute("aOn", new Float32BufferAttribute(this.on, 2)); g.setAttribute("aHow", new Uint8BufferAttribute(this.how, 4)); g.setAttribute("aLook", new Uint8BufferAttribute(this.look, 4, true));
    g.setIndex(new BufferAttribute(new Uint16Array(this.index), 1));
    return g;
  }
}
const cross = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, out: number[]): void => { out[0] = ay * bz - az * by; out[1] = az * bx - ax * bz; out[2] = ax * by - ay * bx; };
const byte = (v: number): number => Math.round(255 * Math.min(1, Math.max(0, v)));
/** A slope of up to 1.5 in a small number. */
const tilt = (v: number): number => Math.round(127 * Math.min(1, Math.max(-1, v / 1.5)));
