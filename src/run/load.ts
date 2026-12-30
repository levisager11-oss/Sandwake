// The great load: something huge that two to four friends carry on ropes between their aircraft. Every game works it out for itself from where it sees
// the others; the keeper's word on where it is melts into that, like a friend's flight (net/friend.ts). A rope pulls at one's own aircraft in one's own
// game, and that game alone decides when it tears. No picture, no sound and no net in here.
import type { World } from "../core/types";
import type { Flight } from "../flight/flight";
import type { Place } from "../flight/landing";
import { sizeOf, SPECS, type Craft } from "../flight/spec";
import type { Nearest } from "../flight/solids";
import type { Near } from "../world/rocks";

export type LoadKind = "bell" | "mast" | "figure";
export const LOADS: readonly LoadKind[] = ["bell", "mast", "figure"];

/** What makes one fly differently from another. */
interface Form {
  /** From its middle up to the ring of its harness, and down to what it stands on (m); how far it reaches to the side where it bumps into something. */
  ring: number; foot: number; wide: number;
  /** How hard the air holds it back at 36 m/s (times its weight), and how it sways: the push to the side and upwards that comes with its turning (the same). */
  drag: number; side: number; lift: number;
  /** How quickly it turns about its rope, how far to either side (radians), and how it swings below its ring (1/s). */
  turns: number; roams: number; swings: number;
  /** Fallen, it lies on its side: so far is its middle over the sand then (m). And how far it reaches to the front and to the rear of its middle, more than to the side. */
  lies: number; long: number;
}
export const FORMS: Readonly<Record<LoadKind, Form>> = {
  bell: { ring: 2.7, foot: 1.35, wide: 1.6, drag: 0.1, side: 0.03, lift: 0, turns: 0.35, roams: 0.5, swings: 2, lies: 1.1, long: 0 },
  mast: { ring: 3.4, foot: 0.75, wide: 2.2, drag: 0.15, side: 0.13, lift: 0.04, turns: 0.62, roams: 1.1, swings: 1.8, lies: 0.75, long: 5.4 },
  figure: { ring: 3, foot: 2.1, wide: 1.7, drag: 0.12, side: 0.1, lift: 0.1, turns: 0.5, roams: 0.7, swings: 1.9, lies: 0.9, long: 0.8 },
};

const G = 11, TURN = 2 * Math.PI;
/** Length of a rope (m), from which share of it on it pulls, and with what force the load is held at its full length (m/s², on the load). */
export const LONG = 38; const FROM = 0.9, FULL = 1.3 * G;
/** The drum in the harness gives rope from here on, and holds no harder than this (m/s²): so a rope never jerks. So much more there is on it (m), and how fast it winds in again (m/s). */
const GIVES = 1.45 * G, MOST = 1.85 * G, MORE = 26, WINDS = 5;
/** The brake is loose while the load stands and not two of them are up: whoever flies off first has rope to wait for the others (m, m/s²). */
const LOOSE = 2.2, LEASH = 160;
/** While it is lifted off the drums take hold little by little (s), and only so far (0 to 1) that no rope bears too much, until they have wound in what that has cost (m). */
const TAKES = 2.2, LIFTS = 0.68, WOUND = 4;
/** How a pull that changes is slowed (1/s), and how what swings about is calmed by all that rubs: a little always, more when it is wild (1/s, 1/m). */
const CALMS = 1.3, RUBS = 0.07, WILD = 0.014;
/** So long a rope bears more than it should, in all (s), and how fast it recovers (s for the whole of it); the last one bears it alone for only so long (s). */
const BEARS = 2, MENDS = 45, ALONE = 0.9;
/** How much of what a rope holds is felt by a Heron, by how many there are; and how heavy the others are beside it. */
const FELT = 0.42, HEAVY: Readonly<Record<Craft, number>> = { swift: 0.92, heron: 1, lammer: 2.1, shrike: 1.05, fulmar: 1.45, kestrel: 0.96 };
/** One who carries something alone: it is a smaller thing, by what their wings are made for, on a shorter rope (m), and what of it is felt goes by how strong those are; and it never tears: whoever is held fast is held fast. */
const SMALL: Readonly<Record<Craft, number>> = { swift: 0.66, heron: 0.8, lammer: 1, shrike: 0.76, fulmar: 0.66, kestrel: 0.7 }, PULLS: Readonly<Record<Craft, number>> = { swift: 0.18, heron: 0.21, lammer: 0.08, shrike: 0.19, fulmar: 0.08, kestrel: 0.18 }, SHORT = 26;
/** Nobody waits for others then: the drum takes hold as soon as one is off the ground (m, s). And what is caught behind a rock or the rim of a table is hauled over it once the rope has been out for so long (s), harder than anything else is pulled. */
const OFF = 3, QUICK = 0.9, HAULS = 2.6;
export const CAUGHT = 1.2;
/** How quickly a change of the pull is felt (1/s). */
const SOFT = 11;
/** How the keeper's word melts in (1/s), and beyond which it is simply somewhere else (m). */
const MELTS = 4, ELSEWHERE = 60;
/** On the haven's table for so long it is there (s); and nobody's word for so long, one's own holds (s). */
const STANDS = 2, SILENT = 1.5;
/** How long is remembered where it was (s). */
const KEEPS = 1.2;

