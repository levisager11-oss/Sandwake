// How the whale moves: how it follows the way its nose has gone, and how it bursts out of a dune. Everything here is a pure function of numbers that can be told to a friend: where, which way, how fast, how long ago. No picture in here.
import { APART, KNOTS, settle, type Body } from "./whale-body";
import { LONG } from "./whale-form";
import type { Dent, Swell } from "./swell";

const { abs, atan2, cos, exp, hypot, max, min, PI, sin } = Math;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k, bell = (x: number): number => exp(-x * x);

/** How high the sand lies at a place, without the wave (m). */
export type Land = (x: number, z: number) => number;

// --- The way it has come ----------------------------------------------------------------------------
/** So far ahead of the crest of its wave is the tip of its nose (m). */
export const NOSE = 24;
/** The way its nose has gone: a point every so many metres, and enough of them for the whole of it and its wave. */
const EVERY = 3, MANY = 54;
export interface Trail { /** The last one is where its nose is now. */ x: number[]; z: number[]; /** How far it has come since the last whole point (m). */ on: number }
/** As if it had always swum straight on (or in this bend, 1/m to the right) to where its nose is now. */
export function newTrail(x: number, z: number, way: number, bend = 0): Trail {
  const t: Trail = { x: [], z: [], on: 0 }; let a = way, px = x, pz = z; for (let k = 0; k < MANY; k++) { t.x.unshift(px); t.z.unshift(pz); px -= sin(a) * EVERY; pz += cos(a) * EVERY; a -= bend * EVERY; } t.x.push(x); t.z.push(z); return t;
}
export function goOn(t: Trail, x: number, z: number): void {
  const n = t.x.length - 1; let fx = t.x[n - 1], fz = t.z[n - 1], d = hypot(x - fx, z - fz);
  while (d >= EVERY) { fx += (x - fx) * EVERY / d; fz += (z - fz) * EVERY / d; t.x[n] = fx; t.z[n] = fz; t.x.push(x); t.z.push(z); t.x.shift(); t.z.shift(); d = hypot(x - fx, z - fz); }
  t.x[n] = x; t.z[n] = z; t.on = d;
}
/** Where it was so many metres back. */
export function wayBack(t: Trail, back: number, o: { x: number; z: number }): void {
  const n = t.x.length - 1;
  if (back <= t.on) { const u = t.on > 1e-9 ? back / t.on : 0; o.x = mix(t.x[n], t.x[n - 1], u); o.z = mix(t.z[n], t.z[n - 1], u); return; }
  const q = (back - t.on) / EVERY, k = Math.floor(q), i = n - 1 - k; if (i < 1) { const over = (q - (n - 2)) * EVERY, dx = t.x[0] - t.x[1], dz = t.z[0] - t.z[1], l = hypot(dx, dz) || 1; o.x = t.x[0] + dx / l * (over - EVERY); o.z = t.z[0] + dz / l * (over - EVERY); return; }
  const u = q - k; o.x = mix(t.x[i], t.x[i - 1], u); o.z = mix(t.z[i], t.z[i - 1], u);
}

// --- Swimming, and lying in the sun -----------------------------------------------------------------
/** How deep the middle of it swims when nothing of it is to be seen (m); and lying in the sun: less than 0, half out of the sand. */
export const HIDDEN = 9.5, LIES = -1.5;
/** How long a breath is when it lies there (s), and how far its flanks rise with it (m). */
export const BREATH = 11, HEAVES = 0.34;
/** Breathing in is quick, then it holds it, and lets it go slowly: 0 to 1. */
export const breathing = (t: number): number => { const u = ((t % BREATH) + BREATH) % BREATH / BREATH; return u < 0.2 ? smooth(0, 0.2, u) : 1 - smooth(0.42, 0.95, u); };
export interface Swims { /** How deep (m), and how high its wave stands over it (m). */ deep: number; high: number; /** The clock by which it beats its fluke and breathes (s), and how much of either: 0 to 1. */ t: number; beats: number; breathes: number }
const at = { x: 0, z: 0 }, low = new Float64Array(KNOTS + 2);
/** Every part of it goes the way its nose has gone, a little later, and as deep under the sand as it lies there. */
export function swim(b: Body, trail: Trail, q: Swims, land: Land): void {
  // (Where the land falls away it does not come out of it, and it does not bend at every ripple.)
  for (let k = -1; k <= KNOTS; k++) { wayBack(trail, max(0, k) * APART, at); low[k + 1] = land(at.x, at.z); }
  const lies = smooth(3, -1, q.deep);
  for (let k = 0; k < KNOTS; k++) {
    wayBack(trail, k * APART, at); const i = k * 3, u = k / (KNOTS - 1), even = (low[k] + 2 * low[k + 1] + low[k + 2]) / 4, w = q.t * 1.15 - 2.6 * u;
    // (Lying there, its nose is a little deeper than its back, and its tail goes down into the sand.)
    b.at[i] = at.x; b.at[i + 2] = at.z; b.at[i + 1] = mix(min(even, low[k + 1]), even, lies) + 0.55 * q.high - q.deep + 1.7 * q.beats * u * u * sin(w) + HEAVES * q.breathes * breathing(q.t) * bell((u - 0.38) / 0.34) - lies * (0.9 * smooth(0.55, 1, u) + 0.8 * smooth(0.14, 0, u));
    b.over[i] = 0; b.over[i + 1] = 1; b.over[i + 2] = 0;
  }
  b.fluke = 0.34 * q.beats * cos(q.t * 1.15 - 2.9); b.lags = 0.3 * q.beats * sin(q.t * 1.15 - 2.9); b.gape = b.pouch = 0; for (const f of b.fins) { f.sweep = 1.34; f.raise = -0.3; f.twist = 0; } settle(b);
}

