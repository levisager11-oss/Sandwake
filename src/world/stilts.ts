// A village on stilts, as plain numbers: its floors of boards, its houses, the ways between them, the posts all of it
// stands on, what lies on the salt below, and one tall thing by which one knows it from afar. What is drawn
// (render/havens/stilts.ts) and what stops an aircraft or a walker (stilts-solid.ts) are both worked out from this.
//
// It has the same space as every haven: x to the right as one looks from the table at the village, y up from the
// table's top, z towards the table. The middle of the table lies at (0, `far`). Whatever has a direction of its own
// is turned like the boxes of render/havens/kit.ts: its own x points to (cos, -sin), its own z to (sin, cos).
import { rand2 } from "./noise";

/** How high the table's top stands over the salt (m), and where the salt lies in the village's own space. */
export const OVER = 26, UNDER = -OVER;
/** Half the width of the table (m); it has this many corners. */
export const WIDE = 34, CORNERS = 16;

export type P3 = readonly [number, number, number];
/** A floor of boards. */
export interface Pad {
  x: number; z: number; y: number;
  /** Half its size, its direction, and how much it hangs to one side (rise over run along its own x and z). */
  hx: number; hz: number; turn: number; sx: number; sz: number;
  /** Which way its boards run: along its own z, or along x. And how much of it is missing (0 to 1). */
  cross: boolean; gone: number;
  /** A railing runs round it, but not where a way arrives (places in the village's space). */
  rail: boolean; gates: { x: number; z: number; wide: number }[];
  /** Its posts are the ones from here to there in the list. */
  first: number; last: number;
}
export type Roof = "reed" | "sheet" | "sail" | "flat" | "spire";
export interface Hut {
  pad: number;
  x: number; z: number; y: number;
  /** Half its size. Its ridge runs along its own x. Its door is in the long side that looks along its own z, or, for one that
   * stands with its gable to the front, in the end that looks back along its own x. */
  hx: number; hz: number; turn: number; gable: boolean;
  /** How high its walls are, and the ridge over them. */
  wall: number; peak: number; roof: Roof;
  /** Out of plumb: metres to the side for a metre up. */
  lx: number; lz: number;
  /** 0 whole, up to 1: nothing but a few rafters. */
  ruin: number;
  /** A house stands on it: it has a flat top. */
  under: boolean;
  dice: number;
}
/** A way from one floor to another: boards laid level, steps, a ladder, or a bridge hung from ropes. */
export interface Way { /** The floors it joins. */ from: number; to: number; a: P3; b: P3; wide: number; kind: "walk" | "steps" | "ladder" | "hung"; /** It has fallen: what is left of it hangs from both ends. */ lost: boolean }
/** A post: its foot, its head, how thick it is below. */
export interface Post { x: number; z: number; y: number; hx: number; hz: number; top: number; r: number }
export interface Cone { x: number; z: number; r: number; high: number }
/** A flat boat: its middle, height of its floor, how it lies. `hung`: it hangs on ropes from this height. */
export interface Boat { x: number; z: number; y: number; turn: number; roll: number; long: number; hung: number | null; over: boolean; dye: number }
/** What one knows the village by: a mill whose sails go round an upright axle, a lookout with a lamp, a crane, or a tall mast. */
export interface Mark { kind: "mill" | "lookout" | "crane" | "mast"; x: number; z: number; y: number; top: number; r: number; turn: number }

export interface Village {
  far: number;
  /** Which arrangement it is (see stilts-plans.ts). */
  plan: string;
  /** Built by somebody with a ruler (the cold ones); and left by everybody. */
  strict: boolean; left: boolean;
  pads: Pad[]; huts: Hut[]; ways: Way[]; posts: Post[]; cones: Cone[]; boats: Boat[]; marks: Mark[];
  /** The floor on which one arrives from the table, and where the bridge ends on both sides. */
  gate: number; bridge: { a: P3; b: P3; lost: boolean };
  /** How high the salt has grown up its posts (m). */
  grown: number;
}

