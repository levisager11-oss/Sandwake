// An iron works in the black land, as plain numbers: the old flow it stands on and is dug into, its walls with the hearths in
// them, furnaces, chimneys, low houses of basalt, bellows, stairs and iron ways, heaps of slag, and one tall thing by which
// one knows it from afar. What is drawn (render/havens/forge.ts) and what stops an aircraft or a walker (forge-solid.ts) are
// both worked out from this.
//
// It has the same space as every haven: x to the right as one looks from the table at the works, y up from the table's top,
// z towards the table. The middle of the table lies at (0, `far`). Whatever has a direction of its own is turned like the
// boxes of render/havens/kit.ts: its own x points to (cos, -sin), its own z to (sin, cos).
import { noise, rand2 } from "./noise";
import { clamp, inX, inZ, outX, outZ, WIDE, type P3 } from "./stilts";

export type { P3 } from "./stilts";
export type Lie = (x: number, z: number) => number;

/** A flow of lava that has come to rest: an uneven round with a flat back and a steep brow. Works stand on old ones; young ones have run into them. */
export interface Flow { x: number; z: number; rx: number; rz: number; top: number; /** How far its foot lies out before the brow, in front (towards the table) and behind (m). */ front: number; back: number; seed: number; young: boolean }
/** An opening in the front of a wall: `u` its middle, `y` its sill. `heat`: how the fire in it burns, 0 (out) to 1. */
export interface Arch { u: number; y: number; w: number; h: number; deep: number; heat: number; kind: "hearth" | "room" | "slit" }
/** A wall of basalt blocks as thick as a house, or a paved floor: level on top, its sides leaning back a little. The openings are in the side that looks along its own z. */
export interface Bank { x: number; z: number; hx: number; hz: number; turn: number; top: number; foot: number; lean: number; arches: Arch[]; /** A rail runs round its top. */ rail: boolean }
export type Cover = "vault" | "slab" | "iron" | "hall";
export interface House {
  x: number; z: number; /** Its floor. */ y: number;
  /** Half its size. The ridge runs along its own x, the door is in the side that looks along its own z. */
  hx: number; hz: number; turn: number; wall: number; peak: number; cover: Cover;
  /** 0 whole, up to 1: nothing but walls. How much light is in it, 0 to 1; and whether it is a smithy with a fire of its own. */
  ruin: number; lit: number; smithy: boolean; dice: number;
  /** Which arches a hall has in its long side. */
  bays: number;
}
/** A chimney: round, or square; its foot, its head, half its width at both. `smoke`: how much, 0 to 1. A broken one ends where it ends. */
export interface Stack { x: number; z: number; y: number; top: number; r0: number; r1: number; square: boolean; smoke: number; broken: boolean; great: boolean }
/** A furnace: a round tower with iron bands, open above, where it is fed. */
export interface Furnace { x: number; z: number; y: number; top: number; r0: number; r1: number; fire: number }
/** A bellows as high as a house: leather between frames, a beam over it. `phase` in its beat; one that is still has none. */
export interface Bellows { x: number; z: number; y: number; r: number; high: number; turn: number; phase: number; still: boolean }
export type Stuff = "slag" | "ore" | "coal" | "scrap";
export interface Heap { x: number; z: number; y: number; r: number; high: number; stuff: Stuff; /** Slag that has only just been tipped runs down it. */ hot: boolean }
/** Where something is stored, in rows: bars of iron, plates, ribs for wings. */
export interface Store { x: number; z: number; y: number; hx: number; hz: number; turn: number; kind: "bars" | "ribs" | "plates" }
/** A way: steps of stone, or an iron one on legs. */
export interface Way { a: P3; b: P3; wide: number; kind: "steps" | "iron"; lost: boolean; /** It has rails, and a tub stands on it. */ rails: boolean }
/** What one knows the works by. `r`: half the width of the wheel, or the reach of the crane. */
export interface Mark { kind: "chimney" | "wheel" | "crane" | "bell" | "row"; x: number; z: number; y: number; top: number; r: number; turn: number }
/** Young lava that has run over an edge and hangs there: a line of places, and how thick it is at each. */
export interface Tongue { path: P3[]; r: number[] }
/** A pipe of iron that leads the wind to a hearth, or a shaft that turns: its places, and half its width. */
export interface Pipe { path: P3[]; r: number }