export interface Carrier {
  readonly id: string; readonly kind: Craft;
  readonly x: number; readonly y: number; readonly z: number; readonly vx: number; readonly vy: number; readonly vz: number;
  /** Their own game says that their rope holds. False too for whoever is down, or on somebody's seat. */
  readonly holds: boolean;
}
export interface Rope {
  readonly id: string; holds: boolean;
  /** So much rope is out beyond its length (m). */
  out: number;
  /** How hard it pulls at the load just now (m/s²), and how much it has borne of what it can bear (0 to 1). */
  pull: number; worn: number;
  /** How firmly its drum holds: 0 while the load waits on the ground, 1 in flight. */
  grip: number;
  /** Since it tore or was let go (s). */
  gone: number;
  /** Where it holds at the aircraft, as it was in the last step. */
  x: number; y: number; z: number; vx: number; vy: number; vz: number; seen: boolean;
  /** Where its aircraft was said to be. */
  ox: number; oy: number; oz: number;
}
/** Where it is and how it moves: its middle, how it is turned about its rope, and which way its ring points (the flat part of a direction of length 1). */
export interface Lie { x: number; y: number; z: number; vx: number; vy: number; vz: number; turn: number; spin: number; ux: number; uz: number; wx: number; wz: number }
export interface Load extends Lie {
  readonly kind: LoadKind; readonly ropes: readonly Rope[];
  /** There has only ever been one rope to it; how large it is beside a great one (1), and how long the ropes are (m). */
  readonly alone: boolean; readonly size: number; readonly long: number;
  /** For how long it has been caught somewhere, for one alone (s): then it comes over whatever holds it. */
  caught: number;
  /** Carried; set down on the haven's table; fallen, and lost. */
  fate: "carried" | "there" | "lost";
  /** How long it has been worked out (s), and how long it has stood still on the ground (s, 0 in the air). */
  t: number; rests: number;
  /** It has been in the air. */
  up: boolean;
  /** The pull on one's own aircraft as it is felt (m/s²): never all of a sudden. */
  px: number; py: number; pz: number;
  /** The clapper of the bell, against the plumb line (radians). */
  cx: number; cz: number; cwx: number; cwz: number;
  /** Where it really is as far as one knows; what one sees (this) is that and a difference that melts away. */
  readonly real: Lie;
  readonly off: Lie;
  /** Since the keeper has been heard (s). */
  silent: number;
  readonly was: { t: number; at: Lie }[];
}
/** What the keeper says of it: place, speed, turn and its speed, which way it leans, how much rope each has out (-1: gone), and its fate. */
export type Told = number[];
export interface Around extends World {
  /** The table it is to be set down on, and the one it comes from. */
  readonly table: Place | null; readonly from?: Place | null;
  readonly nearest?: Nearest;
}
/** What is felt and heard of it in a step. */
export interface Felt {
  /** What one's rope does to one's own aircraft (m/s²). */
  ax: number; ay: number; az: number;
  /** How much one's own rope is strained, and any of them (0 to 1). */
  groans: number; strained: number;
  /** One's own rope has torn in this step. */
  tore: boolean;
  /** The clapper strikes: how hard, 0 to 1. */
  rings: number;
  /** It comes down on sand or stone, or hits rock: how fast (m/s). */
  knocks: number;
}

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const turned = (a: number): number => a - TURN * Math.round(a / TURN);
const lie = (x = 0, y = 0, z = 0): Lie => ({ x, y, z, vx: 0, vy: 0, vz: 0, turn: 0, spin: 0, ux: 0, uz: 0, wx: 0, wz: 0 });
const KEYS = ["x", "y", "z", "vx", "vy", "vz", "turn", "spin", "ux", "uz", "wx", "wz"] as const;
const PAIRS = [["x", "vx"], ["y", "vy"], ["z", "vz"], ["turn", "spin"], ["ux", "wx"], ["uz", "wz"]] as const;

