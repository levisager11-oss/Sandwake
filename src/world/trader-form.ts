// What the trader's ship is made of, in numbers: where its hulls hang and its bags, how the great wings beat, what stands on its deck. Whoever draws it, runs into it, walks on it or lives on it asks here.
// In its own space: x to the right, y up from the deck, z towards the stern (so ahead is -z), as a picture of it is turned (see ship-way.ts). No picture in here.
import { BEAT, DECK } from "./ship-way";
import { Shapes, type Hit } from "./shapes";

/** The middle of the deck is kept free, from rim to rim: there one lands. So far ahead and astern of the middle (m). */
export const FREE = 13;
/** A way as wide as twice this leads from there to bow and stern (m). */
export const STREET = 2.4;
/** How thick the deck is with its beams (m). */
export const THICK = 0.9;

/** The old hulls under it, lashed side by side: one of a sand ship as long as the deck, and six of river boats. `z`: the middle, `long`, `wide` and `deep` (m); `y`: how high its rim lies; `turn`: nobody has laid them quite straight. */
export interface Hull { x: number; y: number; z: number; long: number; wide: number; deep: number; turn: number; sand?: true }
export const HULLS: readonly Hull[] = [
  { x: 0, y: -0.9, z: -3.5, long: 78, wide: 10.4, deep: 7.4, turn: 0, sand: true },
  { x: -9.3, y: -1.0, z: -25.5, long: 25, wide: 6.6, deep: 4.0, turn: 0.020 }, { x: 9.4, y: -1.0, z: -24, long: 27, wide: 6.3, deep: 3.8, turn: -0.026 },
  { x: -9.5, y: -1.0, z: 1.5, long: 24, wide: 6.4, deep: 3.7, turn: -0.014 }, { x: 9.3, y: -1.0, z: 3, long: 23, wide: 6.6, deep: 4.1, turn: 0.022 },
  { x: -9.2, y: -1.0, z: 27, long: 24, wide: 6.2, deep: 3.9, turn: 0.030 }, { x: 9.4, y: -1.0, z: 28, long: 22, wide: 6.4, deep: 3.6, turn: -0.018 },
];
/** Two long bags of gas under them, side by side: from stem to stern, how thick, how far down and aside their middle lies (m), and into how many swellings the slings draw each of them. */
export const BAG = { from: -37, to: 36.5, r: 7.9, down: 15.4, aside: 7.7, swells: 6 } as const;
/** How thick a bag is at a place along it, as a share of `r`: drawn together at both ends, and in under every sling. */
export function swell(z: number): number {
  const u = (z - BAG.from) / (BAG.to - BAG.from); if (u <= 0 || u >= 1) return 0;
  const end = Math.min(1, Math.min(u, 1 - u) / 0.16), n = u * BAG.swells, f = Math.abs(n - Math.round(n)) * 2;
  return Math.sqrt(1 - (1 - end) ** 2) * (0.90 + 0.10 * Math.sqrt(Math.max(0, 1 - (1 - f) ** 2)));
}