export interface Works {
  far: number;
  /** Which arrangement it is (see forge-plans.ts). */
  plan: string;
  /** Built by somebody with a ruler (the cold ones); and left by everybody. */
  strict: boolean; left: boolean;
  /** How high the lava lies at a place. */
  lie: Lie;
  /** How high the back of the great flow lies on which it stands. */
  level: number;
  flows: Flow[]; banks: Bank[]; houses: House[]; stacks: Stack[]; furnaces: Furnace[]; bellows: Bellows[]; heaps: Heap[]; stores: Store[]; ways: Way[]; tongues: Tongue[]; pipes: Pipe[];
  mark: Mark;
  bridge: { a: P3; b: P3; lost: boolean };
}

const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// --- Flows ----------------------------------------------------------------------------------------------------------
/** How far the brow of a flow lies from its middle in a direction (angle from x towards z), and how far out from there its foot (m). */
export function browOf(f: Flow, a: number): { r: number; out: number } {
  const c = Math.cos(a), s = Math.sin(a), n = 3.4, r = (Math.abs(c / f.rx) ** n + Math.abs(s / f.rz) ** n) ** (-1 / n), lobes = f.young ? 0.15 : 0.07;
  return { r: r * (1 + lobes * noise(c * 2.3 + f.seed, s * 2.3 - f.seed, 134) + 0.035 * noise(c * 7 + f.seed, s * 7, 135)), out: (f.back + (f.front - f.back) * smooth(-0.15, 0.75, s)) * (1 + 0.28 * noise(c * 3.1 - f.seed, s * 3.1, 136)) };
}
/** Under its brow an old flow breaks off, down to this share of its height and over this share of the way out; what has fallen lies before that in a slope. */
export const BREAK = 0.46, SHEER = 0.13;
/** Up to where the side of a flow reaches at a share of the way out from its brow (0) to its foot (1), 1 at the brow. A young one only bulges, and frays out below. */
export const slopeOf = (t: number, young: boolean): number => t <= 0 ? 1 : t >= 1 ? 0 : young ? 1 - t * (0.80 + 0.20 * t) : t < SHEER ? 1 - t / SHEER * (1 - BREAK) : BREAK * (1 - (t - SHEER) / (1 - SHEER)) ** 1.15;
/** How high a flow lies at a place; -Infinity beside it. */
export function flowAt(f: Flow, x: number, z: number, lie: Lie): number {
  const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz), { r, out } = browOf(f, Math.atan2(dz, dx));
  if (d > r + out) return -Infinity;
  if (d <= r) return f.top;
  const low = lie(x, z);
  return low + (f.top - low) * slopeOf((d - r) / out, f.young);
}