/** One of its kind at a place, on ropes to all of these: standing there, or in the air with a speed. The same list in the same order in every game. `craft`: what somebody flies who carries it alone. */
export function newLoad(kind: LoadKind, at: { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; turn?: number }, who: readonly string[], craft: Craft = "heron"): Load {
  const alone = who.length === 1, size = alone ? SMALL[craft] : 1, speed = at.vx !== undefined || at.vz !== undefined, here = Object.assign(lie(at.x, at.y + (speed ? 0 : FORMS[kind].foot * size), at.z), { vx: at.vx ?? 0, vy: at.vy ?? 0, vz: at.vz ?? 0, turn: at.turn ?? 0 });
  return {
    ...here, kind, alone, size, long: alone ? SHORT : LONG, caught: 0, fate: "carried", t: 0, rests: speed ? 0 : 1, up: speed, px: 0, py: 0, pz: 0, cx: 0, cz: 0, cwx: 0, cwz: 0, real: { ...here }, off: lie(), silent: 99, was: [],
    ropes: who.map((id) => ({ id, holds: true, out: 0, pull: 0, worn: 0, grip: speed ? 1 : 0, gone: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seen: false, ox: NaN, oy: NaN, oz: NaN })),
  };
}
export const ropeOf = (l: Load, id: string): Rope | undefined => l.ropes.find((r) => r.id === id);
/** From the foot of the load to the feet of an aircraft that carries it (m): for the helping hand over a table, see `hangs` in run.ts. Over the middle of the table a little less, so that it really comes down there, and not on the rim. Null if it holds nothing, or what it holds stands. */
export function hangs(l: Load, id: string, f: { x: number; y: number; z: number; spec: { stand: number } }, table: Place): { x: number; y: number; z: number } | null {
  if (l.fate !== "carried" || !l.up || l.rests > 0.15 || !ropeOf(l, id)?.holds) return null;
  const x = f.x - l.x, z = f.z - l.z, k = Math.min(1, l.long / Math.max(1, Math.hypot(x, z))), down = 2.8 * smooth(0.9, 0.6, Math.hypot(l.x - table.x, l.z - table.z) / table.r) - 0.5;
  return { x: x * k, y: Math.max(0, f.y - f.spec.stand - (l.y - FORMS[l.kind].foot * l.size) - down), z: z * k };
}

/** The ground for the load. (A table on stilts is only ground for somebody who is over it, and `ground` goes by the aircraft.) */
function floor(w: Around, x: number, z: number, y: number): number {
  let g = w.ground(x, z);
  for (const k of [w.table, w.from]) if (k && y > k.top - 1 && Math.hypot(x - k.x, z - k.z) < k.r) g = Math.max(g, k.top);
  return g;
}
const out: Felt = { ax: 0, ay: 0, az: 0, groans: 0, strained: 0, tore: false, rings: 0, knocks: 0 }, air = { x: 0, y: 0, z: 0 }, rock: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };

/** How hard a rope of this length pulls (m/s²), if it grows at `v` (m/s). `long`: how long it is when it holds the load. */
function pull(far: number, v: number, most: number, long: number): number {
  const s = (far / long - FROM) / (1 - FROM); if (s <= 0) return 0;
  const f = s < 1 ? FULL * (0.35 * s + 0.65 * s * s) : FULL * (1 + 1.65 * (s - 1));
  return clamp(f + CALMS * v * Math.min(1, 3 * s * s), 0, most);
}
const brake = (grip: number, alone = false): { most: number; gives: number; room: number } => { held.most = LOOSE + (MOST - LOOSE) * grip; held.gives = LOOSE * 0.8 + (GIVES - LOOSE * 0.8) * grip; held.room = grip < 1 && !alone ? LEASH : MORE; return held; };
const held = { most: 0, gives: 0, room: 0 };
/** How long it is when it pulls as hard as this. */
const lengthAt = (f: number, long: number): number => { const q = f / FULL, s = q < 1 ? (-0.35 + Math.sqrt(0.1225 + 2.6 * q)) / 1.3 : 1 + (q - 1) / 1.65; return long * (FROM + (1 - FROM) * s); };