// --- Bursting out -----------------------------------------------------------------------------------
/** For so long the sand swells before it breaks (s): a deep breath. Whoever only stands there has longer, for they have to get into the air first. */
export const SWELLS = 1.6, STANDING = 5.2;
/** So steeply it comes out (radians), so fast (m/s), and so quickly that is used up (m/s²). */
export const STEEP = 1.12, FAST = 39, SLOWS = 8.6;
/** From when on it topples, and how quickly a body as long as that does. */
const TOPPLES = 0.75, TIPS = 0.262;
/** What it does while it is out, worked out once: how much of it is out (m along it), how steep it stands, how far it has gone ahead for every m/s, how far it has turned about itself. */
interface Leap { out: Float64Array; steep: Float64Array; on: Float64Array; turned: Float64Array; falls: number }
const STEP = 1 / 120, LEAP: Leap = (() => {
  const n = Math.ceil(9 / STEP), l: Leap = { out: new Float64Array(n), steep: new Float64Array(n), on: new Float64Array(n), turned: new Float64Array(n), falls: 0 }; let off = PI / 2 - STEEP, quick = 0.03;
  for (let i = 0; i < n; i++) {
    const t = i * STEP, up = FAST / SLOWS; l.out[i] = t < up ? FAST * t - SLOWS * t * t / 2 : FAST * up / 2 + 3.2 * (1 - exp(-(t - up) / 1.6)); l.steep[i] = PI / 2 - off; l.on[i] = 2.3 * (1 - exp(-t / 2.3)); l.turned[i] = 1.8 * smooth(0.7, 4.9, t) ** 1.15;
    if (!l.falls && off > PI / 2 + 0.05) l.falls = t; if (t > TOPPLES && !l.falls) { quick += TIPS * sin(off) * STEP; off += quick * STEP; }
  }
  return l;
})();
const of = (v: Float64Array, t: number): number => { const x = clamp(t / STEP, 0, v.length - 1), i = min(v.length - 2, Math.floor(x)); return v[i] + (v[i + 1] - v[i]) * (x - i); };
/** So long after it has broken out its head strikes the sand; and then it goes down, its tail last of all: after so long nothing of it is to be seen (s). The dune falls in on it, and lies as before after that (s). */
export const FALLS = LEAP.falls, GONE = FALLS + 7.2, HEALS = FALLS + 36;
/** So far behind its nose is the place between its jaws where it catches somebody (m). */
const CATCHES = 16;
/** When that is `up` metres over the sand from which it has broken (s after that); -1: it never gets as high. */
export function reaches(up: number): number { for (let i = 0; i < LEAP.out.length && i * STEP < FALLS; i++) if ((LEAP.out[i] - CATCHES) * sin(LEAP.steep[i]) >= up) return i * STEP; return -1; }
/** The most it ever gets to (m). */
export const HIGHEST = ((): number => { let y = 0; LEAP.out.forEach((o, i) => { if (i * STEP < FALLS) y = max(y, (o - CATCHES) * sin(LEAP.steep[i])); }); return y; })();
/** How far ahead of where its nose broke out that is then (m), for one that goes `fast`. */
export const ahead = (t: number, fast: number): number => of(LEAP.on, t) * fast + (of(LEAP.out, t) - CATCHES) * cos(of(LEAP.steep, t));