/** From the space of something turned into that of the village. */
export const outX = (o: { x: number; turn: number }, a: number, b: number): number => o.x + Math.cos(o.turn) * a + Math.sin(o.turn) * b;
export const outZ = (o: { z: number; turn: number }, a: number, b: number): number => o.z - Math.sin(o.turn) * a + Math.cos(o.turn) * b;
/** And back. */
export const inX = (o: { x: number; z: number; turn: number }, x: number, z: number): number => Math.cos(o.turn) * (x - o.x) - Math.sin(o.turn) * (z - o.z);
export const inZ = (o: { x: number; z: number; turn: number }, x: number, z: number): number => Math.sin(o.turn) * (x - o.x) + Math.cos(o.turn) * (z - o.z);
/** Height of a floor at a place on it. */
export const floorAt = (p: Pad, x: number, z: number): number => p.y + p.sx * inX(p, x, z) + p.sz * inZ(p, x, z);

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

/** Puts a village together: dice of its own, and everything that follows from where a floor or a house is. */
export class Builder {
  private at = 0;
  readonly v: Village;
  constructor(readonly seed: number, far: number, plan: string) {
    this.v = { far, plan, strict: false, left: false, pads: [], huts: [], ways: [], posts: [], cones: [], boats: [], marks: [], gate: 0, bridge: { a: [0, 0, 0], b: [0, 0, 0], lost: false }, grown: 2.2 };
  }
  roll(): number { return rand2(this.at++, this.seed, 921); }
  between(a: number, b: number): number { return a + (b - a) * this.roll(); }
  chance(p: number): boolean { return this.roll() < p; }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.roll() * list.length) % list.length]; }

  /** A floor on posts. `o.apart`: how far those stand from each other; `o.lean`: how far their feet are out of line (m). */
  pad(x: number, z: number, y: number, hx: number, hz: number, turn = 0, o: { rail?: boolean; apart?: number; lean?: number; cross?: boolean; thick?: number; bare?: boolean } = {}): number {
    const { v } = this, p: Pad = { x, z, y, hx, hz, turn, sx: 0, sz: 0, cross: o.cross ?? this.chance(0.4), gone: 0, rail: o.rail ?? true, gates: [], first: v.posts.length, last: 0 };
    if (!o.bare) {
      const apart = o.apart ?? 6.4, nx = Math.max(1, Math.round(hx * 2 / apart)), nz = Math.max(1, Math.round(hz * 2 / apart)), lean = o.lean ?? 0.9;
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const a = (i / nx - 0.5) * 2 * (hx - 0.5), b = (j / nz - 0.5) * 2 * (hz - 0.5), px = outX(p, a, b), pz = outZ(p, a, b);
        // Their feet stand a little wider than the floor, and none quite below its head.
        const out = 1 + 0.05 * lean, fx = outX(p, a * out, b * out) + (this.roll() - 0.5) * lean, fz = outZ(p, a * out, b * out) + (this.roll() - 0.5) * lean;
        const below = this.under(fx, fz, y - 2);
        v.posts.push({ x: fx, z: fz, y: below, hx: px, hz: pz, top: y - 0.3, r: (o.thick ?? 0.2) * (this.v.strict ? 1 : this.between(0.7, 1.5)) });
      }
    }
    p.last = v.posts.length;
    v.pads.push(p);
    return v.pads.length - 1;
  }
  /** What a post at a place stands on: a lower floor, or the salt. */
  private under(x: number, z: number, y: number): number {
    let on = UNDER - 0.6;
    for (const p of this.v.pads) if (p.y < y && Math.abs(inX(p, x, z)) < p.hx && Math.abs(inZ(p, x, z)) < p.hz) on = Math.max(on, p.y);
    return on;
  }
  /** A house on a floor: a, b its middle in the floor's own space. */
  hut(pad: number, a: number, b: number, hx: number, hz: number, o: Partial<Hut> & { off?: number } = {}): number {
    const p = this.v.pads[pad], x = outX(p, a, b), z = outZ(p, a, b), crooked = 0.035;
    this.v.huts.push({
      pad, x, z, y: o.y ?? floorAt(p, x, z), hx, hz, turn: o.turn ?? p.turn + (o.gable ? Math.PI / 2 : 0) + (o.off ?? (this.roll() - 0.5) * 0.26), gable: o.gable ?? false, wall: o.wall ?? this.between(2.5, 3.1), peak: o.peak ?? hz * this.between(0.62, 0.95),
      roof: o.roof ?? "reed", lx: o.lx ?? (this.roll() - 0.5) * 2 * crooked, lz: o.lz ?? (this.roll() - 0.5) * 2 * crooked, ruin: o.ruin ?? 0, under: false, dice: this.roll(),
    });
    return this.v.huts.length - 1;
  }
  /** A second storey on a house, a little smaller and not quite straight above it. */
  loft(hut: number, o: Partial<Hut> = {}): number {
    const h = this.v.huts[hut]; h.under = true; h.roof = "flat"; h.peak = 0;
    const hx = Math.min(h.hx, o.hx ?? h.hx * this.between(0.72, 1.04)), hz = Math.min(h.hz + 0.3, o.hz ?? h.hz * this.between(0.8, 1.08)), a = (h.hx - hx) * (this.roll() - 0.5) * 2, up = h.wall + 0.25;
    this.v.huts.push({ ...h, x: outX(h, a, 0.3) + h.lx * up, z: outZ(h, a, 0.3) + h.lz * up, y: h.y + up, hx, hz, turn: h.turn + (this.roll() - 0.5) * 0.08, wall: this.between(2.4, 2.9), peak: hz * this.between(0.6, 0.9), roof: "reed", under: false, dice: this.roll(), ...o });
    return this.v.huts.length - 1;
  }
  /** The place on the edge of a floor straight towards another place. */
  edge(pad: number, x: number, z: number, back = 0.1): [number, number, number] {
    const p = this.v.pads[pad], a = inX(p, x, z), b = inZ(p, x, z), t = Math.min((p.hx - back) / Math.max(1e-6, Math.abs(a)), (p.hz - back) / Math.max(1e-6, Math.abs(b)), 1), ex = outX(p, a * t, b * t), ez = outZ(p, a * t, b * t);
    return [ex, floorAt(p, ex, ez), ez];
  }
  /** Joins two floors in the way that suits their distance and heights; `at`: shares along both edges where it should rather begin and end. */
  join(from: number, to: number, o: { wide?: number; lost?: boolean; aim?: readonly [number, number]; kind?: Way["kind"] } = {}): Way {
    const p = this.v.pads[from], q = this.v.pads[to], aim = o.aim ?? [(p.x + q.x) / 2, (p.z + q.z) / 2];
    // (Both look for the place between them, so the way runs over the gap where it is narrow.)
    let a = this.edge(from, aim[0], aim[1]), b = this.edge(to, aim[0], aim[1]);
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) > 0.5) { const m = this.edge(to, a[0], a[2]); b = m; a = this.edge(from, b[0], b[2]); }
    const run = Math.hypot(b[0] - a[0], b[2] - a[2]), rise = Math.abs(b[1] - a[1]), wide = o.wide ?? 1.5;
    const kind = o.kind ?? (rise > run * 0.95 ? "ladder" : rise > Math.max(0.5, run * 0.2) ? "steps" : run > 8.5 ? "hung" : "walk");
    const way: Way = { from, to, a, b, wide, kind, lost: o.lost ?? false };
    p.gates.push({ x: a[0], z: a[2], wide }); q.gates.push({ x: b[0], z: b[2], wide });
    this.v.ways.push(way);
    return way;
  }
  /** Rows of white cones, as they are raked together. */
  cones(x: number, z: number, turn: number, nx: number, nz: number, apart: number, r: number): void {
    const o = { x, z, turn };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (!this.v.strict && this.chance(0.14)) continue;
      const wob = this.v.strict ? 0 : 0.5, a = (i - (nx - 1) / 2) * apart + (this.roll() - 0.5) * wob, b = (j - (nz - 1) / 2) * apart + (this.roll() - 0.5) * wob, px = outX(o, a, b), pz = outZ(o, a, b), size = r * (this.v.strict ? 1 : this.between(0.72, 1.15));
      if (this.free(px, pz, size + 0.7)) this.v.cones.push({ x: px, z: pz, r: size, high: size * 0.74 });
    }
  }
  /** Whether nothing stands on the salt within `room` of a place. */
  free(x: number, z: number, room: number): boolean {
    const { v } = this;
    return v.posts.every((p) => p.y > UNDER + 0.5 || Math.hypot(p.x - x, p.z - z) > room + p.r) && v.cones.every((c) => Math.hypot(c.x - x, c.z - z) > room + c.r) && v.boats.every((b) => b.hung !== null || Math.hypot(b.x - x, b.z - z) > room + b.long * 0.5)
      && Math.hypot(x, z - v.far) > WIDE + 2 + room;
  }
  /** A boat somewhere near a place, where there is room for it. */
  boat(x: number, z: number, o: Partial<Boat> = {}): void {
    const long = o.long ?? this.between(4.6, 6.6);
    for (let t = 0; t < 14; t++) {
      const px = x + (this.roll() - 0.5) * (2 + t), pz = z + (this.roll() - 0.5) * (2 + t);
      if (!o.hung && !this.free(px, pz, long * 0.5)) continue;
      this.v.boats.push({ x: px, z: pz, y: UNDER - 0.1, turn: this.roll() * 6.283, roll: (this.roll() - 0.5) * 0.24, long, hung: null, over: false, dye: Math.floor(this.roll() * 9), ...o });
      return;
    }
  }
  /** Whether a place on a floor is free of houses. */
  open(pad: number, x: number, z: number, room = 0.6): boolean {
    const p = this.v.pads[pad];
    return Math.abs(inX(p, x, z)) < p.hx - 0.4 && Math.abs(inZ(p, x, z)) < p.hz - 0.4 && this.v.huts.every((h) => h.pad !== pad || Math.abs(inX(h, x, z)) > h.hx + room || Math.abs(inZ(h, x, z)) > h.hz + room);
  }
  /** The bridge from the table to the floor one arrives on. */
  arrive(pad: number, tx: number): void {
    const { v } = this, b: P3 = [tx, 0.08, v.far - 31], a = this.edge(pad, tx * 0.6 + v.pads[pad].x * 0.4, v.far - 31, 0.4);
    v.gate = pad; v.bridge = { a, b, lost: v.left };
    v.pads[pad].gates.push({ x: a[0], z: a[2], wide: 2.6 });
  }
}
export { clamp };

// --- The table ------------------------------------------------------------------------------------------------------
/** How far the table reaches from its middle in a direction (in its own space): it has corners, not a round rim. */
export function rimAt(angle: number): number {
  const part = Math.PI * 2 / CORNERS, q = ((angle % part) + part) % part - part / 2;
  return WIDE * Math.cos(part / 2) / Math.cos(q);
}
/** What the table stands on: two rings of posts and four in the middle, those outside with their feet set wide. Relative to its middle. */
export const TABLE_POSTS: readonly Post[] = [[CORNERS, 32.2, 36.4, 0.42, 0], [CORNERS, 21.5, 22.6, 0.36, 0.5], [8, 11, 11.8, 0.36, 0], [4, 3.6, 3.9, 0.4, 0.5]].flatMap(([n, head, foot, r, off]) =>
  Array.from({ length: n }, (_, k) => { const a = (k + off) / n * Math.PI * 2, wob = (rand2(k, n, 922) - 0.5) * 1.1, c = Math.cos(a), s = Math.sin(a); return { x: c * foot - s * wob, z: s * foot + c * wob, y: UNDER - 0.6, hx: c * head, hz: s * head, top: -0.9, r: r * (0.88 + 0.24 * rand2(k, n, 923)) }; }));
