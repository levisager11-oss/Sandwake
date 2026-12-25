// A village that hangs on the walls of a gorge, as plain numbers: decks on beams that are let into the rock, houses on them and
// against the wall, ladders, stairs and bridges between, terraces on the shelf, one great hollow in the cliff, water that is led along
// the rock, lifts, and across the gorge one long bridge of rope. What is drawn (render/havens/hanging.ts) and what stops an
// aircraft or a walker (hanging-solid.ts) are both worked out from this.
//
// It has the same space as every haven: x to the right as one looks from the table at the wall, y up from the table's top, z out
// of the wall towards the table, whose middle lies at (0, `far`). Things that are turned are turned as in stilts.ts: their own x
// points to (cos, -sin), their own z, always out of the wall they hang on, to (sin, cos).
import { holdOf, type Lie, type Side } from "./hanging-lie";
import { rand2 } from "./noise";
import { floorAt, inX, inZ, outX, outZ, type Pad, type P3, type Way } from "./stilts";

export const TAU = Math.PI * 2;
/** Half the width of the table (m). */
export const WIDE = 34;

/** A floor: boards on beams, a terrace of stone, or one with earth on it in which something grows. */
export interface Deck extends Pad { side: Side; kind: "beams" | "stone" | "soil"; /** How deep its walls reach, if it has any. */ low: number }
export type Make = "plaster" | "boards" | "mixed" | "stone" | "black" | "blocks";
export type Cover = "shed" | "gable" | "flat" | "none";
export interface Home {
  side: Side;
  /** The middle of its lowest floor, and half its size. Its front looks along its own z, out over the gorge; its back is the rock, unless one can see it. */
  x: number; z: number; y: number; hx: number; hz: number; turn: number; back: boolean;
  /** Floors, how high each is, and how far each stands out over the one below (m). */
  floors: number; high: number; jut: number;
  make: Make; cover: Cover; peak: number;
  /** Floors with a balcony before them (the lowest is 0). */
  balconies: number[];
  /** Out of plumb: metres to the side for a metre up. */
  lx: number; lz: number;
  /** It hangs on beams of its own, or stands on this deck. */
  deck: number;
  /** 0 whole, up to 1: a few posts. */
  ruin: number; dice: number;
}
/** A round tower of stone in the hollow. */
export interface Tower { x: number; z: number; y: number; r: number; high: number; dice: number }
/** A beam that holds something up: from the rock to what it holds. */
export interface Strut { a: P3; b: P3; r: number }
/** The great hollow in the cliff: from here to there, how high its floor lies, how high it is and how deep (m). Behind its middle the floor lies higher. */
export interface Hollow { x0: number; x1: number; y: number; high: number; deep: number; step: number; back: number }
/** The long bridge: its ends, how far it hangs down in the middle (m), and which part of it is gone (shares of the way). */
export interface Span { a: P3; b: P3; sag: number; wide: number; lost: readonly [number, number] | null }
/** A wooden channel: the places it runs through, downwards. */
export interface Channel { path: P3[] }
/** Water that falls from the end of a channel. */
export interface Drop { x: number; y: number; z: number; deep: number }
/** A platform that is wound up a leaning wall on two rails, from a low place to the drum over a high one; its counterweight runs so far beside it. */
export interface Lift { x: number; foot: number; beam: number; aside: number }

/** A pier of grey blocks, from the rock up to what it carries. */
export interface Pier { x: number; z: number; low: number; high: number; hx: number; hz: number }
/** A block that has come down from the cliff: its middle, half its size, and how it lies. */
export interface Boulder { x: number; y: number; z: number; hx: number; hy: number; hz: number; turn: number; tip: number }