/** On by one step. `own`: who one is oneself. What it gives back is used again in the next step. */
export function loadStep(l: Load, carriers: readonly Carrier[], own: string, w: Around, clock: number, dt: number): Felt {
  const form = l.size === 1 ? FORMS[l.kind] : smaller(l), r = l.real, felt = out, need = l.alone ? 1 : 2;
  Object.assign(felt, { ax: 0, ay: 0, az: 0, groans: 0, strained: 0, tore: false, rings: 0, knocks: 0 });
  l.t += dt; l.silent += dt;

  // --- The ropes -----------------------------------------------------------------------------
  let holding = 0, high = 0;
  for (const rope of l.ropes) {
    const c = carriers.find((q) => q.id === rope.id);
    // (Whose rope still holds, each says themselves. Of whom nothing has been heard yet, it does.)
    const holds = l.fate === "carried" && (c ? c.holds : !rope.seen) && (rope.id !== own || rope.holds);
    if (rope.holds && !holds && rope.id === own) felt.tore = true;
    if (holds) rope.gone = 0; else { rope.gone += dt; rope.pull = 0; }
    rope.holds = holds;
    if (!c) continue;
    const hook = c.y - 0.75 * sizeOf(SPECS[c.kind]);
    // (Friends are shown once a picture, and there are several steps to one: in between they go on.)
    if (rope.seen && c.id !== own && c.x === rope.ox && c.y === rope.oy && c.z === rope.oz) { rope.x += c.vx * dt; rope.y += c.vy * dt; rope.z += c.vz * dt; }
    else { rope.x = rope.ox = c.x; rope.oy = c.y; rope.y = hook; rope.z = rope.oz = c.z; }
    rope.vx = c.vx; rope.vy = c.vy; rope.vz = c.vz; rope.seen = true;
    if (rope.holds) { holding++; if (hook > r.y + (l.alone ? OFF : 7)) high++; }
  }
  const still = r.y - form.foot, home = !!w.table && Math.hypot(r.x - w.table.x, r.z - w.table.z) < w.table.r && Math.abs(still - w.table.top) < 1.5;
  // The drums are loose while it stands and waits for the others, and once it stands where it belongs; when two are up each takes hold, little by little.
  const waits = l.rests > 0.25 && (home && l.up || high < need);
  let ax = 0, ay = 0, az = 0, mx = 0, my = 0, mz = 0, sum = 0;
  for (const rope of l.ropes) {
    if (!rope.holds || !rope.seen) continue;
    const { most, gives, room } = brake(rope.grip, l.alone);
    let dx = rope.x - r.x, dy = rope.y - r.y - form.ring, dz = rope.z - r.z; const far = Math.max(0.1, Math.hypot(dx, dy, dz));
    dx /= far; dy /= far; dz /= far;
    const grows = (rope.vx - r.vx) * dx + (rope.vy - r.vy) * dy + (rope.vz - r.vz) * dz;
    // (Caught behind something, and nobody there to help.)
    if (l.alone) l.caught = far > l.long + 0.8 * MORE && rope.grip >= 1 ? l.caught + dt : l.caught > CAUGHT && far > l.long + 4 ? l.caught : 0;
    const comes = l.caught > CAUGHT; let much = comes ? HAULS * G : pull(far - rope.out, grows, most, l.long);
    // The drum gives rope, against its brake; slowly it winds it in again. (One that bears the whole of it alone has to do so under that weight.)
    if (much > gives) rope.out += (much - gives) / 1.1 * dt;
    else if (rope.out > 0 && much < (l.alone ? 0.96 : 0.75) * gives) rope.out = Math.max(0, rope.out - WINDS * dt);
    rope.out = clamp(Math.max(rope.out, far - lengthAt(most, l.long)), 0, room);
    rope.grip = clamp(rope.grip + (waits ? -dt / 0.3 : much > 0.5 && (l.alone || rope.grip < LIFTS || l.up && rope.out < WOUND) ? dt / (l.alone ? QUICK : TAKES) : 0), 0, 1);
    rope.pull = much; ax += dx * much; ay += dy * much; az += dz * much; mx += rope.vx * much; my += rope.vy * much; mz += rope.vz * much; sum += much;
    // What is too much for it. (Lifting it off costs less than flying apart: nobody can help that.)
    const over = rope.grip < 1 ? 0 : clamp((much - FULL) / (MOST - FULL), 0, 1), end = rope.out >= room ? 3 : 0;
    const wears = l.alone ? -1 : holding < 2 && l.up ? 1 / ALONE : over > 0 || end ? (0.25 + 0.35 * over + 1.3 * rope.out / MORE + end) / BEARS : -1 / MENDS;
    rope.worn = clamp(rope.worn + wears * dt, 0, rope.id === own ? 1 : 0.98);
    const groans = Math.max(smooth(0.72 * FULL, 0.95 * MOST, much) * rope.grip, holding < need && l.up ? 1 : 0);
    felt.strained = Math.max(felt.strained, groans);
    if (rope.id === own) { felt.groans = groans; if (rope.worn >= 1) { rope.holds = false; rope.gone = 0; felt.tore = true; } }
  }

  // --- It ------------------------------------------------------------------------------------
  const vx0 = r.vx, vy0 = r.vy, vz0 = r.vz, px = ax, py = ay, pz = az, tight = Math.hypot(ax, ay, az);
  w.wind(r.x, r.y, r.z, clock, air);
  const ox = r.vx - air.x, oy = r.vy - air.y, oz = r.vz - air.z, V = Math.hypot(ox, oy, oz), flat = Math.hypot(ox, oz), q = G * Math.min(V, 90) / 1296;
  ax -= form.drag * q * ox; ay -= form.drag * q * oy + G; az -= form.drag * q * oz;
  if (flat > 3 && !l.rests) {
    // It has a mind of its own: turned against the air it is pushed to one side, and by that it turns back, always a little too far.
    const angle = turned(r.turn - Math.atan2(ox, -oz)), s = Math.sin(2 * angle), press = q * V;
    ax += form.side * press * s * -oz / flat; az += form.side * press * s * ox / flat; ay += form.lift * press * Math.sin(2 * angle + 0.9);
    const rate = form.turns * Math.min(1, flat / 25), wants = form.roams * Math.sin(clock * 0.43 + 1.7 * Math.sin(clock * 0.13));
    r.spin += (rate * rate * Math.sin(wants - angle) - 0.3 * rate * r.spin) * dt;
  }
  if (sum > 0) { const dx = r.vx - mx / sum, dy = r.vy - my / sum, dz = r.vz - mz / sum, k = (RUBS + WILD * Math.hypot(dx, dy, dz)) * Math.min(1, sum / G); ax -= k * dx; ay -= k * dy; az -= k * dz; }
  r.spin *= Math.exp(-(l.rests ? 5 : 0.12) * dt);
  r.vx += ax * dt; r.vy += ay * dt; r.vz += az * dt;
  const bx = r.x, bz = r.z;
  r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; r.turn += r.spin * dt;

  // --- The ground ----------------------------------------------------------------------------
  const tall = Math.sqrt(Math.max(0, 1 - r.ux * r.ux - r.uz * r.uz)), stands = holding > 0 || l.fate === "there" || tall > 0.75, low = stands ? form.foot : form.lies;
  let ground = floor(w, r.x, r.z, r.y), deep = ground + low - r.y; const over = l.caught > CAUGHT;
  if (over && deep > 0) { r.vy = Math.max(r.vy, 6); if (deep > 1.4) deep = 1.4; }
  else if (deep > 1.4) {
    // The edge of a table, a step in the rock: it strikes against it and does not climb it.
    const hard = Math.hypot(r.vx, r.vz); r.x = bx; r.z = bz; r.vx *= -0.2; r.vz *= -0.2; felt.knocks = Math.max(felt.knocks, hard); r.spin += (hard > 4 ? 0.4 : 0) * Math.sign(r.spin || 1);
    ground = floor(w, r.x, r.z, r.y); deep = Math.min(1.4, ground + low - r.y);
  }
  let nx = 0, ny = 1, nz = 0;
  if (deep > 0) {
    const e = 1.2; nx = floor(w, r.x - e, r.z, r.y) - floor(w, r.x + e, r.z, r.y); nz = floor(w, r.x, r.z - e, r.y) - floor(w, r.x, r.z + e, r.y); if (Math.abs(nx) > 4) nx = 0; if (Math.abs(nz) > 4) nz = 0;
    const n = Math.hypot(nx, 2 * e, nz); nx /= n; ny = 2 * e / n; nz /= n;
    r.y += deep;
    const into = -(r.vx * nx + r.vy * ny + r.vz * nz);
    if (into > 0) { r.vx += nx * into; r.vy += ny * into; r.vz += nz * into; if (into > 0.6) felt.knocks = Math.max(felt.knocks, into); }
    // It slides hardly at all: heavy as it is, and with what still hangs on the ropes taken off.
    const v = Math.hypot(r.vx, r.vy, r.vz), slow = 0.75 * (Math.max(0, G - py) * dt + Math.max(0, into));
    if (v <= slow || v < 0.05) { r.vx = r.vy = r.vz = 0; } else { const k = 1 - slow / v; r.vx *= k; r.vy *= k; r.vz *= k; }
    l.rests = v < 0.8 ? l.rests + dt : Math.max(1e-3, l.rests - 2 * dt);
    if (!stands && l.fate !== "there" && v > 1) { const k = 1.5 * dt / tallest(tall); r.wx += r.vx * k * 0.2; r.wz += r.vz * k * 0.2; }
  } else if (deep < -0.12) { l.rests = 0; if (deep < -2) l.up = true; }
  if (w.nearest && !over && !(Math.floor(l.t * 40) === Math.floor((l.t - dt) * 40)) && !home) {
    w.nearest(r.x, r.y, r.z, rock);
    // (Flat tops are ground, see above.)
    if (rock.d < form.wide && rock.ny < 0.7 && !l.rests) {
      const into = -(r.vx * rock.nx + r.vy * rock.ny + r.vz * rock.nz), by = Math.min(0.6, form.wide - rock.d);
      r.x += rock.nx * by; r.y += rock.ny * by; r.z += rock.nz * by;
      if (into > 0) { r.vx = (r.vx + rock.nx * into * 1.25) * 0.93; r.vy = (r.vy + rock.ny * into * 1.25) * 0.93; r.vz = (r.vz + rock.nz * into * 1.25) * 0.93; felt.knocks = Math.max(felt.knocks, into); r.spin += clamp(into * 0.06, 0, 0.7) * (rock.nx * r.vz - rock.nz * r.vx > 0 ? 1 : -1); }
    }
  }

  // --- How it hangs: its ring points along the pull, and it swings about that ---------------------
  if (deep > -0.1 && !(tight > 1.2 * G)) {
    const lies = !stands, to = lies ? Math.max(1e-3, Math.hypot(r.ux, r.uz)) : 1, gx = lies ? r.ux / to * 0.96 : nx, gz = lies ? r.uz / to * 0.96 : nz, k = lies ? 3 : 7;
    r.wx += (k * k * (gx - r.ux) - 1.5 * k * r.wx) * dt; r.wz += (k * k * (gz - r.uz) - 1.5 * k * r.wz) * dt;
  } else if (tight > 0.5) {
    const k = form.swings * Math.sqrt(Math.min(2.5, tight / G)), hx = px / tight, hz = pz / tight;
    r.wx += (k * k * (hx - r.ux) - 0.45 * k * r.wx) * dt; r.wz += (k * k * (hz - r.uz) - 0.45 * k * r.wz) * dt;
  } else if (l.fate === "carried" && !holding || l.fate === "lost") { r.wx += 0.25 * (r.ux || 0.3) * dt * 3; r.wz += 0.25 * (r.uz || 0.2) * dt * 3; }
  r.ux += r.wx * dt; r.uz += r.wz * dt;
  { const n = Math.hypot(r.ux, r.uz); if (n > 0.97) { r.ux *= 0.97 / n; r.uz *= 0.97 / n; const o = (r.wx * r.ux + r.wz * r.uz) / 0.94; if (o > 0) { r.wx -= o * r.ux; r.wz -= o * r.uz; } } }

  // --- What becomes of it ----------------------------------------------------------------------
  if (l.silent > SILENT && l.fate === "carried") { if (home && l.up && l.rests >= STANDS) l.fate = "there"; else if (!holding && l.rests > 0.5) l.fate = home ? "there" : "lost"; }
  if (l.fate === "there") for (const rope of l.ropes) if (rope.holds) { rope.holds = false; rope.gone = 0; }

  // --- What one sees: that, and what is still different ---------------------------------------------
  const { off } = l, e = Math.exp(-MELTS * dt);
  for (const [a, b] of PAIRS) { const s = off[b] + MELTS * off[a]; off[a] = (off[a] + s * dt) * e; off[b] = (off[b] - MELTS * s * dt) * e; }
  for (const k of KEYS) l[k] = r[k] + off[k];
  // (Never into the ground for it.)
  if (l.y < ground + low && deep > -3) l.y = Math.max(l.y, Math.min(r.y, floor(w, l.x, l.z, l.y) + low));
  l.was.push({ t: l.t, at: { ...r } }); while (l.was[0].t < l.t - KEEPS) l.was.shift();

  // --- What one feels of it -----------------------------------------------------------------------
  const mine = ropeOf(l, own), me = mine?.holds && carriers.find((c) => c.id === own);
  if (mine && me) {
    let dx = l.x - mine.x, dy = l.y + form.ring - mine.y, dz = l.z - mine.z; const far = Math.max(0.1, Math.hypot(dx, dy, dz)); dx /= far; dy /= far; dz /= far;
    const much = pull(far - mine.out, (l.vx - me.vx) * dx + (l.vy - me.vy) * dy + (l.vz - me.vz) * dz, brake(mine.grip).most, l.long) * heft(me.kind, l.ropes.length);
    felt.ax = dx * much; felt.ay = dy * much; felt.az = dz * much;
  }
  { const k = 1 - Math.exp(-SOFT * dt); l.px += (felt.ax - l.px) * k; l.py += (felt.ay - l.py) * k; l.pz += (felt.az - l.pz) * k; felt.ax = l.px; felt.ay = l.py; felt.az = l.pz; }
  if (l.kind === "bell") felt.rings = clap(l, (r.vx - vx0) / dt, (r.vy - vy0) / dt, (r.vz - vz0) / dt, dt);
  return felt;
}
const tallest = (v: number): number => Math.max(0.3, v);