// --- The great wings ---------------------------------------------------------------------------
/** Two pairs: so far from the middle the shoulder sits and so far under the deck, so far ahead or astern (m), so long each is (m); seconds to a beat; and how much later the after pair beats than the one before it. */
export const WING = { x: 13.3, y: -3.1, z: 23.5, long: 44, beat: BEAT, after: 0.21 } as const;
/** How they swing (radians): round this, so far up and down; how much they bend towards the tip by themselves, and the later the tip follows the faster they go; and how far they turn into the air. */
const ROUND = -0.13, SWINGS = 0.25, DROOPS = -0.07, LAGS = 0.21, TWISTS = 0.15;
/** Heavier down than up: so much of a beat's time is moved. */
const SKEW = 0.32;
/** Where the front and the hind edge of a wing are, `s` (0 to 1) of the way out, ahead of its spar (m). */
export const before = (s: number): number => 3.4 + 3.4 * s - 6.0 * s * s - 1.0 * s ** 6;
export const behind = (s: number): number => -(9.6 + 5.4 * s - 6.5 * s * s - 8.4 * s ** 4.5) * (1 - 0.02 * s);
/** Which way a wing lies at a moment: the angle at its shoulder, how much of a further angle it has at the tip, and how far its front edge is turned up there. */
export interface Stroke { at: number; bend: number; turn: number }
export function strokeOf(t: number, after: boolean, out: Stroke): Stroke {
  const a = 2 * Math.PI * (t / WING.beat - (after ? WING.after : 0)), p = a + SKEW * Math.sin(a), v = -Math.sin(p) * (1 + SKEW * Math.cos(a));
  out.at = ROUND + SWINGS * Math.cos(p); out.bend = DROOPS - LAGS * v; out.turn = TWISTS * v; return out;
}
/** Where a place on a wing is: `s` of the way out, `a` metres ahead of its spar. Gives x (outwards, from the shoulder) and y; ahead it stays where it is. */
export function onWing(k: Stroke, s: number, a: number, out: { x: number; y: number }): void {
  const g = k.at + k.bend * s * 0.5, l = WING.long * s;
  out.x = l * Math.cos(g); out.y = l * Math.sin(g) + a * Math.sin(k.turn * s) + 0.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, (a - behind(s)) / Math.max(0.1, before(s) - behind(s)))));
}

// --- What stands on the deck -------------------------------------------------------------------
export type Ware = "table" | "awning" | "stove" | "hood" | "barrel" | "bales" | "crates" | "carpets" | "hens" | "stake" | "capstan" | "winch" | "stand" | "timber" | "post" | "line" | "binnacle" | "bed" | "stool" | "tiller" | "chest";
/** Something on deck: its middle, half its width and length, how high, how it is turned. What one walks or flies under says so with `hollow`: then only its four posts are there. */
export interface Thing { what: Ware; x: number; z: number; hx: number; hz: number; high: number; turn: number; hollow?: true; round?: true }
const thing = (what: Ware, x: number, z: number, hx: number, hz: number, high: number, turn = 0, more: Partial<Thing> = {}): Thing => ({ what, x, z, hx, hz, high, turn, ...more });
const drum = (what: Ware, x: number, z: number, r: number, high: number): Thing => thing(what, x, z, r, r, high, 0, { round: true });
/** Where the trader's table is: whoever stands before it trades. */
export const TABLE = { x: -7.6, z: -17.3 } as const;
export const THINGS: readonly Thing[] = [
  // Before the free middle, to port: the trader. A table under a cloth, and behind it what they have.
  thing("awning", -7.9, -19.7, 3.9, 3.3, 2.75, 0.03, { hollow: true }), thing("table", TABLE.x, TABLE.z, 1.55, 0.46, 0.86, 0.03),
  thing("chest", -10.7, -18.9, 0.42, 0.7, 0.7, 0.2), thing("bales", -10.2, -21.9, 1.25, 0.8, 1.35, -0.06), thing("crates", -6.2, -22.2, 1.5, 0.75, 1.7, 0.05),
  thing("bales", -9.2, -28.6, 2.5, 2.7, 2.2, 0.08), thing("carpets", -10.6, -34.4, 0.85, 1.75, 0.95, -0.04), thing("crates", -5.4, -33.2, 0.9, 1.1, 1.3, 0.3),
  // To starboard: the kitchen, hens, a goat.
  thing("hood", 8.7, -19.3, 2.9, 2.5, 2.6, -0.04, { hollow: true }), drum("stove", 9.0, -19.0, 0.78, 1.15), thing("table", 6.6, -20.9, 0.95, 0.42, 0.84, 1.45),
  drum("barrel", 11.5, -16.3, 0.44, 1.05), drum("barrel", 11.7, -17.5, 0.42, 1.0), drum("barrel", 10.7, -22.7, 0.44, 1.05), drum("barrel", 11.7, -23.1, 0.43, 1.05),
  drum("hens", 5.0, -25.6, 0.74, 0.85), drum("stake", 8.6, -30.6, 0.09, 0.9), thing("bales", 11.4, -33.6, 0.8, 1.5, 0.95, 0.1),
  drum("capstan", 0.1, -35.8, 0.78, 1.15),
  // Behind it, to port: washing, somebody's work of cloth, crates; to starboard: a winch, a bed of bales, timber.
  drum("post", -11.9, 16.4, 0.08, 2.55), drum("post", -3.3, 17.5, 0.08, 2.5), drum("stool", -4.6, 23.2, 0.24, 0.42),
  thing("winch", -10.3, 29.4, 0.85, 1.35, 1.35, 0), thing("crates", -10.9, 35.2, 0.95, 1.7, 1.25, 0.06), thing("bales", -6.2, 36.0, 1.3, 0.8, 0.9, -0.1),
  thing("winch", 10.3, 19.6, 0.85, 1.35, 1.35, 0), drum("barrel", 11.6, 15.7, 0.43, 1.05), drum("barrel", 11.6, 23.0, 0.44, 1.05), thing("bed", 9.7, 27.2, 1.15, 2.15, 0.72, 0.05), thing("timber", 11.2, 34.2, 0.65, 3.3, 0.75, 0.02),
  thing("stand", 5.6, 33.0, 0.75, 0.75, 1.2, 0.4), drum("binnacle", -2.1, 31.2, 0.30, 1.2), thing("tiller", 0.05, 36.4, 0.16, 3.4, 1.12),
  // Lamps: at the corners of the ship, and lower ones at those of the place where one lands.
  ...([[-12.3, -39.1, 2.7], [12.3, -39.1, 2.7], [-12.3, 39.1, 2.7], [12.3, 39.1, 2.7], [-12.5, -13.7, 1.75], [12.5, -13.7, 1.75], [-12.5, 13.7, 1.75], [12.5, 13.7, 1.75]] as const).map(([x, z, h]) => drum("post", x, z, 0.075, h)),
];
/** What keeps somebody on foot out: a list of upright shapes, seen from above. A cloth on poles has only its poles. */
export interface Round { x: number; z: number; r: number } export interface Box { x: number; z: number; hx: number; hz: number; c: number; s: number }
export const ROUNDS: Round[] = [], BOXES: Box[] = [];
export const POLES = (t: Thing): [number, number][] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [t.x + Math.cos(t.turn) * a * t.hx + Math.sin(t.turn) * b * t.hz, t.z - Math.sin(t.turn) * a * t.hx + Math.cos(t.turn) * b * t.hz]);
for (const t of THINGS) if (t.hollow) for (const [x, z] of POLES(t)) ROUNDS.push({ x, z, r: 0.07 }); else if (t.round) ROUNDS.push({ x: t.x, z: t.z, r: t.hx }); else BOXES.push({ x: t.x, z: t.z, hx: t.hx, hz: t.hz, c: Math.cos(t.turn), s: Math.sin(t.turn) });