/** Puts a works together: dice of its own, and everything that follows from where things stand. */
export class Builder {
  private at = 0;
  readonly w: Works;
  constructor(readonly seed: number, plan: string, lie: Lie) {
    this.w = { far: 90, plan, strict: false, left: false, lie, level: -4, flows: [], banks: [], houses: [], stacks: [], furnaces: [], bellows: [], heaps: [], stores: [], ways: [], tongues: [], pipes: [], mark: { kind: "chimney", x: 0, z: 0, y: 0, top: 0, r: 0, turn: 0 }, bridge: { a: [0, 0, 0], b: [0, 0, 0], lost: false } };
  }
  roll(): number { return rand2(this.at++, this.seed, 931); }
  between(a: number, b: number): number { return a + (b - a) * this.roll(); }
  chance(p: number): boolean { return this.roll() < p; }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.roll() * list.length) % list.length]; }
  /** Out of line, unless somebody has used a ruler. */
  askew(much: number): number { const q = this.roll() - 0.5; return this.w.strict ? 0 : q * 2 * much; }

  /** The lowest and the highest ground under something. */
  under(x: number, z: number, hx: number, hz: number, turn = 0): { low: number; high: number } {
    const o = { x, z, turn }, n = Math.max(2, Math.min(10, Math.round(hx / 2))), m = Math.max(2, Math.min(10, Math.round(hz / 2))); let low = Infinity, high = -Infinity;
    for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const h = this.w.lie(outX(o, i / n * hx, j / m * hz), outZ(o, i / n * hx, j / m * hz)); low = Math.min(low, h); high = Math.max(high, h); }
    return { low, high };
  }
  /** What one stands on at a place: lava as it lies there, or a flow, or something paved. */
  on(x: number, z: number): number {
    const { w } = this; let y = w.lie(x, z);
    for (const f of w.flows) y = Math.max(y, flowAt(f, x, z, w.lie));
    for (const b of w.banks) if (Math.abs(inX(b, x, z)) < b.hx && Math.abs(inZ(b, x, z)) < b.hz) y = Math.max(y, b.top);
    return y;
  }

  flow(x: number, z: number, rx: number, rz: number, top: number, front = 8, back = 24, young = false): Flow { const f: Flow = { x, z, rx, rz, top, front, back, seed: this.roll() * 40, young }; this.w.flows.push(f); return f; }
  /** A wall from the ground up to `top`; `foot`: where its openings begin, if that is not at the ground before it. */
  bank(x: number, z: number, hx: number, hz: number, top: number, o: Partial<Bank> = {}): Bank {
    const turn = o.turn ?? 0, g = this.under(x, z, hx + 1, hz + 1, turn), b: Bank = { x, z, hx, hz, turn, top, foot: g.low - 1.2, lean: 0.07, arches: [], rail: false, ...o };
    this.w.banks.push(b); return b;
  }
  house(x: number, z: number, hx: number, hz: number, o: Partial<House> = {}): House {
    const cover = o.cover ?? this.pick(["vault", "vault", "slab", "slab", "iron"] as const), wall = o.wall ?? this.between(2.7, 3.4);
    // (It stands as high as what is highest under it, and is sunk into that by a step.)
    const turn = o.turn ?? this.askew(0.16), y = o.y ?? this.on(x, z) - 0.15;
    const h: House = { x, z, y, hx, hz, turn, wall, cover, peak: cover === "slab" ? 0 : cover === "vault" ? hz * this.between(0.42, 0.6) : hz * this.between(0.5, 0.66), ruin: 0, lit: 0.7, smithy: false, dice: this.roll(), bays: 0, ...o };
    this.w.houses.push(h); return h;
  }
  stack(x: number, z: number, y: number, top: number, r0: number, o: Partial<Stack> = {}): Stack { const s: Stack = { x, z, y, top, r0, r1: o.r1 ?? r0 * 0.6, square: false, smoke: 0, broken: false, great: false, ...o }; this.w.stacks.push(s); return s; }
  furnace(x: number, z: number, y: number, top: number, r0: number, fire: number): Furnace { const f: Furnace = { x, z, y, top, r0, r1: r0 * 0.66, fire }; this.w.furnaces.push(f); return f; }
  /** A row of bellows, one drawing breath while the next one blows. */
  blow(x: number, z: number, y: number, n: number, turn: number, r = 1.7, high = 5.6): void { const o = { x, z, turn }; for (let k = 0; k < n; k++) { const a = (k - (n - 1) / 2) * (r * 2 + 1.1); this.w.bellows.push({ x: outX(o, a, 0), z: outZ(o, a, 0), y, r, high: high * (this.w.strict ? 1 : this.between(0.92, 1.08)), turn, phase: k / n, still: this.w.left }); } }
  heap(x: number, z: number, r: number, stuff: Stuff, o: Partial<Heap> = {}): Heap { const h: Heap = { x, z, y: this.under(x, z, r * 0.7, r * 0.7).low, r, high: r * (stuff === "scrap" ? 0.42 : 0.62), stuff, hot: false, ...o }; this.w.heaps.push(h); return h; }
  store(x: number, z: number, hx: number, hz: number, kind: Store["kind"], turn = 0, y = this.on(x, z)): void { this.w.stores.push({ x, z, y, hx, hz, turn, kind }); }
  way(a: P3, b: P3, wide: number, kind: Way["kind"], rails = false): Way { const w: Way = { a, b, wide, kind, lost: false, rails }; this.w.ways.push(w); return w; }
  /** Whether nothing stands within `room` of a place on the same level. */
  free(x: number, z: number, room: number, y = this.on(x, z)): boolean {
    const { w } = this, off = (o: { x: number; z: number; turn: number; hx: number; hz: number }): number => Math.max(Math.abs(inX(o, x, z)) - o.hx, Math.abs(inZ(o, x, z)) - o.hz);
    return w.houses.every((h) => off(h) > room) && w.stacks.every((s) => Math.hypot(s.x - x, s.z - z) > s.r0 + room) && w.furnaces.every((f) => Math.hypot(f.x - x, f.z - z) > f.r0 + room) && w.bellows.every((b) => Math.hypot(b.x - x, b.z - z) > b.r * 1.5 + room)
      && w.heaps.every((h) => Math.hypot(h.x - x, h.z - z) > h.r + room) && w.stores.every((s) => off(s) > room) && Math.hypot(w.mark.x - x, w.mark.z - z) > (w.mark.kind === "row" ? 0 : 4.4) + room
      && w.ways.every((v) => { const dx = v.b[0] - v.a[0], dz = v.b[2] - v.a[2], l = dx * dx + dz * dz || 1, t = clamp(((x - v.a[0]) * dx + (z - v.a[2]) * dz) / l, 0, 1); return Math.hypot(x - v.a[0] - dx * t, z - v.a[2] - dz * t) > v.wide / 2 + room || Math.abs(v.a[1] + (v.b[1] - v.a[1]) * t - y) > 6; })
      && w.banks.every((b) => b.top <= y + 0.7 || off(b) > room) && Math.hypot(x, z - w.far) > WIDE + 3 + room && Math.abs(x - w.bridge.a[0]) + Math.max(0, w.bridge.a[2] - 4 - z) > 1.8 + room;
  }
  /** Little houses wherever there is room for one, in a part of the works. */
  *dwell(n: number, x0: number, x1: number, z0: number, z1: number, o: { smithy?: number; big?: number } = {}): Generator<undefined, void> {
    for (let t = 0, k = 0; t < n * 14 && k < n; t++) {
      if (t % 4 === 3) yield;
      const x = this.between(x0, x1), z = this.between(z0, z1), size = o.big ?? 1, hx = this.between(3.1, 4.9) * size, hz = this.between(2.5, 3.3) * size, y = this.on(x, z), r = Math.hypot(hx, hz);
      // (All of it on one level, and room to go round it.)
      if (!this.free(x, z, r * 0.86, y) || [0, 1, 2, 3, 4, 5, 6, 7].some((q) => Math.abs(this.on(x + Math.cos(q * Math.PI / 4) * r, z + Math.sin(q * Math.PI / 4) * r) - y) > 0.6)) continue;
      // Doors look to the yard, or to the table.
      const smithy = this.chance(o.smithy ?? 0.3), turn = this.askew(0.22) + (this.chance(0.35) ? (x > 0 ? -1 : 1) * Math.PI / 2 : 0);
      const h = this.house(x, z, hx, hz, { smithy, turn, lit: this.chance(0.75) ? this.between(0.5, 1) : 0.05 }), a = (this.chance(0.5) ? 1 : -1) * (hx - 0.75), roof = h.y + h.wall + (h.cover === "slab" ? 0.3 : h.peak * 0.55);
      if (this.chance(smithy ? 1 : 0.6)) this.stack(outX(h, a, -hz * 0.35), outZ(h, a, -hz * 0.35), h.y, roof + this.between(1.9, smithy ? 5 : 3.4), smithy ? 0.72 : 0.52, { square: true, r1: smithy ? 0.52 : 0.42, smoke: smithy ? this.between(0.5, 0.8) : this.chance(0.5) ? this.between(0.25, 0.5) : 0 });
      k++;
    }
  }
  /** The bridge from the table to the works: where it begins there. */
  arrive(x: number, z: number, tx: number): void { const { w } = this; w.bridge = { a: [x, this.on(x, z - 0.6) + 0.06, z], b: [tx, 0.08, w.far - 31], lost: w.left }; }
}

