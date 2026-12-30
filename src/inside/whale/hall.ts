// The belly of the whale as a room: skin between ribs that stand like the pillars of a cathedral, a backbone for a ridge, two ends that draw together, one of them like a rose window; a floor with the sand it has swallowed. What else lies in there is in finds.ts.
import { clamp, mix, smooth, TAU, type P3, type Room, type Stuff, type Surface } from "../form";
import { finds, stands } from "./finds";
import { BAY, BELLY, bulge, floorAt, floorHalf, left, RIBS, ribAt, sandAt, skinAt, WAKES } from "./shape";

/** Its skin, its floor and its ribs. (`size` is what the shader knows them by: render/inside/whale.glsl.ts; the tint is what light finds there on the whole.) */
export const HIDE: Stuff = { skin: 1, size: 4.71, tint: [0.250, 0.158, 0.126], shine: 0.42, rough: 1 }, GROUND: Stuff = { skin: 1, size: 4.72, tint: [0.320, 0.225, 0.158], shine: 0.30, rough: 1 }, BONE: Stuff = { skin: 1, size: 4.73, tint: [0.620, 0.545, 0.440], shine: 0.22, rough: 1 };
/** So much daylight its skin lets through where it is neither thick nor thin: little, and of that hardly anything but the red. How much there is of it goes by where the sun stands: high up on the right as one looks to the throat. */
const THIN = [0.300, 0.112, 0.062] as const, SUNNY = 0.62;
export const lit = (a: number): number => 0.26 + 1.0 * Math.exp(-(((a - SUNNY) / 0.85) ** 2)) + 0.26 * Math.exp(-(((a + 0.95) / 0.8) ** 2));
/** So many pieces the skin has round, from the right foot over the spine to the left one. (Many small surfaces instead of a few large ones: laying out one of them has to fit into a picture beside everything else.) */
const ROUND_ = 8;
/** How long its skin is, from the spine down to there (m). */
const LONG = ((): number[] => { const l = [0]; for (let i = 1; i <= 48; i++) { const p = skinAt(BELLY.round * i / 48, 0), q = skinAt(BELLY.round * (i - 1) / 48, 0); l.push(l[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1])); } return l; })();
const down = (a: number): number => { const k = Math.min(47.999, Math.abs(a) / BELLY.round * 48), i = Math.floor(k); return Math.sign(a) * mix(LONG[i], LONG[i + 1], k - i); };

/** Light of one's own lamp that comes back from the walls is worked out for lamps at these places, which nobody ever sees (as in an abandoned haven: left/kit.ts). */
const unseen = (at: readonly P3[]): NonNullable<Room["beyond"]> => at.map((p) => ({ sheet: [[0, -20, 0], [0.01, -20, 0], [0, -20, 0.01], [0.01, -20, 0.01]] as const, glow: { at: p, size: 0.3, light: [1, 1, 1] as P3 } }));
/** Folds in which it hangs between its ribs: long ones, heavy low on the walls, hardly any up at the spine. */
const folds = (a: number, z: number): number => { const s = down(a), low = smooth(3.0, 11.0, Math.abs(s)); return low * (0.115 * Math.sin(s * 4.3 + 0.9 * Math.sin(z * 0.8 + s * 0.2) + (a > 0 ? 0 : 2.1)) + 0.050 * Math.sin(s * 9.1 + 1.3 * Math.sin(z * 1.1 + 1.7))) + 0.05 * Math.sin(z * 1.7 + s * 0.5) * (1 - low); };

