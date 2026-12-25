// A lighthouse and the village at its feet, as plain numbers: terraces of stone, houses on them, stairs between, the tower with
// its lamp, the quay one lands on and the arches that carry it, a bridge, boats, and what hangs over the edge. What is drawn
// (render/havens/lighthouse.ts) and what stops an aircraft or a walker (lighthouse-solid.ts) are both worked out from this.
//
// It has the same space as every haven: x to the right as one looks from the table at the village, y up from the table's top,
// z towards the table, whose middle lies at (0, `far`). Things that are turned are turned as in stilts.ts: their own x points
// to (cos, -sin), their own z to (sin, cos).
import { rand2 } from "./noise";
import { inX, inZ, outX, outZ, type Boat, type Pad, type P3 } from "./stilts";

export const TAU = Math.PI * 2;
/** The quay is as wide as every table (m), its slab so thick. */
export const WIDE = 34, SLAB = 1.5;
/** What the rock is like under it, in the haven's own space: how high it is, and how far outside of its edge a place lies (m, less than 0 on it). */
export interface Lie { ground(x: number, z: number): number; out(x: number, z: number): number }

/** Something level that has been walled up from the rock: round if it has a radius, else a box. */
export interface Terrace { x: number; z: number; y: number; r: number; hx: number; hz: number; turn: number; /** How deep its walls reach. */ low: number; dice: number; /** A parapet runs round it, but not where a way arrives. */ rail: boolean; gates: { x: number; z: number; wide: number }[]; /** How much lime there is on it, 0 to 1. */ lime: number }
/** Slate, a boat turned over that is too old for the sea, level with a parapet, or a vault of stone. */
export type Cover = "slate" | "hull" | "flat" | "vault";
export interface House {
  x: number; z: number; y: number;
  /** Half its size. Its ridge runs along its own x; its front is the long side that looks along its own z, or with `gable` the end that does. */
  hx: number; hz: number; turn: number; gable: boolean;
  wall: number; peak: number; cover: Cover; floors: number;
  /** 0 whole, up to 1: nothing but walls. */
  ruin: number; dice: number;
}
export interface Stair { a: P3; b: P3; wide: number; /** How deep it is solid. */ low: number; /** It climbs round the wall of a round terrace: the middle of that, and the angles between which it does. */ round: { x: number; z: number; r: number; from: number; to: number } | null }
/** A piece of a tower: round (0 sides), or with 4 or 8, which are then so far from its middle. */
export interface Stage { x: number; z: number; low: number; high: number; r0: number; r1: number; sides: 0 | 4 | 8; turn: number }
/** The great lamp: the middle of its lens; how wide its house is; where it ends. */
export interface Light { x: number; y: number; z: number; r: number; top: number; kind: "house" | "crown" | "hung"; lit: boolean }
/** One pointed arch as high as a tower, with the lamp hung in it: half as deep as `hz`; from `low` to the point of its opening, and to its own. */
export interface Eye { x: number; z: number; hz: number; low: number; point: number; top: number }
/** How far its opening and its outside are from its middle at a height. */
export const eyeIn = (e: Eye, y: number): number => { const t = (y - e.low) / (e.point - e.low); return t >= 1 ? 0 : 8.4 * Math.sqrt(1 - Math.max(0, t) ** 2.2); };
export const eyeOut = (e: Eye, y: number): number => { const t = Math.max(0, (y - e.low) / (e.top - e.low)); return 13.6 - 2.2 * t - 8.6 * t ** 3.4; };
export interface Pier { x: number; z: number; angle: number; foot: number }
/** A bridge of stone: its arches stand on piers, at shares of the way. */
export interface Span { a: P3; b: P3; wide: number; piers: { t: number; foot: number }[]; lost: readonly [number, number] | null }
/** A crane at the edge with a boat on its rope: its foot, which way its arm points, how long that is and how high its end lies. */
export interface Winch { x: number; z: number; y: number; turn: number; long: number; tip: number }
export interface Wall { x: number; z: number; y: number; half: number; turn: number; high: number }
/** Poles on which nets are hung to dry. */
export interface Rack { x: number; z: number; y: number; turn: number; half: number }
/** The way down to the water: flights of boards along the wall of the stack, and the stage at its foot. */
export interface Descent { flights: { a: P3; b: P3 }[]; stage: Pad }

export interface Lighthouse {
  far: number; /** How high the table lies over the rock on which the village stands, on the whole (m). */ over: number;
  plan: string; strict: boolean; left: boolean;
  terraces: Terrace[]; houses: House[]; stairs: Stair[]; stages: Stage[]; eye: Eye | null; light: Light;
  piers: Pier[]; inner: Pier[]; bridge: Span; gate: number;
  boats: Boat[]; winches: Winch[]; walls: Wall[]; racks: Rack[]; descent: Descent | null;
  lie: Lie;
}