/** Keeps somebody who is `room` wide out of what stands there. */
export function keepOff(p: { x: number; z: number }, room = 0.34): void {
  for (const o of ROUNDS) { const dx = p.x - o.x, dz = p.z - o.z, r = o.r + room, d = Math.hypot(dx, dz); if (d < r) { const k = r / Math.max(d, 1e-6); p.x = o.x + (d > 1e-6 ? dx * k : r); p.z = o.z + dz * k; } }
  for (const o of BOXES) {
    const dx = p.x - o.x, dz = p.z - o.z, a = o.c * dx - o.s * dz, b = o.s * dx + o.c * dz, qa = Math.abs(a) - o.hx - room, qb = Math.abs(b) - o.hz - room; if (qa >= 0 || qb >= 0) continue;
    const a1 = qa > qb ? Math.sign(a || 1) * (o.hx + room) : a, b1 = qa > qb ? b : Math.sign(b || 1) * (o.hz + room); p.x = o.x + o.c * a1 + o.s * b1; p.z = o.z - o.s * a1 + o.c * b1;
  }
}

/** Everything of it that does not move, for whoever flies into it: deck, hulls, bags, the fin behind it. */
export const BODY = new Shapes();
BODY.block(0, -THICK / 2, 0, DECK.wide / 2, THICK / 2, DECK.long / 2, 0);
for (const h of HULLS) {
  // (A hull is narrower below and towards its ends.)
  const n = h.sand ? 7 : 4, half = h.long / 2; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, full = Math.sqrt(1 - 0.8 * u * u), a = u * half * 0.9; BODY.block(h.x + Math.sin(h.turn) * a, h.y - h.deep * full / 2, h.z + Math.cos(h.turn) * a, h.wide / 2 * full * 0.88, h.deep * full / 2, half / n * 0.92, h.turn); }
}
for (const e of [-1, 1]) { const n = 7; for (let i = 0; i < n; i++) { const z0 = BAG.from + 3 + (BAG.to - BAG.from - 6) * i / n, z1 = BAG.from + 3 + (BAG.to - BAG.from - 6) * (i + 1) / n; BODY.beam(e * BAG.aside, -BAG.down, z0, e * BAG.aside, -BAG.down, z1, BAG.r * swell(z0), BAG.r * swell(z1)); } }
/** The fin that steers it: from the stern down and back (m). */
export const FIN = { z0: 38.5, z1: 57, top: -1.6, low: -17.5 } as const;
BODY.block(0, (FIN.top + FIN.low) / 2, (FIN.z0 + FIN.z1) / 2 + 1, 0.25, (FIN.top - FIN.low) / 2 - 1.5, (FIN.z1 - FIN.z0) / 2 - 1.5, 0);
/** And what stands on the deck. */
export const LOAD = new Shapes();
for (const t of THINGS) if (t.hollow) { LOAD.block(t.x, t.high - 0.15, t.z, t.hx, 0.2, t.hz, t.turn); } else if (t.what === "tiller") LOAD.beam(t.x, t.high, t.z - t.hz, t.x, t.high, t.z + t.hz, 0.12); else if (t.round) LOAD.drum(t.x, t.z, 0, t.high, t.hx); else LOAD.block(t.x, t.high / 2, t.z, t.hx, t.high / 2, t.hz, t.turn);