export interface Hanging {
  far: number; plan: string; strict: boolean; left: boolean; lie: Lie;
  decks: Deck[]; homes: Home[]; towers: Tower[]; struts: Strut[]; ways: Way[]; hollow: Hollow | null; span: Span;
  channels: Channel[]; drops: Drop[]; lifts: Lift[]; piers: Pier[]; boulders: Boulder[];
  /** The deck on which one arrives, and the gangway from there to the table. */
  gate: number; gangway: { a: P3; b: P3 };
}
/** Where one is on the long bridge at a share of the way, from its first end. */
export const spanAt = (s: Span, t: number): [number, number, number] => [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t - s.sag * 4 * t * (1 - t), s.a[2] + (s.b[2] - s.a[2]) * t];
/** How high a house is up to its eaves. */
export const wallOf = (h: Home): number => h.floors * h.high;
/** The highest a house can be at a place in the hollow: its ceiling comes down towards the back. */
export function ceilingAt(o: Hollow, lie: Lie, x: number, z: number): number {
  const top = archAt(o, x), lip = lie.face(1, x, o.y + top), rear = rearAt(o, lie, x), t = Math.max(0, Math.min(1, (lip - z) / Math.max(1, lip - rear)));
  return o.y + top * (1 - 0.58 * t ** 1.9);
}
/** How high the hollow opens at a place across it, and how far back it goes there (z). */
export const archAt = (o: Hollow, x: number): number => { const u = Math.min(1, Math.abs((x - (o.x0 + o.x1) / 2) / ((o.x1 - o.x0) / 2))); return o.high * Math.sqrt(Math.max(0, 1 - u ** 2.6)) * (1 + 0.05 * Math.sin(x * 0.21) + 0.03 * Math.sin(x * 0.53 + 2)); };
export const rearAt = (o: Hollow, lie: Lie, x: number): number => { const u = Math.min(1, Math.abs((x - (o.x0 + o.x1) / 2) / ((o.x1 - o.x0) / 2))); return lie.face(1, x, o.y) - 1 - (o.deep - 1) * Math.sqrt(Math.max(0, 1 - u ** 3.2)) * (1 + 0.05 * Math.sin(x * 0.17 + 1)); };

interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

