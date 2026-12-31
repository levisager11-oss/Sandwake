// The three minutes in the belly of the whale: how deep it swims, what daylight that leaves, when it breathes, and how its heart beats, slower the deeper it is. All of it from the seconds since it swallowed somebody last, so that everybody who is in there sees and hears the same. No picture; tests/belly.test.ts goes through it.
import { clamp, mix, smooth } from "../form";
import { BELLY } from "./shape";

/** So long it takes until all is dark (s); and for so long before that the lamp burns lower. */
export const LASTS = 180, DIMS = 16;
/** How deep it swims, 0 right below the surface, 1 as deep as it goes: at first it stays near the sun, it dives, comes up once more half way, and then it goes down for good. */
const DEEP: readonly (readonly [t: number, deep: number])[] = [[0, 0], [19, 0], [31, 0.80], [62, 0.84], [72, 0.24], [86, 0.22], [98, 0.86], [130, 0.92], [165, 0.97], [LASTS, 1]];
export function deepAt(t: number): number { let i = 0; while (i < DEEP.length - 2 && t > DEEP[i + 1][0]) i++; const [a, p] = DEEP[i], [b, q] = DEEP[i + 1]; return mix(p, q, smooth(a, b, t)); }
/** It breathes now and then (when: visit.ts): the hole in its back opens, light falls in and a wind rises; so long that lasts (s). */
export const BREATH = 6.2;
/** How far the hole is open so long after a breath has begun, 0 to 1. */
export const opens = (s: number): number => s < 0 || s > BREATH ? 0 : smooth(0, 1.5, s) * (1 - smooth(BREATH - 1.3, BREATH, s));
/** At first it is not quite shut yet: a thin blade of light. */
export const ajar = (t: number): number => 0.17 * (1 - smooth(15, 27, t)) * (0.86 + 0.14 * Math.sin(t * 0.9));
/** How much daylight comes through its skin: 1 near the surface, hardly any when it dives, none at the end. `open`: how far the hole is: to breathe it has to come up. */
export function dayAt(t: number, open = 0): number { const d = deepAt(t), k = (1 - d) ** 1.7; return Math.max(clamp(mix(0.022, 1, k), 0, 1) * (1 - smooth(LASTS - DIMS, LASTS, t)), 0.40 * open * (1 - 0.6 * d)); }
/** How bright the lamp in one's hand still burns. */
export const lampAt = (t: number): number => 1 - 0.93 * smooth(LASTS - DIMS, LASTS - 1, t);

// --- Its heart -------------------------------------------------------------------------------------------------------------
/** From one beat to the next (s), near the surface and far down; so fast it runs along the body from where the heart lies (m/s and m). */
const EVERY = [2.3, 5.2] as const, RUNS = 38; export const HEART = 13;
/** When it beats: every one of them, for as long as anybody can be in there. */
export const BEATS: readonly number[] = ((): number[] => { const all = [0.9]; while (all[all.length - 1] < LASTS + 30) { const t = all[all.length - 1]; all.push(t + mix(EVERY[0], EVERY[1], deepAt(t) ** 1.6)); } return all; })();
export interface Beat { /** How far it has drawn breath, -1 to 1. */ breath: number; /** How long ago its heart beat (s). */ since: number; /** The how many-th beat that was. */ n: number }
export function beatAt(t: number): Beat { let n = -1; while (n + 1 < BEATS.length && BEATS[n + 1] <= t) n++; return { breath: Math.sin(t * 2 * Math.PI / 11), since: n < 0 ? 9 : t - BEATS[n], n }; }
/** How hard a beat pushes so long after it began: twice, the second time more softly. */
export const push = (s: number): number => Math.exp(-(((s - 0.16) / 0.085) ** 2)) + 0.6 * Math.exp(-(((s - 0.50) / 0.11) ** 2));
/** The walls give way so far (m): with every breath, and with every beat. The floor does not: somebody stands on it. */
export const GIVES = { breath: 0.045, beat: 0.028 } as const;
const f = (v: number): string => v.toFixed(5);
/** The same for whoever draws it: `uBeat` is what `beatAt` tells. Which way a place moves, and how far. */
export const BEAT_GLSL = /* glsl */`uniform vec2 uBeat;
float push(float s) { float a = (s - 0.16) / 0.085, b = (s - 0.50) / 0.11; return exp(-a * a) + 0.6 * exp(-b * b); }
vec3 beats(vec3 p) {
  float up = smoothstep(0.5, 2.6, p.y), hits = push(uBeat.y - abs(p.z - ${f(HEART)}) / ${f(RUNS)}), end = smoothstep(${f(BELLY.half)}, ${f(BELLY.half + 3)}, abs(p.z)); vec2 r = p.xy - vec2(0.0, ${f(BELLY.middle)});
  // (Where it draws together at either end it does so a little more with every breath, and gives a little with every beat.)
  return vec3(r / max(length(r), 0.5), 0.0) * up * (${f(GIVES.breath)} * uBeat.x - ${f(GIVES.beat)} * hits) + end * vec3((p.xy - vec2(0.0, ${f(BELLY.middle - 1)})) * (0.075 * uBeat.x - 0.045 * hits), sign(p.z) * (0.13 * hits - 0.16 * uBeat.x));
}
`;