const stroke: [Stroke, Stroke] = [{ at: 0, bend: 0, turn: 0 }, { at: 0, bend: 0, turn: 0 }], later: [Stroke, Stroke] = [{ at: 0, bend: 0, turn: 0 }, { at: 0, bend: 0, turn: 0 }], p0 = { x: 0, y: 0 }, p1 = { x: 0, y: 0 };
/** Half as thick as a wing counts, with its ribs (m). */
const SKIN = 0.32;
/** The nearest of the four wings `t` seconds into the ship's clock, if it is nearer than `most`; and how fast it moves up or down there (m/s). */
export function nearWing(t: number, x: number, y: number, z: number, most: number, out: Hit & { rises: number }): boolean {
  const side = x < 0 ? -1 : 1, lx = side * x - WING.x; if (lx < -2 - Math.max(0, most) || lx > WING.long + most + 1 || Math.abs(y - WING.y) > 26 + most) return false; let found = false; out.d = most;
  for (const after of [0, 1] as const) {
    const a0 = (after ? WING.z : -WING.z) - z; if (a0 > 6 + most || a0 < -14 - most) continue;
    const k = strokeOf(t, !!after, stroke[after]); let s = Math.min(1, Math.max(0, lx / WING.long)); for (let n = 0; n < 2; n++) s = Math.min(1, Math.max(0, lx / (WING.long * Math.cos(k.at + k.bend * s * 0.5))));
    const a = Math.min(before(s), Math.max(behind(s), a0)); onWing(k, s, a, p0); const dx = lx - p0.x, dy = y - WING.y - p0.y, dz = a0 - a, flat = Math.abs(dz) < 1e-6 && (s > 0 && s < 1), g = k.at + k.bend * s, d = (flat ? Math.abs(dy) * Math.cos(g) : Math.hypot(dx, dy, dz)) - SKIN; if (d >= out.d) continue;
    onWing(strokeOf(t + 0.02, !!after, later[after]), s, a, p1); found = true; out.d = d; out.rises = (p1.y - p0.y) / 0.02;
    if (flat) { const up = dy < 0 ? -1 : 1; out.nx = -Math.sin(g) * up * side; out.ny = Math.cos(g) * up; out.nz = 0; } else { const l = d + SKIN || 1; out.nx = side * dx / l; out.ny = dy / l; out.nz = -dz / l; }
  }
  return found;
}