/** What part of the force in a rope an aircraft of this kind feels: the more there are, the heavier the load. */
export const heft = (kind: Craft, many: number): number => many === 1 ? PULLS[kind] : FELT * (Math.max(2, many) / 2) ** 0.35 / HEAVY[kind];
/** What a small one is like. */
const smalls = new Map<string, Form>();
function smaller({ kind, size }: Load): Form {
  const key = kind + size; let f = smalls.get(key);
  if (!f) { const o = FORMS[kind]; smalls.set(key, f = { ...o, ring: o.ring * size, foot: o.foot * size, wide: o.wide * size, lies: o.lies * size, long: o.long * size }); }
  return f;
}

/** The clapper: a pendulum in a bell that swings as well. (Both hang along the same pull: it only strikes when something shakes them.) */
const TONGUE = 1.6, ROOM = 0.5, HEAVE = 1.2;
function clap(l: Load, ax: number, ay: number, az: number, dt: number): number {
  const g = Math.max(2, G + clamp(ay, -9, 30)) / TONGUE, sx = clamp(ax, -40, 40) / TONGUE, sz = clamp(az, -40, 40) / TONGUE;
  l.cwx += (-g * l.cx - sx - HEAVE * l.cwx) * dt; l.cwz += (-g * l.cz - sz - HEAVE * l.cwz) * dt;
  l.cx += l.cwx * dt; l.cz += l.cwz * dt;
  // Against the bell, whose mouth points away from its ring.
  const dx = l.cx + l.ux, dz = l.cz + l.uz, far = Math.hypot(dx, dz); if (far <= ROOM) return 0;
  const nx = dx / far, nz = dz / far, into = (l.cwx + l.wx) * nx + (l.cwz + l.wz) * nz;
  l.cx -= nx * (far - ROOM); l.cz -= nz * (far - ROOM);
  if (into <= 0) return 0;
  l.cwx -= nx * into * 1.45; l.cwz -= nz * into * 1.45;
  return into < 0.25 ? 0 : clamp((into - 0.15) / 2.6, 0, 1);
}

