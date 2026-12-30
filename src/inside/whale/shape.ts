// The belly of the whale of the sand, as numbers: how wide and how high it is from its throat (+z) to its other end, where its ribs stand, how its floor lies, where one's own aircraft lies in it, and how its heart beats. No picture; tests/belly.test.ts walks about in it.
import { clamp, mix, smooth, type P3 } from "../form";

/** Half its length; half its width and its height where it is largest; how high its widest place lies, and how far down its sides go round before the floor meets them (radians from straight up). (m) */
export const BELLY = { half: 20, wide: 7.6, high: 9.2, middle: 3.1, round: 2.42 } as const;
/** So many ribs on either side, and how thick they are at their foot and up at the spine (m). */
export const RIBS = 9, THICK = [0.34, 0.20] as const;
/** Where the ribs stand; between them the skin bulges out. */
export const ribAt = (k: number): number => mix(BELLY.half - 2.4, 2.4 - BELLY.half, k / (RIBS - 1));
/** One's own aircraft: where its middle lies, and which way its nose points (a heading; 0 is -z). */
export const BERTH = { x: 0.2, z: 0.2, yaw: 0.42 } as const;
/** Where one comes to oneself, beside its left shoulder; and what one sees first. */
export const WAKES = { x: -4.0, z: 3.4, yaw: 0.70 } as const;

/** How much of its width and height is left there: it grows narrow towards both ends. */
const left = (z: number): number => 1 - 0.60 * Math.min(1, Math.abs(z) / BELLY.half) ** 3.2;
/** A place on its skin: `a` from straight up to the right (radians), `out` metres beyond the ribs. */
export function skinAt(a: number, z: number, out = 0): P3 {
  const k = left(z), w = BELLY.wide * k + out, up = (BELLY.high - BELLY.middle) * k + out, down = BELLY.middle * mix(0.86, 1.0, k) + out, c = Math.cos(a);
  return [Math.sin(a) * w, BELLY.middle * mix(0.55, 1, k) + c * (c > 0 ? up : down), z];
}
/** Between two ribs the skin bulges out (m); beyond the last ones it does not. */
export const bulge = (z: number): number => { const s = (BELLY.half - 2.4) * 2 / (RIBS - 1), t = (z - ribAt(0)) / s; return t > 0 || t < 1 - RIBS ? 0 : 0.42 * Math.sin(Math.PI * (t - Math.floor(t))) ** 2; };
/** Half the width of its floor. */
export const floorHalf = (z: number): number => skinAt(BELLY.round, z)[0];
const FOOT = (z: number): number => skinAt(BELLY.round, z)[1];
/** How high its floor lies: a shallow trough with soft folds across it. */
export function floorAt(x: number, z: number): number {
  const u = clamp(Math.abs(x) / floorHalf(z), 0, 1.2), side = smooth(0.42, 1.0, u), flat = 0.045 * Math.sin(z * 1.9 + 0.6 * Math.sin(x * 0.8)) * smooth(0.1, 0.8, u) + 0.02 * Math.sin(x * 1.7 + z * 0.6);
  return mix(flat, FOOT(z), side);
}

// --- Its heart -------------------------------------------------------------------------------------------------------------
/** A beat every so many seconds; so fast it runs along the body from where the heart lies (m/s and m). */
const EVERY = 2.6, RUNS = 38; export const HEART = 13;
/** The heart at a time: how far it has drawn breath (-1 to 1), and how long ago it beat (s). Of the clock alone, so that everybody hears and sees the same. */
export const beatAt = (t: number): { breath: number; since: number } => ({ breath: Math.sin(t * 2 * Math.PI / 9.5), since: ((t % EVERY) + EVERY) % EVERY });
/** How hard a beat pushes so long after it began: twice, the second time more softly. */
export const push = (s: number): number => Math.exp(-(((s - 0.16) / 0.085) ** 2)) + 0.6 * Math.exp(-(((s - 0.50) / 0.11) ** 2));
/** The walls give way so far (m): with every breath, and with every beat. The floor does not: somebody stands on it. */
export const GIVES = { breath: 0.045, beat: 0.028 } as const;
const f = (v: number): string => v.toFixed(5);
/** The same for whoever draws it: `uBeat` is what `beatAt` tells. Which way a place moves, and how far. */
export const BEAT_GLSL = /* glsl */`uniform vec2 uBeat;
float push(float s) { float a = (s - 0.16) / 0.085, b = (s - 0.50) / 0.11; return exp(-a * a) + 0.6 * exp(-b * b); }
vec3 beats(vec3 p) { float up = smoothstep(0.5, 2.6, p.y); vec2 r = p.xy - vec2(0.0, ${f(BELLY.middle)}); return vec3(r / max(length(r), 0.5), 0.0) * up * (${f(GIVES.breath)} * uBeat.x - ${f(GIVES.beat)} * push(uBeat.y - abs(p.z - ${f(HEART)}) / ${f(RUNS)})); }
`;
/** How much daylight comes through its skin so many seconds after one was swallowed: 1 while it swims near the surface, hardly any when it dives. */
export const dayAt = (s: number): number => { const t = s % 46; return mix(0.08, 1, 1 - smooth(16, 22, t) + smooth(38, 45, t)); };