/** The same at once, for whoever is in no hurry. */
export function whaleHall(): Room { const w = whaleHallSteps(); for (;;) { const s = w.next(); if (s.done) return s.value; } }
export function* whaleHallSteps(): Generator<undefined, Room> {
  const surfaces: Surface[] = [], E = BELLY.half, A = BELLY.round, ends = [E, ...Array.from({ length: RIBS }, (_, k) => ribAt(k)), -E];
  /** How far it bulges out there. */
  const hangs = (a: number, z: number): number => { const b = bulge(z); return b + folds(a, z) * smooth(0, 0.30, b); };
  // The skin, bay by bay. (Seen from inside u goes to the right: on the right side that is towards +z, and so all the way round.)
  for (let b = 0; b + 1 < ends.length; b++) for (let s = 0; s < ROUND_; s++) {
    const a0 = mix(A, -A, s / ROUND_), a1 = mix(A, -A, (s + 1) / ROUND_), much = lit((a0 + a1) / 2) * (Math.abs(a0 + a1) / 2 > 1.75 ? 0.35 : 1);
    surfaces.push({ name: `skin ${b} ${s}`, stuff: HIDE, nu: b && b < RIBS ? 8 : 5, nv: 6, hangs: 5, lets: [THIN[0] * much, THIN[1] * much, THIN[2] * much], spread: [2.6, 2.4], at: (u, v) => { const z = mix(ends[b + 1], ends[b], u), a = mix(a0, a1, v); return skinAt(a, z, hangs(a, z)); }, lay: (p, _, v) => [p[2], down(mix(a0, a1, v))] });
  }
  // Both ends draw together in folds that run to one point: behind one of them, far back, the sun stands, and it glows like the rose of a cathedral.
  const mid = (e: number): number => e > 0 ? 1.9 : 3.0;
  for (const e of [1, -1]) for (let s = 0; s < 6; s++) {
    const w0 = mix(-A, A, s / 6), w1 = mix(-A, A, (s + 1) / 6), q = e > 0 ? 0.16 : 0.85, deep = e > 0 ? 1.7 : 2.3;
    surfaces.push({ name: `${e > 0 ? "throat" : "rose"} ${s}`, stuff: HIDE, nu: 8, nv: 6, hangs: 5, lets: [THIN[0] * q, THIN[1] * q, THIN[2] * q], spread: [2.6, 2.4], at: (u, v) => { const a = mix(w0, w1, u), [x, y] = skinAt(e * a, e * E, hangs(e * a, e * E)), k = 1 - v, m = mid(e), pleat = 0.10 * Math.sin(a * 9 + 0.6 * Math.sin(a * 2)) * smooth(0, 0.25, v) * smooth(1, 0.7, v); return [x * k, mix(m, y, k), e * (E + deep * Math.sin(v * Math.PI / 2) ** 0.8 + pleat)]; }, lay: (_, u, v) => [e * E + 40 * e + v * 4.2, mix(w0, w1, u) * 3.4] });
    // (Below, where the floor ends, they go on down into the sand.)
    if (s < 2) surfaces.push({ name: `${e > 0 ? "throat" : "rose"} foot ${s}`, stuff: HIDE, nu: 6, nv: 6, hangs: 5, lets: [THIN[0] * q, THIN[1] * q, THIN[2] * q], spread: [2.6, 2.4], at: (u, v) => { const t = (s + u) / 2, w = floorHalf(E) + 0.02, x = e * mix(w, -w, t), k = 1 - v; return [x * k, mix(mid(e), floorAt(x, e * E) - 0.02, k), e * (E + deep * Math.sin(v * Math.PI / 2) ** 0.8)]; }, lay: (_, u, v) => [e * E + 40 * e + v * 4.2, (A + (s + u) / 2 * (TAU - 2 * A)) * 3.4] });
  }
  // Ribs: from the floor up to the spine, on either side. Broad and flat, as those of a whale are; thickest in their middle, and no two quite alike.
  for (let k = 0; k < RIBS; k++) for (const side of [1, -1]) {
    const z0 = ribAt(k), dice = Math.sin(k * 7.3 + side * 2.1), lean = 0.22 * dice, wide = (v: number): number => (0.235 + 0.055 * Math.sin(Math.PI * clamp(v * 1.15, 0, 1)) + 0.10 * smooth(0.90, 1, v) - 0.055 * smooth(0.12, 0, v)) * (1 + 0.05 * dice), deep = (v: number): number => 0.36 + 0.20 * Math.sin(Math.PI * clamp(v * 1.05, 0, 1)) ** 1.2 + 0.03 * dice;
    for (const half of [0, 1]) surfaces.push({ name: `rib ${k} ${side > 0 ? "right" : "left"} ${half}`, stuff: BONE, nu: 8, nv: 11, hangs: 5, spread: [1.1, 6.2], at: (u, v0) => {
      const v = (half + v0) / 2, a = side * mix(A + 0.07, 0.035, v), q = Math.PI * u, c = Math.cos(q), s = Math.sin(q), knot = k === 6 && side < 0 ? 0.07 * Math.exp(-(((v - 0.42) / 0.035) ** 2)) : 0 /* (broken once, and healed) */, w = wide(v) + knot;
      // (Its front is a flat arch with a shallow furrow along either edge.)
      const out = 0.10 - (deep(v) + knot) * (Math.sign(s) * Math.abs(s) ** 0.62 - 0.05 * Math.exp(-(((Math.abs(c) - 0.72) / 0.14) ** 2))), [x, y] = skinAt(a, z0, out); return [x, y, z0 - side * Math.sign(c) * Math.abs(c) ** 0.80 * w + lean * Math.sin(Math.PI * v) * 0.8]; }, lay: (_, u, v) => [(half + v) * 6.6 + k * 1.37 + (side > 0 ? 0 : 2.3), u * 1.05 + k * 0.31] });
  }
  // The backbone, from end to end: one drum after the other, each with a flange at either end and a keel below.
  const DRUM = 1.0, drums = Math.floor(2 * (E - 0.5) / DRUM); for (let b = 0; b < drums; b += 4) { const n = Math.min(4, drums - b); surfaces.push({ name: "spine " + b, stuff: BONE, nu: 8, nv: n * 5, hangs: 5, spread: [1.3, n * 1.0], at: (u, v) => {
    const z = E - 0.5 - (b + v * n) * DRUM, t = v * n - Math.floor(v * n), f = Math.min(t, 1 - t), q = Math.PI * u, s = Math.sin(q), k = left(z), waist = 0.30 + 0.145 * Math.exp(-(((f - 0.07) / 0.085) ** 2)) - 0.075 * Math.exp(-((f / 0.025) ** 2)), keel = 0.13 * Math.exp(-(((u - 0.5) / 0.09) ** 2)) * smooth(0.02, 0.30, f); return [Math.cos(q) * waist * (0.8 + 0.2 * k) * 1.12, skinAt(0, z, 0.16)[1] - s * (waist + 0.06) * (0.8 + 0.2 * k) - keel, z]; }, lay: (p, u) => [p[2] * 1.3, u * 1.3] }); }
  // The floor. (`soiled` is how much sand lies there; the shader takes it for that, and not for dirt.)
  const NZ = 11, NX = 3; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) surfaces.push({ name: `floor ${j} ${i}`, stuff: GROUND, nu: 9, nv: 8, spread: [3.8, 3.1], at: (u, v) => { const z = mix(E + 0.2, -E - 0.2, (j + v) / NZ), x = mix(-1, 1, (i + u) / NX) * floorHalf(z); return [x, floorAt(x, z), z]; }, lay: (p) => [p[0], p[2]], soiled: (p) => sandy(p[0], p[2]) });
  yield; surfaces.push(...yield* finds()); yield;
  return {
    name: "whale-hall", surfaces, lamps: [], openings: [], sunless: true, beyond: unseen([[-3.4, 1.3, 16], [3.2, 1.3, 12], [-4.6, 1.3, 7.5], [4.4, 1.3, 2.4], [-3.9, 1.3, -1.0], [4.0, 1.3, -6.5], [-3.9, 1.3, -10.5], [2.8, 1.3, -15.5]]),
    floor: (x, z) => floorAt(x, z), solid(at) { stands(at); keepsIn(at); stands(at); }, gate: { ...WAKES[0] }, side: 768, eyes: [2.5, 7], burn: [1 / 2.5, 1 / 7], bounces: 5,
    probes: { from: [-6, 0.35, -18], to: [6, 7.55, 18], step: 2, up: 1.2 },
  };
}
/** What the shader reads out of the tint of the floor: 0 bare skin, 1 where the sand begins, up to 2. */
export const sandy = (x: number, z: number): number => clamp(1 + sandAt(x, z) / 0.10, 0.02, 2);
/** Keeps somebody off its walls, which lean out over their feet, off its ribs, and out of its narrow ends. */
export function keepsIn(at: { x: number; z: number }): void { const m = BELLY.half - 2.0; at.z = clamp(at.z, -m, m); const near = Math.abs(((at.z / BAY + 0.5) % 1 + 1) % 1 - 0.5) * 2, w = floorHalf(at.z) - 0.95 + 0.22 * smooth(0.55, 0.0, near) - 0.2 * smooth(14, 18, Math.abs(at.z)); at.x = clamp(at.x, -w, w); void TAU; }