/** So near its side the feet of a Heron may stand (m), how fast it is rolled aside, and how hard the air presses whoever comes too near (m/s, m/s²). */
const BESIDE = 3.4, ROLLS = 3.2, PRESSES = 30;
/** Nobody stands in it or lands on it: whoever comes too close to a load that rests is rolled aside, or pressed away in the air. Before every step, for one's own aircraft. */
export function keepOff(f: Flight, l: Load, dt: number): void {
  if (f.crashed || !l.rests) return;
  const form = l.size === 1 ? FORMS[l.kind] : smaller(l), s = Math.sin(l.turn), c = -Math.cos(l.turn), along = clamp((f.x - l.x) * s + (f.z - l.z) * c, -form.long, form.long);
  let dx = f.x - l.x - s * along, dz = f.z - l.z - c * along; const far = Math.hypot(dx, dz), up = f.y - f.spec.stand - (l.y + form.ring), room = form.wide + BESIDE * sizeOf(f.spec); if (far >= room || up > 5) return;
  if (far < 0.05) { dx = Math.cos(f.heading); dz = Math.sin(f.heading); } else { dx /= far; dz /= far; }
  if (f.onSand) { const by = Math.min(ROLLS * dt, room - far); f.x += dx * by; f.z += dz * by; return; }
  const push = PRESSES * (1 - far / room) * clamp((5 - up) / 5, 0, 1) * dt; f.vx += dx * push; f.vz += dz * push; f.vy += push * 0.35;
}

