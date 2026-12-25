// The waves of the open sea: long swell from far away, and what the wind of the day makes across it. Each runs as fast as a real wave of its length does,
// and each fits a whole number of times into the 1024 m by which the scene's zero point moves on, so that nothing jumps then.
// What they look like is in sea.glsl.ts.
import type { IUniform } from "three";

/** Metres after which all of them come back. */
const ROUND = 1024, G = 9.81;
/** One wave: turns in 1024 m along x and z (it runs that way), and how steep it is (its height times how close its crests lie). */
export interface Wave { x: number; z: number; steep: number; /** Its crests come by so fast (radians a second). */ quick: number }
const wave = (x: number, z: number, steep: number): Wave => ({ x, z, steep, quick: Math.sqrt(G * 2 * Math.PI * Math.hypot(x, z) / ROUND) });

/** Which way the swell runs, and which way the wind blows (radians, 0 along +x, a quarter turn along +z): both towards the land, across each other. */
const WIND = -2.18;
/** The swell: a few waves of nearly the same length and direction, so that its crests come in groups and end somewhere. */
const SWELL = [wave(2, -7, 0.034), wave(3, -8, 0.030), wave(1, -9, 0.024)];
/** The sea of the wind: from the longest to the shortest that is worked out one by one (m); what is finer is painted (see CHOP in detail.ts). They fan out, the short ones farther. */
const LONGEST = 64, SHORTEST = 10, MANY = 10;
const WINDSEA = Array.from({ length: MANY }, (_, i) => {
  const u = i / (MANY - 1), k = ROUND / (LONGEST * (SHORTEST / LONGEST) ** u), a = WIND + (0.45 + 0.35 * u) * (2 * ((i * 0.618034 + 0.31) % 1) - 1);
  return wave(Math.round(k * Math.cos(a)), Math.round(k * Math.sin(a)), 0.060);
});
export const WAVES: readonly Wave[] = [...SWELL, ...WINDSEA];
/** Where a crest has broken it leaves foam behind: it is asked how things stood so long ago (s). */
export const AGO = [1.1, 2.8] as const;
/** How uneven they make the sea, all in all: the mean of the square of its slope. */
export const UNEVEN = WAVES.reduce((sum, w) => sum + w.steep * w.steep / 2, 0);

/** The small waves as they are painted; and of each large one xy: how fast its phase grows along x and z (1/m), z: its phase now, w: how steep it is. uAgo: cosine and sine of how far it has turned since then. uTurns: so many crests of the first have come by. */
export const swellUniforms: Record<string, IUniform> = { uWave: { value: new Float32Array(WAVES.length * 4) }, uChop: { value: null }, uTurns: { value: 0 }, uAgo: { value: new Float32Array(WAVES.flatMap((w) => AGO.flatMap((t) => [Math.cos(w.quick * t), Math.sin(w.quick * t)]))) } };
/** Where they are at a time (s). */
export function roll(t: number): void {
  swellUniforms.uTurns.value = WAVES[0].quick * t / (2 * Math.PI) % ROUND;
  const to = swellUniforms.uWave.value as Float32Array, turn = 2 * Math.PI;
  for (let i = 0; i < WAVES.length; i++) { const w = WAVES[i]; to[i * 4] = w.x * turn / ROUND; to[i * 4 + 1] = w.z * turn / ROUND; to[i * 4 + 2] = w.quick * t % turn; to[i * 4 + 3] = w.steep; }
}
roll(0);
