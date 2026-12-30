// The belly of the whale as a bare room: skin between ribs, a floor, nothing else, of two plain materials. What it swallowed in a hundred years comes later.
import { mix, onFloor, TAU, type P3, type Room, type Stuff, type Surface } from "../form";
import { BELLY, floorAt, floorHalf, bulge, RIBS, ribAt, skinAt, THICK, WAKES } from "./shape";

const SKIN: Stuff = { skin: 1, size: 3.3, tint: [0.265, 0.165, 0.140], shine: 0.34, rough: 1.2 }, BONE: Stuff = { skin: 1, size: 1.3, tint: [0.56, 0.49, 0.39], shine: 0.20, rough: 0.9 };
/** So much daylight its skin lets through: little, and of that only the red. Up at the spine more than at the sides. */
const THIN = [0.150, 0.042, 0.026] as const;
/** So many pieces the skin has round, from the right foot over the spine to the left one. (Many small surfaces instead of a few large ones: laying out one of them has to fit into a picture beside everything else.) */
const ROUND_ = 6;

/** Light of one's own lamp that comes back from the walls is worked out for lamps at these places, which nobody ever sees (as in an abandoned haven: left/kit.ts). */
const unseen = (at: readonly P3[]): NonNullable<Room["beyond"]> => at.map((p) => ({ sheet: [[0, -20, 0], [0.01, -20, 0], [0, -20, 0.01], [0.01, -20, 0.01]] as const, glow: { at: p, size: 0.3, light: [1, 1, 1] as P3 } }));

export function whaleHall(): Room {
  const surfaces: Surface[] = [], E = BELLY.half, A = BELLY.round, ends = [E, ...Array.from({ length: RIBS }, (_, k) => ribAt(k)), -E], along = (p: P3): [number, number] => [p[2], Math.hypot(p[0], p[1]) * 1.3 + p[0] * 0.4];
  // The skin, bay by bay. (Seen from inside u goes to the right: on the right side that is towards +z, and so all the way round.)
  for (let b = 0; b + 1 < ends.length; b++) for (let s = 0; s < ROUND_; s++) {
    const a0 = mix(A, -A, s / ROUND_), a1 = mix(A, -A, (s + 1) / ROUND_), high = 1 - Math.abs((s + 0.5) / ROUND_ - 0.5) * 2, much = 0.35 + 0.65 * high;
    surfaces.push({ name: `skin ${b} ${s}`, stuff: SKIN, nu: 6, nv: 6, hangs: 5, lets: [THIN[0] * much, THIN[1] * much, THIN[2] * much], at: (u, v) => { const z = mix(ends[b + 1], ends[b], u); return skinAt(mix(a0, a1, v), z, bulge(z)); }, lay: along });
  }
  // Both ends draw together like a mouth that is shut.
  for (const e of [1, -1]) surfaces.push({ name: e > 0 ? "throat" : "end", stuff: SKIN, nu: 24, nv: 4, hangs: 5, at: (u, v) => { const [x, y] = skinAt(e * mix(-A, A, u) , e * E, bulge(e * E)), k = 1 - v, m = 1.15; return [x * k, mix(m, y, k), e * (E + 1.6 * Math.sin(v * Math.PI / 2))]; }, lay: (p) => [p[0], p[1]] }, { name: (e > 0 ? "throat" : "end") + " floor", stuff: SKIN, nu: 8, nv: 3, at: (u, v) => { const w = floorHalf(e * E), x = e * mix(w, -w, u), k = 1 - v; return [x * k, mix(1.15, floorAt(x, e * E), k), e * (E + 1.6 * Math.sin(v * Math.PI / 2))]; }, lay: onFloor });
  // Ribs: half round, from the floor up to the spine, on either side.
  for (let k = 0; k < RIBS; k++) for (const side of [1, -1]) surfaces.push({ name: `rib ${k} ${side > 0 ? "right" : "left"}`, stuff: BONE, nu: 8, nv: 18, hangs: 5, at: (u, v) => {
    const a = side * mix(A + 0.06, 0, v), z = ribAt(k), r = mix(THICK[0], THICK[1], v ** 0.7), q = Math.PI * u, [x, y] = skinAt(a, z, 0.04 - r * 1.25 * Math.sin(q)); return [x, y, z - side * Math.cos(q) * r * 1.1]; }, lay: (_, u, v) => [v * 12, u * 1.1 + k * 0.7] });
  // The spine, from end to end.
  for (let b = 0; b < 4; b++) surfaces.push({ name: "spine " + b, stuff: BONE, nu: 8, nv: 14, hangs: 5, at: (u, v) => { const z = mix(E - 0.4, 0.4 - E, (b + v) / 4), q = Math.PI * u, knob = 0.30 + 0.09 * Math.cos(z * TAU / 1.1); return [Math.cos(q) * knob, skinAt(0, z, 0.1)[1] - Math.sin(q) * knob, z]; }, lay: (_, u, v) => [v * 10, u * 1.2 + b * 0.3] });
  // The floor.
  for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) surfaces.push({ name: `floor ${j} ${i}`, stuff: SKIN, nu: 10, nv: 8, at: (u, v) => { const z = mix(E, -E, (j + v) / 8), x = mix(-1, 1, (i + u) / 2) * floorHalf(z); return [x, floorAt(x, z), z]; }, lay: onFloor });
  return {
    name: "whale-hall", surfaces, lamps: [], openings: [], beyond: unseen([[-2.6, 1.3, 12], [2.6, 1.3, 5], [-3.4, 1.3, -1], [2.4, 1.3, -8], [-1.6, 1.3, -14]]),
    floor: (x, z) => floorAt(x, z), solid(at) { keepsIn(at); }, gate: { ...WAKES }, side: 512, eyes: [2.4, 7], burn: [1 / 2.4, 1 / 7], bounces: 4,
    probes: { from: [-6, 0.3, -18], to: [6, 7.5, 18], step: 2, up: 1.2 },
  };
}
/** Keeps somebody off its walls, which lean out over their feet, and out of its narrow ends. */
export function keepsIn(at: { x: number; z: number }): void { const m = BELLY.half - 3.2; at.z = Math.min(m, Math.max(-m, at.z)); const w = floorHalf(at.z) - 0.75; at.x = Math.min(w, Math.max(-w, at.x)); }