// --- The table ------------------------------------------------------------------------------------------------------
/** What the table stands on: a ring of piers with round arches between them, and a thick one in the middle. How many, how far out, half their width across and along the way out, and how much wider their feet are (m). */
export const PIERS = { many: 10, r: 26.6, across: 1.75, deep: 2.3, more: 0.9, heart: 4.6 } as const;
/** How thick the top of the table is, and where the arches under it spring and crown (m below its top). */
export const SLAB = 1.5, CROWN = 2.6;
/** Half the clear width between two piers (m), and with it the height of the round arch. */
export const SPAN = PIERS.r * Math.sin(Math.PI / PIERS.many) - PIERS.across;

// --- Measures of the tall things, for the picture and for what stops one ----------------------------------------------
/** The wind wheel: its tower ends here, and the axle lies so far before the middle of it (m). */
export const wheelAt = (m: Mark): { neck: number; hub: P3 } => { const hub = m.top - m.r, ahead = 3.4; return { neck: hub - 1.6, hub: [m.x + Math.sin(m.turn) * ahead, hub, m.z + Math.cos(m.turn) * ahead] }; };
/** The crane: head of its mast, the foot and the tip of its arm, the box of stones at its back. */
export function craneAt(m: Mark): Record<"head" | "heel" | "tip" | "back", [number, number, number]> {
  const s = Math.sin(m.turn), c = Math.cos(m.turn), head = m.y + (m.top - m.y) * 0.86;
  return { head: [m.x, head, m.z], heel: [m.x + s * 0.9, m.y + 3.4, m.z + c * 0.9], tip: [m.x + s * m.r, m.top, m.z + c * m.r], back: [m.x - s * 6.4, m.y + 3.6, m.z - c * 6.4] };
}
/** The bell tower: half its width below and above, and where the open storey with the bells begins. */
export const TOWER = { low: 3.5, high: 2.6, open: 8.2, roof: 2.6 } as const;