/** Everything there is to say about it: where its nose breaks out, which way it goes and how fast (m/s), to which side it turns over (-1, 1), and how long the sand swells before (s). */
export interface Burst { x: number; z: number; way: number; fast: number; side: number; swells: number }
/** Its mouth goes open as the sand breaks, and stays open for so long unless it has caught somebody (s). */
const OPENS = [-0.30, 0.42] as const, SHUTS = [2.1, 3.7] as const;
/** The whole of it, `t` seconds after it has broken out (before that: less than 0). `shut`: when it has closed its mouth on somebody, by the same clock; Infinity: it has not. */
export function burst(b: Body, p: Burst, t: number, shut: number, land: Land): void {
  const sn = sin(p.way), cs = cos(p.way), u = max(0, t), down = max(0, t - FALLS), fell = min(u, FALLS);
  // Where it comes out of the sand: that goes along with it.
  const out = t < 0 ? 26 * t : of(LEAP.out, fell), on = (t < 0 ? t : of(LEAP.on, fell)) * p.fast, steep = of(LEAP.steep, fell), kx = p.x + sn * on, kz = p.z - cs * on, soft = (x: number, z: number): number => (2 * land(x, z) + land(x + sn * 9, z - cs * 9) + land(x - sn * 9, z + cs * 9)) / 4;
  const ky = soft(kx, kz), nears = smooth(0.35 * FALLS, FALLS, u), bends = -0.10 * smooth(0, 0.8, u) + 0.40 * smooth(1.4, 3.9, u) - 0.26 * smooth(4.2, FALLS, u);
  const slides = 10.5 * down * exp(-0.03 * down), turned = p.side * of(LEAP.turned, fell) * (1 - smooth(0.7, 4.6, down)), dead = 1 - smooth(6.0, 7.4, down);
  for (let k = 0; k < KNOTS; k++) {
    const i = k * 3, s = k * APART, reach = out - s; let a = 0, h = 0, v = 0, pitch = steep;
    // From the sand to there step by step: over it the body gives a little, below it lies ever flatter.
    const n = 6, d = reach / n; for (let m = 0; m < n; m++) { const r = (m + 0.5) * d; pitch = r > 0 ? steep + bends * (r / 70) : steep * exp(r / 38); a += cos(pitch) * d; h += sin(pitch) * d; } v = reach > 0 ? steep + bends * reach / 70 : steep * exp(reach / 38);
    let x = kx + sn * (a + slides), z = kz - cs * (a + slides), y = ky + h;
    if (reach > 0) y += (soft(kx + sn * a, kz - cs * a) - ky) * nears; else y += (soft(x, z) - ky) * nears * smooth(0, -30, reach);
    if (down > 0) {
      // It lies there half sunk in, then its head goes down, the rest of it after that, and last its tail, which stands up once more.
      const w = s / LONG, late = max(0, down - 0.2 - 3.3 * w), ground = soft(x, z), lies = mix(y, ground + 0.6, 1 - exp(-down * 5)); y = mix(lies, ground + 0.6, smooth(0, 1.2, down)) - 3.9 * late ** 1.45 + 17 * smooth(0.5, 1, w) ** 1.6 * bell((down - 3.0) / 1.45);
      x -= sn * 6 * smooth(0.5, 1, w) * bell((down - 3.4) / 1.6); z += cs * 6 * smooth(0.5, 1, w) * bell((down - 3.4) / 1.6); v = 0;
    }
    b.at[i] = x; b.at[i + 1] = y; b.at[i + 2] = z;
    // Which way is up for it: across its line, in the plane in which it leaps; and it turns over on its side as it falls, the part that is still in the sand less.
    const roll = turned * (1 - 0.72 * smooth(0.1, 1, s / LONG)), ux = -sin(v) * sn, uy = cos(v), uz = sin(v) * cs, c = cos(roll), q = sin(roll); b.over[i] = ux * c + cs * q; b.over[i + 1] = uy * c; b.over[i + 2] = uz * c + sn * q;
  }
  const caught = shut < 90 ? smooth(shut - 0.02, shut + 0.55, t) : 0, opens = smooth(OPENS[0], OPENS[1], t) * (1 - smooth(SHUTS[0], SHUTS[1], t)); b.gape = opens * (1 - caught); b.pouch = smooth(0.05, 0.9, t) * (1 - smooth(shut < 90 ? shut + 0.5 : SHUTS[0] + 0.6, shut < 90 ? shut + 3.4 : SHUTS[1] + 1.6, t));
  // Its fins come free of its flanks, spread, lag behind the fall, and strike.
  b.fins.forEach((f, k) => { const own = k ? 1 : -1, lead = own * p.side; f.sweep = mix(mix(1.38, 0.30 + 0.12 * lead, smooth(0.75, 2.5, u)), 1.3, smooth(0.9, 3.0, down)); f.raise = -0.35 + 1.0 * smooth(0.9, 2.6, u) - 0.55 * smooth(2.8, 4.3, u) + (0.55 + 0.45 * lead) * smooth(4.2, FALLS, u) - 1.1 * smooth(0, 1.4, down) + 0.09 * sin(u * 2.3 + k); f.twist = 0.35 * sin(u * 1.1 + k * 0.8) * (1 - smooth(0, 1, down)); });
  b.fluke = 0.5 * sin(u * 1.6) * (1 - smooth(0, 1, down)) - 0.55 * bell((down - 2.2) / 0.9) + 0.85 * bell((down - 4.0) / 1.1); b.lags = -0.6 * bell((down - 2.4) / 0.9) + 0.7 * bell((down - 4.4) / 1.0); b.eye = 1; b.looks.x = 0; b.looks.y = 0.4 * smooth(0.5, 2, u); b.sheds = t < 0 ? 0 : exp(-u / 4.2); b.there = t > -0.1 && dead > 0; settle(b);
}
/** What the sand does meanwhile, in two dents: where it comes out and where it falls. `t` as in `burst`; `dt`: how fast all that changes is what it does within so long. */
export function heaved(s: Swell, p: Burst, t: number, land: Land, dt = 1 / 120): void { void land; dent(s.dents[0], p, t, 0); dent(s.dents[1], p, t, 1); for (const k of [0, 1] as const) { const now = s.dents[k], was = dent(before, p, t - dt, k); now.sinks = (now.deep - was.deep) / dt; now.grows = (now.rim - was.rim) / dt; now.goes = hypot(now.x - was.x, now.z - was.z) / dt; } }
const before: Dent = { x: 0, z: 0, way: 0, long: 0, wide: 1, deep: 0, rim: 0, goes: 0, sinks: 0, grows: 0 };
/** So high the sand swells (m), so wide. */
export const DOME = 10.5, BROAD = 17;
function dent(d: Dent, p: Burst, t: number, which: 0 | 1): Dent {
  const sn = sin(p.way), cs = cos(p.way), heals = 1 - smooth(FALLS + 9, HEALS, t); d.way = p.way; d.goes = d.sinks = d.grows = 0;
  if (which === 0) {
    if (t < 0) { const u = clamp(1 + t / p.swells, 0, 1); d.x = p.x + sn * p.fast * t; d.z = p.z - cs * p.fast * t; d.long = 0; d.wide = BROAD - 3 * (1 - u); d.deep = -DOME * smooth(0, 1, u) ** (p.swells > 3 ? 2.2 : 1.15); d.rim = 0; return d; }
    // The dome bursts, and the body ploughs on through the sand and pushes it up to both sides.
    const k = smooth(0, 0.45, t), on = of(LEAP.on, min(t, FALLS)) * p.fast; d.x = p.x + sn * on / 2; d.z = p.z - cs * on / 2; d.long = on / 2; d.wide = mix(BROAD, 9.6, k); d.deep = mix(-DOME, 4.6, k) * heals + 2.6 * smooth(FALLS + 4, FALLS + 8, t) * heals; d.rim = 3.4 * smooth(0.02, 0.5, t) * heals; return d;
  }
  const k = max(0, t - FALLS), on = of(LEAP.on, FALLS) * p.fast + 44; d.x = p.x + sn * on; d.z = p.z - cs * on; d.long = 36; d.wide = 12.5; if (k <= 0) { d.deep = d.rim = 0; return d; }
  // It falls into the sand as into water: a trough, and a wave of sand to both sides. As soon as nothing holds it up any more that caves in.
  d.deep = (6.0 * (1 - exp(-k / 0.28)) + 3.4 * smooth(4.2, 8, k)) * heals; d.rim = 4.2 * smooth(0, 0.55, k) * mix(1, 0.62, smooth(0.6, 7, k)) * heals; return d;
}
/** Where the place between its jaws is that swallows, `t` seconds after it has broken out: before its throat, along its nose. */
export const throat = (b: Body, o: { x: number; y: number; z: number }): void => { const k = b.skull, far = 12, down = 3.5; o.x = k.x + k.wx * far - k.ux * down; o.y = k.y + k.wy * far - k.uy * down; o.z = k.z + k.wz * far - k.uz * down; };
export const turnTo = (from: number, to: number): number => atan2(sin(to - from), cos(to - from));
void abs;