/** How far a round terrace reaches in a direction: nobody has had a pair of compasses. */
export const rimOf = (t: Terrace, a: number): number => t.r * (1 + 0.030 * Math.sin(3 * a + t.dice * 20) + 0.022 * Math.sin(5 * a + t.dice * 47) + 0.010 * Math.sin(11 * a + t.dice * 9));
/** The angle under which one sees a place from the middle of something: 0 towards the table, a quarter turn to the right. */
export const angleTo = (o: { x: number; z: number }, x: number, z: number): number => Math.atan2(x - o.x, z - o.z);
/** How far a place lies outside of a terrace (m), less than 0 on it. */
export const beyond = (t: Terrace, x: number, z: number): number => t.r > 0 ? Math.hypot(x - t.x, z - t.z) - rimOf(t, angleTo(t, x, z)) : Math.max(Math.abs(inX(t, x, z)) - t.hx, Math.abs(inZ(t, x, z)) - t.hz);

// --- The quay --------------------------------------------------------------------------------------------------------
/** It stands on so many piers all round, in the middle of a ring wall that is so far out (m) and so thick; half of a pier's width along it. */
export const BAYS = 12, RING = 31.6, THICK = 2.7, PIER = 1.75;
/** Arches carry it; where the rock falls away under them there is a second row, and a third. So much lies between them (m), and so high above the crown of its arches a row goes on. */
export const ROW = 19, CROWN = 1.5;
/** Half the width of an arch (m). */
export const SPAN = Math.PI * RING / BAYS - PIER;
/** Top of a row of arches, and where they spring. */
export const rowTop = (n: number): number => -SLAB - n * ROW;
export const springOf = (n: number): number => rowTop(n) - CROWN - SPAN;
/** How many rows of arches there are between two piers: another one only where there is air below it. */
export const rowsIn = (a: Pier, b: Pier): number => { let n = 1; while (n < 4 && Math.max(a.foot, b.foot) < springOf(n) - 1.5) n++; return n; };