/** Puts one together: dice of its own, and everything that follows from what hangs where. */
export class Hanger {
  private at = 0;
  readonly v: Hanging;
  /** What is taken already. */
  readonly full: Box[] = [];
  constructor(readonly seed: number, readonly lie: Lie, far: number, plan: string) {
    this.v = { far, plan, strict: false, left: false, lie, decks: [], homes: [], towers: [], struts: [], ways: [], hollow: null, span: { a: [0, 0, 0], b: [0, 0, 0], sag: 0, wide: 1.1, lost: null }, channels: [], drops: [], lifts: [], piers: [], boulders: [], gate: 0, gangway: { a: [0, 0, 0], b: [0, 0, 0] } };
  }
  roll(): number { return rand2(this.at++, this.seed, 941); }
  between(a: number, b: number): number { return a + (b - a) * this.roll(); }
  chance(p: number): boolean { return this.roll() < p; }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.roll() * list.length) % list.length]; }

  // --- Room --------------------------------------------------------------------------------------------------------
  boxOf(o: { x: number; z: number; turn: number }, hx: number, hz: number, y0: number, y1: number): Box {
    const c = Math.abs(Math.cos(o.turn)), s = Math.abs(Math.sin(o.turn)), ex = c * hx + s * hz, ez = s * hx + c * hz; return { x0: o.x - ex, x1: o.x + ex, y0, y1, z0: o.z - ez, z1: o.z + ez };
  }
  /** Whether a box is free of everything, with so much room to the sides. */
  free(b: Box, room = 0.4): boolean {
    if (Math.hypot(Math.max(b.x0, Math.min(0, b.x1)), Math.max(b.z0, Math.min(this.v.far, b.z1)) - this.v.far) < WIDE + 4 && b.y1 > -34 && b.z1 > this.v.far - WIDE - 4) return false; // (the table, and what holds it up)
    return this.full.every((o) => b.x0 > o.x1 + room || b.x1 < o.x0 - room || b.y0 > o.y1 || b.y1 < o.y0 || b.z0 > o.z1 + room || b.z1 < o.z0 - room);
  }

  /** Whether there is rock behind something on a wall. (Across the gorge another one may open, and what was measured ends there.) */
  private backed(h: { x: number; z: number; turn: number }, hx: number, y: number): boolean { return [-0.9, 0, 0.9].every((a) => this.lie.ground(outX(h, a * hx, -1.2), outZ(h, a * hx, -1.2)) > y - 0.6); }

  // --- On beams ----------------------------------------------------------------------------------------------------
  /** Beams out of the rock under something of half the width `hx`, whose front stands so far out of the wall at its height, and a strut under each. */
  private hold(side: Side, x: number, z: number, turn: number, y: number, hx: number, front: number, r = 0.15, least = 1.6): void {
    const o = { x, z, turn }, n = Math.max(1, Math.round(hx * 2 / 3.7));
    for (let i = 0; i <= n; i++) {
      const a = (i / n - 0.5) * 2 * (hx - 0.35), hxp = outX(o, a, front - 0.45), hzp = outZ(o, a, front - 0.45), out = Math.abs(hzp - this.lie.face(side, hxp, y - 0.5)), down = Math.max(least, out * this.between(0.95, 1.35)), foot = y - 0.5 - down, fx = hxp + (this.roll() - 0.5) * 0.5, fz = this.lie.face(side, fx, foot);
      if (Math.abs(hzp - fz) < 0.5) continue;
      this.v.struts.push({ a: [fx, foot, fz - side * 0.35], b: [hxp, y - 0.42, hzp], r: r * (this.v.strict ? 1 : this.between(0.8, 1.25)) });
    }
  }
  /** A deck on the wall at a height, so deep in front of the rock. -1: there is no room for it. `up`: what is to stand on it needs so much. */
  ledge(side: Side, x: number, y: number, hx: number, deep: number, o: { up?: number; rail?: boolean; must?: boolean; dip?: number } = {}): number {
    const h = holdOf(this.lie, side, x, y, Math.max(3, hx * 0.8)), back = 1.3, hz = (deep + back) / 2, p = { x: h.x, z: h.z, turn: h.turn }, cx = outX(p, 0, (deep - back) / 2), cz = outZ(p, 0, (deep - back) / 2);
    const box = this.boxOf({ x: cx, z: cz, turn: h.turn }, hx, hz, y - 1.6, y + (o.up ?? 2.6)); if (!o.must && !(this.free(box) && this.backed(h, hx, y))) return -1;
    this.full.push(box);
    const n = this.v.decks.push({ side, kind: "beams", low: y - 0.5, x: cx, z: cz, y, hx, hz, turn: h.turn, sx: 0, sz: 0, cross: hx > hz, gone: 0, rail: o.rail ?? true, gates: [], first: 0, last: 0 }) - 1;
    this.hold(side, h.x, h.z, h.turn, y, hx, deep);
    return n;
  }
  /** A house on a deck, its back in the rock: `a` where along the deck, `deep` how far it stands out of the wall there. */
  home(deck: number, a: number, hx: number, deep: number, o: Partial<Home> = {}): Home {
    const p = this.v.decks[deck], x0 = outX(p, a, -p.hz), z0 = outZ(p, a, -p.hz), floors = o.floors ?? (this.chance(0.4) ? 2 : 1), high = o.high ?? this.between(2.45, 2.8), hz = (deep + 1.3) / 2, x = x0 + Math.sin(p.turn) * hz, z = z0 + Math.cos(p.turn) * hz;
    return this.put({ side: p.side, x, z, y: p.y, hx, hz, turn: p.turn + (this.v.strict ? 0 : (this.roll() - 0.5) * 0.06), floors, high, deck, ...o });
  }
  put(o: Partial<Home> & Pick<Home, "side" | "x" | "z" | "y" | "hx" | "hz" | "turn" | "floors" | "high" | "deck">): Home {
    const cover = o.cover ?? this.pick(["shed", "shed", "gable", "gable"] as const), crooked = this.v.strict ? 0 : 0.03;
    const h: Home = { back: false, jut: o.floors > 1 && this.chance(0.6) ? this.between(0.25, 0.55) : 0, make: this.pick(["plaster", "plaster", "mixed", "mixed", "boards"] as const), cover, peak: cover === "gable" ? o.hx * this.between(0.42, 0.62) : cover === "shed" ? o.hz * this.between(0.5, 0.7) : 0, balconies: [], lx: (this.roll() - 0.5) * crooked, lz: (this.roll() - 0.5) * crooked, ruin: 0, dice: this.roll(), ...o };
    this.v.homes.push(h); return h;
  }
  /** A house with beams of its own under it, right on the wall. Null: no room. */
  perch(side: Side, x: number, y: number, hx: number, deep: number, o: Partial<Home> & { floors: number }): Home | null {
    const h = holdOf(this.lie, side, x, y, hx), back = 1.6 + (o.back ? 2 : 0), hz = (deep + back) / 2, cx = outX(h, 0, (deep - back) / 2), cz = outZ(h, 0, (deep - back) / 2), high = o.high ?? this.between(2.45, 2.8), box = this.boxOf({ x: cx, z: cz, turn: h.turn }, hx + 0.2, hz + 0.6, y - 1.4, y + o.floors * high + 2.4);
    if (!this.free(box) || !this.backed(h, hx, y)) return null;
    this.full.push(box); this.hold(side, h.x, h.z, h.turn, y, hx, deep, 0.17, 3.6);
    return this.put({ side, x: cx, z: cz, y, hx, hz, turn: h.turn, high, deck: -1, ...o });
  }

  // --- On the shelf ------------------------------------------------------------------------------------------------
  /** A terrace on the shelf of a wall, its front so far from the zero of the space. Its walls reach down to the ground. */
  terrace(side: Side, x: number, z: number, y: number, hx: number, hz: number, turn: number, o: { soil?: boolean; rail?: boolean; must?: boolean; up?: number } = {}): number {
    const box = this.boxOf({ x, z, turn }, hx, hz, y - 5, y + (o.up ?? 2.4)); if (!o.must && !this.free(box, -0.1)) return -1;
    this.full.push(box);
    let low = y - 0.8; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) low = Math.min(low, this.lie.ground(outX({ x, turn }, a * hx, b * hz), outZ({ z, turn }, a * hx, b * hz)) - 0.7);
    return this.v.decks.push({ side, kind: o.soil ? "soil" : "stone", low, x, z, y, hx, hz, turn, sx: 0, sz: 0, cross: false, gone: 0, rail: o.rail ?? false, gates: [], first: 0, last: 0 }) - 1;
  }

  // --- Ways --------------------------------------------------------------------------------------------------------
  edge(deck: number, x: number, z: number, back = 0.1): [number, number, number] {
    const p = this.v.decks[deck], a = inX(p, x, z), b = inZ(p, x, z), t = Math.min((p.hx - back) / Math.max(1e-6, Math.abs(a)), (p.hz - back) / Math.max(1e-6, Math.abs(b)), 1), ex = outX(p, a * t, b * t), ez = outZ(p, a * t, b * t);
    return [ex, floorAt(p, ex, ez), ez];
  }
  /** Joins two decks at the places on their edges that are nearest to `aim`. */
  join(from: number, to: number, o: { wide?: number; aim?: readonly [number, number]; kind?: Way["kind"] } = {}): Way {
    const p = this.v.decks[from], q = this.v.decks[to], aim = o.aim ?? [(p.x + q.x) / 2, (p.z + q.z) / 2];
    let a = this.edge(from, aim[0], aim[1]), b = this.edge(to, aim[0], aim[1]);
    if (!o.aim && Math.hypot(a[0] - b[0], a[2] - b[2]) > 0.5) { b = this.edge(to, a[0], a[2]); a = this.edge(from, b[0], b[2]); }
    const run = Math.hypot(b[0] - a[0], b[2] - a[2]), rise = Math.abs(b[1] - a[1]), wide = o.wide ?? 1.3;
    return this.way(from, to, a, b, wide, o.kind ?? (rise > run * 0.95 ? "ladder" : rise > Math.max(0.5, run * 0.2) ? "steps" : run > 6.5 ? "hung" : "walk"));
  }
  way(from: number, to: number, a: P3, b: P3, wide: number, kind: Way["kind"]): Way {
    const way: Way = { from, to, a, b, wide, kind, lost: false };
    this.v.decks[from].gates.push({ x: a[0], z: a[2], wide: Math.max(1.2, wide) }); this.v.decks[to].gates.push({ x: b[0], z: b[2], wide: Math.max(1.2, wide) });
    this.v.ways.push(way); return way;
  }
  /** A ladder from the walk of a deck up to the front edge of one that hangs over it; `a`: where along the lower one. */
  ladder(low: number, high: number): Way | null {
    const p = this.v.decks[low], q = this.v.decks[high], sign = p.side; let best: [number, P3, P3] | null = null;
    for (let i = 0; i <= 16; i++) {
      const a = (i / 8 - 1) * (q.hx - 0.5), x = outX(q, a, q.hz + 0.06), z = outZ(q, a, q.hz + 0.06), b: P3 = [x, q.y, z];
      // (Its foot stands farther out than its head.)
      const px = x, pz = Math.max(sign * z, Math.min(sign * outZ(p, inX(p, px, z), p.hz - 0.5), sign * z + (q.y - p.y) * 0.3)) * sign, u = inX(p, px, pz), w = inZ(p, px, pz); if (Math.abs(u) > p.hx - 0.4 || Math.abs(w) > p.hz - 0.2) continue;
      const taken = this.v.homes.some((h) => h.deck === low && Math.abs(inX(h, px, pz)) < h.hx + 0.35 && Math.abs(inZ(h, px, pz)) < h.hz + 0.35), bad = (taken ? 100 : 0) + Math.abs(a) * 0.1 * this.between(0.4, 1.6); if (taken) continue;
      if (!best || bad < best[0]) best = [bad, [px, p.y, pz], b];
    }
    return best && this.way(low, high, best[1], best[2], 0.6, "ladder");
  }
}