const near = (v: number, fine: number): number => Math.round(v * fine) / fine;
/** What the keeper says ten times a second. */
export function say(l: Load): Told {
  const r = l.real;
  return [near(r.x, 10), near(r.y, 10), near(r.z, 10), near(r.vx, 10), near(r.vy, 10), near(r.vz, 10), near(turned(r.turn), 100), near(r.spin, 100), near(r.ux, 100), near(r.uz, 100), l.fate === "carried" ? 0 : l.fate === "there" ? 1 : 2, ...l.ropes.map((o) => o.holds ? Math.round(o.out) : -1)];
}
/** What was heard, if it makes sense. */
export function take(told: unknown): Told | null {
  const within = (i: number, lo: number, hi: number): boolean => { const v = (told as unknown[])[i]; return typeof v === "number" && v >= lo && v <= hi; };
  if (!Array.isArray(told) || told.length < 12 || told.length > 15) return null;
  if (!within(0, -250000, 250000) || !within(1, -500, 20000) || !within(2, -250000, 250000) || ![3, 4, 5].every((i) => within(i, -400, 400)) || !within(6, -7, 7) || !within(7, -40, 40) || !within(8, -1, 1) || !within(9, -1, 1) || ![0, 1, 2].includes(told[10] as number)) return null;
  for (let i = 11; i < told.length; i++) if (!within(i, -1, LEASH + 1)) return null;
  return [...told] as number[];
}
/** The keeper's word, `ago` seconds old, melts into one's own picture of it. */
export function hear(l: Load, told: Told, ago: number): void {
  const r = l.real, then = l.t - ago; l.silent = 0;
  // Where had one it oneself, back then? What was different is different now.
  let at = r as Lie; for (let i = l.was.length - 1; i >= 0; i--) { at = l.was[i].at; if (l.was[i].t <= then) break; }
  const late = Math.min(ago, 0.5), move: Partial<Lie> = {};
  move.vx = told[3] - at.vx; move.vy = told[4] - at.vy; move.vz = told[5] - at.vz; move.spin = told[7] - at.spin;
  move.x = told[0] - at.x + move.vx * late; move.y = told[1] - at.y + move.vy * late; move.z = told[2] - at.z + move.vz * late; move.turn = turned(told[6] - at.turn) + move.spin * late;
  move.ux = told[8] - at.ux; move.uz = told[9] - at.uz;
  const jumps = Math.hypot(move.x, move.y, move.z) > ELSEWHERE;
  for (const k of KEYS) { const d = move[k] ?? 0; r[k] += d; l.off[k] = jumps ? 0 : l.off[k] - d; }
  for (const h of l.was) for (const [a, b] of PAIRS) { const v = move[b] ?? 0; h.at[a] += (move[a] ?? 0) - v * (l.t - h.t); h.at[b] += v; }
  l.fate = (["carried", "there", "lost"] as const)[told[10]];
  // (Whose rope is gone, their own game says, see `Carrier`; for whoever is not there any more the keeper does.)
  l.ropes.forEach((rope, i) => { const v = told[11 + i]; if (v !== undefined && v >= 0 && Math.abs(rope.out - v) > 1.5) rope.out += (v - rope.out) * 0.3; });
}