/** Puts one together: dice of its own, and everything that follows from what stands where. */
export class Mason {
  private at = 0;
  readonly v: Lighthouse;
  constructor(readonly seed: number, readonly lie: Lie, far: number, over: number, plan: string) {
    this.v = { far, over, plan, strict: false, left: false, terraces: [], houses: [], stairs: [], stages: [], eye: null, light: { x: 0, y: 60, z: 0, r: 2.6, top: 67, kind: "house", lit: true }, piers: [], inner: [], bridge: { a: [0, 0, 0], b: [0, 0, 0], wide: 3.2, piers: [], lost: null }, gate: 0, boats: [], winches: [], walls: [], racks: [], descent: null, lie };
  }
  roll(): number { return rand2(this.at++, this.seed, 931); }
  between(a: number, b: number): number { return a + (b - a) * this.roll(); }
  chance(p: number): boolean { return this.roll() < p; }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.roll() * list.length) % list.length]; }

  /** The lowest rock under something that is `rx` by `rz` and turned. */
  under(x: number, z: number, rx: number, rz: number, turn = 0): number {
    let low = this.lie.ground(x, z);
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, o = { x, z, turn }; low = Math.min(low, this.lie.ground(outX(o, Math.cos(a) * rx, Math.sin(a) * rz), outZ(o, Math.cos(a) * rx, Math.sin(a) * rz))); }
    return low;
  }
  /** The highest rock there. */
  over(x: number, z: number, rx: number, rz: number, turn = 0): number {
    let high = this.lie.ground(x, z);
    for (let k = 0; k < 24; k++) { const a = k / 12 * TAU, f = k < 12 ? 1 : 0.55, o = { x, z, turn }, p = Math.cos(a) * rx * f, q = Math.sin(a) * rz * f; high = Math.max(high, this.lie.ground(outX(o, p, q), outZ(o, p, q))); }
    return high;
  }
  /** A round terrace. */
  round(x: number, z: number, y: number, r: number, o: Partial<Terrace> = {}): number { return this.v.terraces.push({ x, z, y, r, hx: r, hz: r, turn: 0, low: this.under(x, z, r, r) - 1.2, dice: this.roll(), rail: true, gates: [], lime: 0.35, ...o }) - 1; }
  /** One with corners. */
  block(x: number, z: number, y: number, hx: number, hz: number, turn = 0, o: Partial<Terrace> = {}): number { return this.v.terraces.push({ x, z, y, r: 0, hx, hz, turn, low: this.under(x, z, hx * 1.2, hz * 1.2, turn) - 1.2, dice: this.roll(), rail: true, gates: [], lime: 0.35, ...o }) - 1; }

  house(x: number, z: number, y: number, hx: number, hz: number, turn: number, o: Partial<House> = {}): House {
    const floors = o.floors ?? 1, half = o.gable ? hx : hz, h: House = { x, z, y, hx, hz, turn, gable: false, wall: 0.35 + floors * 2.45 + this.between(-0.12, 0.2), peak: half * this.between(0.82, 1.05), cover: "slate", floors, ruin: 0, dice: this.roll(), ...o };
    this.v.houses.push(h);
    return h;
  }
  /** Houses on a round terrace, their backs to the wall of the next one, which has the radius `back`. `free`: angles, and how much to both sides of them, where none may stand. */
  ring(t: number, back: number, free: readonly (readonly [number, number])[], o: { floors: number; gap?: number; lone?: number }): void {
    const { v } = this, p = v.terraces[t], off = this.roll() * 0.5;
    const shut = (a: number, half: number): boolean => free.some(([m, w]) => Math.abs(Math.atan2(Math.sin(a - m), Math.cos(a - m))) < w + half);
    for (let a = off; a < TAU + off - 0.1;) {
      const gable = this.chance(0.3), hx = gable ? this.between(2.3, 2.8) : this.between(2.7, 3.9), hz = gable ? this.between(2.6, 3.0) : this.between(2.3, 2.8), at = back + 0.75 + hz, half = Math.atan((hx + 0.15) / (at - hz * 0.4)), m = a + half;
      if (m + half > TAU + off) break;
      if (!shut(m, half) && !this.chance(o.lone ?? 0.08)) this.house(p.x + Math.sin(m) * at, p.z + Math.cos(m) * at, p.y, gable ? hz : hx, gable ? hx : hz, gable ? m - Math.PI / 2 : m, { gable, floors: this.chance(o.floors - 1) ? 2 : 1, cover: this.chance(0.1) ? "flat" : "slate" });
      a = m + half + (this.chance(0.45) ? 0 : this.between(0.4, o.gap ?? 1.8) / at);
    }
  }
  /** Houses side by side on a terrace with corners, from one place along it to another, their backs to its far edge. */
  row(t: number, o: { from?: number; to?: number; floors?: number; gap?: number; gables?: number; deep?: number } = {}): void {
    const p = this.v.terraces[t], to = o.to ?? p.hx - 0.6;
    for (let a = o.from ?? -p.hx + 0.6; a < to - 4.4;) {
      const gable = this.chance(o.gables ?? 0.4), wide = Math.min(to - a, gable ? this.between(4.6, 5.8) : this.between(5.6, 8.0)), deep = Math.min(o.deep ?? 3.1, p.hz - 1.5) * this.between(0.86, 1), m = a + wide / 2, z = -p.hz + 0.5 + deep, hx = wide / 2, hz = deep;
      if (wide < 4.4) break;
      this.house(outX(p, m, z), outZ(p, m, z), p.y, gable ? hz : hx, gable ? hx : hz, gable ? p.turn - Math.PI / 2 : p.turn + this.between(-0.02, 0.02), { gable, floors: this.chance((o.floors ?? 1.4) - 1) ? 2 : 1, cover: this.chance(0.08) ? "flat" : "slate" });
      a += wide + (this.chance(0.5) ? 0.02 : this.between(0.8, o.gap ?? 2.2));
    }
  }
  /** Steps that climb round the wall of a terrace from a lower one, or from the rock, beginning at an angle. `way`: 1 or -1. */
  climb(t: number, low: number, from: number, way: number, wide = 1.7): number {
    const p = this.v.terraces[t], y0 = low < 0 ? null : this.v.terraces[low].y, r = p.r + wide / 2 + 0.25, foot = y0 ?? this.lie.ground(p.x + Math.sin(from) * r, p.z + Math.cos(from) * r), to = from + way * (p.y - foot) / 0.62 / r;
    const put = (a: number, y: number): P3 => { const q = rimOf(p, a) + wide / 2 + 0.12; return [p.x + Math.sin(a) * q, y, p.z + Math.cos(a) * q]; };
    const b = put(to, p.y);
    this.v.stairs.push({ a: put(from, foot), b, wide, low: (y0 ?? p.low) - 0.3, round: { x: p.x, z: p.z, r, from, to } });
    p.gates.push({ x: b[0], z: b[2], wide: 3.4 });
    return to;
  }
  /** Straight steps from one place to another. */
  steps(a: P3, b: P3, wide: number, low: number): void { this.v.stairs.push({ a, b, wide, low, round: null }); for (const t of this.v.terraces) for (const p of [a, b]) if (Math.abs(p[1] - t.y) < 0.4 && beyond(t, p[0], p[2]) < 1.5) t.gates.push({ x: p[0], z: p[2], wide: wide + 0.9 }); }

  stage(x: number, z: number, low: number, high: number, r0: number, r1: number, sides: 0 | 4 | 8 = 0, turn = 0): void { this.v.stages.push({ x, z, low, high, r0, r1, sides, turn }); }
  /** The lamp on top of what has been built last. */
  lamp(x: number, z: number, gallery: number, r: number, kind: Light["kind"] = "house"): void { this.v.light = { x, z, r, kind, lit: true, y: gallery + (kind === "crown" ? 3.4 : 3.3), top: gallery + (kind === "crown" ? 7.5 : 10.6) }; }

  /** The bridge from the table to a place on a terrace, on as many arches as its length asks for. */
  span(t: number, x: number, z: number, tx: number, wide = 3.2): void {
    const { v } = this, p = v.terraces[t], from = v.far - Math.sqrt(33.2 * 33.2 - tx * tx), a: P3 = [x, p.y, z], b: P3 = [tx, 0.02, from], long = Math.hypot(b[0] - x, b[2] - z), n = Math.max(1, Math.round(long / 12.5));
    v.gate = t; v.bridge = { a, b, wide, lost: null, piers: [] };
    for (let k = 1; k < n; k++) { const s = k / n, px = x + (b[0] - x) * s, pz = z + (b[2] - z) * s; let foot = this.under(px, pz, 1.8, 1.8) - 1; for (const q of v.terraces) if (beyond(q, px, pz) < 0) foot = Math.max(foot, q.y - 0.4); v.bridge.piers.push({ t: s, foot }); }
    p.gates.push({ x, z, wide: wide + 0.8 });
  }
  /** What carries the quay. */
  pillars(): void {
    const { v } = this;
    for (let k = 0; k < BAYS; k++) { const a = (k + 0.5) / BAYS * TAU, x = Math.sin(a) * RING, z = v.far + Math.cos(a) * RING; v.piers.push({ x, z, angle: a, foot: this.under(x, z, 2.4, 2.4) - 1.6 }); }
    for (const [n, r] of [[7, 17.5], [1, 0]] as const) for (let k = 0; k < n; k++) { const a = k / n * TAU, x = Math.sin(a) * r, z = v.far + Math.cos(a) * r; v.inner.push({ x, z, angle: a, foot: this.under(x, z, 2, 2) - 1.4 }); }
  }

  /** Whether nothing stands on the rock within `room` of a place, and it is not too near the edge. */
  free(x: number, z: number, room: number, edge = 4): boolean {
    const { v } = this;
    return this.lie.out(x, z) < -room - edge && Math.hypot(x, z - v.far) > WIDE + 1.5 + room && v.terraces.every((t) => beyond(t, x, z) > room) && v.boats.every((b) => Math.hypot(b.x - x, b.z - z) > room + b.long * 0.5) && v.walls.every((w) => Math.abs(inX(w, x, z)) > w.half + room || Math.abs(inZ(w, x, z)) > 0.4 + room)
      && v.stairs.every((s) => Math.hypot(s.a[0] - x, s.a[2] - z) > room + 2.4 && (!s.round || Math.hypot(x - s.round.x, z - s.round.z) > s.round.r + room + 1.2)) && v.houses.every((h) => Math.hypot(h.x - x, h.z - z) > room + Math.max(h.hx, h.hz)) && v.racks.every((r) => Math.hypot(r.x - x, r.z - z) > room + r.half)
      && v.bridge.piers.every((p) => Math.hypot(v.bridge.a[0] + (v.bridge.b[0] - v.bridge.a[0]) * p.t - x, v.bridge.a[2] + (v.bridge.b[2] - v.bridge.a[2]) * p.t - z) > room + 2.4);
  }
  /** Some free place on the rock, as near as can be to one that is wanted. */
  spot(x: number, z: number, room: number, edge = 4): [number, number] | null {
    for (let t = 0; t < 60; t++) { const a = this.roll() * TAU, r = t * 0.5, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (this.free(px, pz, room, edge)) return [px, pz]; }
    return null;
  }
  /** The place on the edge of the rock in a direction (angle as in `angleTo`) from a place on it; null if there is none within `most`. */
  brink(x: number, z: number, angle: number, most: number): [number, number] | null {
    const s = Math.sin(angle), c = Math.cos(angle);
    for (let r = 0; r < most; r += 1) if (this.lie.out(x + s * r, z + c * r) > 0) return [x + s * r, z + c * r];
    return null;
  }
}
