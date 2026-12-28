// The hidden room of an abandoned haven: a passage that bends round, longer than one's lamp reaches, and its outer wall is painted from one end to the other. Rows of boats, and people who climb into them, with bundles, children, jars and birds; and the farther one goes the more boats there are. The last ones are only
// outlines. Before the last of all stand the bowls with the paint, dried up; one place in that boat is empty; and the footprints of whoever came in here end at the wall before it.
import { clamp, mix, WORN, type P3, type Room, type Surface } from "../form";
import { DOOR } from "../dunes/door";
import { BLOCKS, CARVED, CLAY, maker, of, PLASTER, SLABS, VAULTED } from "../things";
import { DULL, GREY, made, SEES, strewn, tipped, unseen } from "./kit";
import { D, steps, type Print } from "./shape";

/** The middle it bends round; its inner and its outer wall (m from there); from which angle to which, counted from +x towards +z; how high its walls are, how much its vault rises; the painting on the wall. */
export const PASSAGE = { x: -4.75, z: 22.35, in: 7.45, out: 10.05, from: -48 * D, to: 58 * D, wall: 2.82, rise: 0.78, low: 0.44, high: 2.74 } as const;
/** Where the tile lies, and where the place in the last boat is empty. */
export const TILE_AT = { a: 53.6 * D, r: 9.42, high: 0.94 } as const, EMPTY = 46.4 * D;
export const inPassage = (a: number, r: number, y = 0): P3 => [PASSAGE.x + Math.cos(a) * r, y, PASSAGE.z + Math.sin(a) * r];
/** The sand that has run in when the drift was gone. */
export const runIn = (x: number, z: number): number => 0.31 - 0.155 * Math.max(0, z - 13.44) - 0.8 * Math.max(0, 13.62 - z) - 0.10 * Math.max(0, Math.abs(x) - 0.5) + 0.02 * Math.sin(x * 4 + z * 3);
/** The room before it, right behind the door: from corner to corner. */
const A: P3 = [-1.35, 0, 14], B: P3 = [1.97, 0, 14], C0 = inPassage(PASSAGE.from, PASSAGE.out), D0 = inPassage(PASSAGE.from, PASSAGE.in), C: P3 = [1.97, 0, C0[2]], E: P3 = [-1.35, 0, 15.62], TOP = 2.86;

export function leftHidden(): Room {
  const surfaces: Surface[] = [], m = maker(surfaces, []), P = PASSAGE, long = P.to - P.from, { add } = m, up = (p: P3, y: number): P3 => [p[0], y, p[2]], rough: Surface["lay"] = (p) => [p[0], p[2]];
  // --- Before it --------------------------------------------------------------------------------------------------------------------------------------
  const corner = (a: P3, b: P3, c: P3, d: P3, y: number, name: string, stuff: Surface["stuff"], n: number): void => add(name, stuff, n, n, (u, v) => { const q = [0, 1, 2].map((k) => mix(mix(a[k], b[k], u), mix(c[k], d[k], u), v)) as unknown as P3; return up(q, y); }, rough);
  corner(E, C, [A[0], 0, 13.98], [B[0], 0, 13.98], 0, "floor 0", SLABS, 5); corner(D0, C0, E, C, 0, "floor 1", SLABS, 5); m.level("threshold", SLABS, -0.95, 0.95, 13.2, 14, 0, true); corner(A, B, E, C, TOP, "ceiling 0", VAULTED, 4); corner(E, C, D0, C0, TOP, "ceiling 1", VAULTED, 4);
  // (Its lintel is seen from behind when one comes back.)
  m.wall("door wall", PLASTER, A, B, TOP, { half: DOOR.half + 0.005, high: DOOR.high + 0.008, tip: DOOR.tip, aside: -(A[0] + B[0]) / 2, deep: 0.78, band: 0.20 }); m.wall("near wall", PLASTER, E, A, TOP); m.wall("far wall", PLASTER, D0, E, TOP); m.wall("side wall", PLASTER, B, C, TOP);
  // --- The passage ------------------------------------------------------------------------------------------------------------------------------------------
  const ring = (name: string, stuff: Surface["stuff"], r: (v: number) => number, y0: number, y1: number, out: boolean, nu: number, nv: number, lay?: Surface["lay"]): void => add(name, stuff, nu, nv, (u, v) => { const a = out ? mix(P.from, P.to, u) : mix(P.to, P.from, u); return inPassage(a, r(v), mix(y0, y1, v)); }, lay ?? ((_, u, v) => [(out ? u : 1 - u) * long * r(0), mix(y0, y1, v)]));
  ring("foot of the painted wall", PLASTER, () => P.out - 0.012, 0, P.low, true, 44, 1); ring("line below", CARVED, (v) => P.out - 0.012 - 0.040 * Math.sin(Math.PI * v), P.low - 0.055, P.low + 0.012, true, 44, 3); ring("line above", CARVED, (v) => P.out - 0.045 * Math.sin(Math.PI * v), P.high - 0.01, P.wall + 0.03, true, 44, 3);
  for (let k = 0; k < 4; k++) add("painted wall " + k, { skin: 14, size: k, tint: [1, 1, 1], shine: 0.02, rough: 1.1 }, 12, 4, (u, v) => { const a = mix(P.from, P.to, (k + u) / 4); return inPassage(a, P.out, mix(P.low, P.high, v)); }, (_, u, v) => [mix(0.0008, 0.9992, u), mix(0.002, 0.998, v)]);
  ring("inner wall", PLASTER, () => P.in, 0, P.wall, false, 34, 5); for (let k = 0; k < 3; k++) { const a0 = mix(P.from, P.to, k / 3), a1 = mix(P.from, P.to, (k + 1) / 3); add("vault " + k, VAULTED, 14, 10, (u, v) => { const t = Math.PI * v, q = (P.in + P.out) / 2 + (P.out - P.in) / 2 * Math.cos(t); return inPassage(mix(a0, a1, u), q, P.wall + P.rise * Math.sin(t)); }, (_, u, v) => [(k + u) * long * 8.75 / 3, v * 3.6]); add("way " + k, SLABS, 12, 3, (u, v) => inPassage(mix(a0, a1, u), mix(P.in, P.out, v)), rough); }
  const lune = (name: string, a: number, turn: 1 | -1, y0: number): void => add(name, PLASTER, 12, 4, (u, v) => { const t = Math.PI * (turn > 0 ? 1 - u : u), q = (P.in + P.out) / 2 + (P.out - P.in) / 2 * Math.cos(t); return inPassage(a, q, mix(y0, P.wall + P.rise * Math.sin(t), v)); }, (_, u, v) => [u * 2.6, v * 3]); lune("end wall", P.to, -1, 0); lune("over the way in", P.from, 1, TOP);
  // --- What is in it: sand that has run in, a bench to sit and look, and what whoever painted there has left -----------------------------------------------------
  surfaces.push(strewn("sand run in", -1.33, 1.95, 13.30, 15.55, (x, z) => z < 14.02 && Math.abs(x) > 0.92 ? -0.2 : runIn(x, z), 12, 14));
  const at = (a: number, r: number, y = 0): [number, number, number] => inPassage(a * D, r, y) as [number, number, number], along = (a: number): number => -a * D; // (so turned, the x of a thing leads outwards)
  { const [x, , z] = at(47, 7.72); m.box("bench", BLOCKS, x, 0, z, 0.24, 0.40, 0.95, along(47), { top: null }); m.box("bench seat", CARVED, x + 0.02 * Math.cos(47 * D), 0.40, z + 0.02 * Math.sin(47 * D), 0.28, 0.06, 1.0, along(47), { worn: 0.02 }); }
  { const [x, , z] = inPassage(TILE_AT.a, TILE_AT.r); m.box("pillar foot", CARVED, x, 0, z, 0.23, 0.12, 0.23, -TILE_AT.a, { worn: 0.03 }); m.box("pillar", BLOCKS, x, 0.12, z, 0.165, TILE_AT.high - 0.21, 0.165, -TILE_AT.a, { top: null, worn: 0.02 }); m.box("pillar head", CARVED, x, TILE_AT.high - 0.09, z, 0.215, 0.09, 0.215, -TILE_AT.a, { worn: 0.02, below: true }); }
  // A plank on two trestles, to reach the upper edge of the picture; bowls with paint; brushes in a cup; the lamp that stood beside them.
  { const [x, , z] = at(31, 9.62); m.box("plank", GREY, x, 0.52, z, 0.20, 0.035, 1.05, along(31), { below: true, worn: 0.008 }); for (const e of [-1, 1]) { const [px, , pz] = at(31 + e * 4.6, 9.62), c = Math.cos(31 * D), s = Math.sin(31 * D); m.box("trestle " + e, GREY, px, 0.46, pz, 0.18, 0.06, 0.035, along(31), { below: true }); for (const g of [-1, 1]) for (const h of [-1, 1]) m.log(`trestle leg ${e} ${g} ${h}`, GREY, [px + c * g * 0.19 - s * h * 0.13, 0, pz + s * g * 0.19 + c * h * 0.13], [px + c * g * 0.12, 0.47, pz + s * g * 0.12], 0.017, 0.020, 6); } }
  const DYES: P3[] = [[0.085, 0.115, 0.215], [0.40, 0.235, 0.075], [0.27, 0.075, 0.050], [0.50, 0.45, 0.36], [0.11, 0.195, 0.175]]; DYES.forEach((dye, k) => { const [x, , z] = k < 2 ? at(29.4 + k * 1.5, 9.58 + 0.06 * k, 0.555) : at(40.0 + (k - 2) * 1.35, 9.60 - 0.12 * (k % 2)), y = k < 2 ? 0.555 : 0, s = 0.9 + 0.1 * (k % 3); m.turned("paint bowl " + k, CLAY, x, y, z, [[0.034 * s, 0], [0.066 * s, 0.018], [0.082 * s, 0.050]], { round: 18 }); m.turned("paint bowl in " + k, of(WORN, dye, 0.9), x, y, z, [[0.001, 0.020], [0.050 * s, 0.022], [0.079 * s, 0.050]], { round: 18, inner: true }); });
  { const [x, , z] = at(33.2, 9.63), y = 0.555; m.turned("brush cup", CLAY, x, y, z, [[0.030, 0], [0.036, 0.045], [0.034, 0.090]], { round: 16 }); m.turned("brush cup in", of(WORN, [0.06, 0.05, 0.04]), x, y, z, [[0.001, 0.05], [0.032, 0.090]], { round: 16, inner: true, fine: 1 }); for (const [k, a, t] of [[0, 0.3, 0.030], [1, 2.2, 0.024], [2, 4.0, 0.034]] as const) { const b: P3 = [x + Math.sin(a) * t * 1.6, y + 0.225 - 0.02 * k, z + Math.cos(a) * t * 1.6]; m.log("brush " + k, GREY, [x - Math.sin(a) * 0.012, y + 0.05, z - Math.cos(a) * 0.012], b, 0.0035, 0.0045, 6); m.turnedAlong("brush hair " + k, of(WORN, [0.10, 0.07, 0.045], 1.5), b, [[0.0045, 0], [0.0075, 0.012], [0.0065, 0.026], [0.0008, 0.040]], [Math.sin(a) * 0.28, 0.96, Math.cos(a) * 0.28]); } }
  { const [x, , z] = at(35.6, 9.55), POT = [[0.030, 0], [0.085, 0.022], [0.145, 0.085], [0.148, 0.165], [0.108, 0.225], [0.120, 0.250]] as const; surfaces.push(...tipped(made((q) => { q.turned("old lamp", DULL, 0, 0, 0, POT.map(([r, h]) => [r * 0.8, h * 0.8] as const), { round: 16, fine: 2 }); q.turned("old lamp inside", of(WORN, [0.05, 0.045, 0.04]), 0, 0.16, 0, [[0.001, 0], [0.09, 0.036]], { round: 16, fine: 1, inner: true }); }), [x, 0, z], 0.4, 0.04, 1)); }
  const glows: P3[] = [[0.3, 1.5, 14.9]]; for (let k = 0; k < 9; k++) glows.push(inPassage(mix(P.from, P.to, (k + 0.6) / 9.3), 8.55, 1.45));
  return {
    name: "left-hidden", surfaces, lamps: [], openings: [], beyond: unseen(glows, 0.8), gate: { x: 0, z: 14.6, yaw: Math.PI }, side: 512, ...SEES, probes: { from: [-1.4, 0.5, 13.4], to: [5.1, 2.6, 30.4], step: 0.85, up: 0.7 },
    floor: (x, z) => z > 13.4 && z < 15.6 ? Math.max(0, runIn(x, z)) : z <= 13.4 ? 0.31 : 0,
    solid(q) {
      const B0 = 0.30; for (let n = 0; n < 2; n++) {
        if (q.z < 14 + B0) { /* (in the door, or before the wall beside it: by the shorter way) */ const lim = DOOR.half - 0.29, dx = Math.abs(q.x) - lim, dz = 14 + B0 - q.z; if (dx <= 0) return; if (q.z < 13.6 || dx < dz && dx < 0.4) { q.x = Math.sign(q.x) * lim; return; } q.z = 14 + B0; }
        let r = Math.hypot(q.x - P.x, q.z - P.z), a = Math.atan2(q.z - P.z, q.x - P.x); const to = (a2: number, r2: number): void => { a = a2; r = r2; q.x = P.x + Math.cos(a) * r; q.z = P.z + Math.sin(a) * r; };
        if (a < P.from) { q.x = clamp(q.x, A[0] + B0, B[0] - 0.22); /* (the slanting wall between the two corners on the left) */ const wx = D0[0] - E[0], wz = D0[2] - E[2], l = Math.hypot(wx, wz), over = ((q.x - E[0]) * -wz + (q.z - E[2]) * wx) / l; if (over > -B0) { q.x += wz / l * (over + B0); q.z -= wx / l * (over + B0); } }
        else { to(Math.min(a, P.to - B0 / r), clamp(r, P.in + B0, P.out - B0)); }
        { const dx = q.x - D0[0], dz = q.z - D0[2], d = Math.hypot(dx, dz) || 1e-6; if (d < B0) { q.x = D0[0] + dx / d * B0; q.z = D0[2] + dz / d * B0; } }
        // The bench on the inner side, the painter's things on the outer one, the pillar.
        const push = (a0: number, a1: number, r0: number, r1: number): void => { r = Math.hypot(q.x - P.x, q.z - P.z); a = Math.atan2(q.z - P.z, q.x - P.x); const x0 = (a - a0) * r + B0, x1 = (a1 - a) * r + B0, y0 = r - r0 + B0, y1 = r1 - r + B0, least = Math.min(x0, x1, y0, y1); if (least <= 0) return; if (least === y0) to(a, r0 - B0); else if (least === y1) to(a, r1 + B0); else if (least === x0) to(a0 - B0 / r, r); else to(a1 + B0 / r, r); };
        push(40.2 * D, 53.8 * D, 0, 8.0); push(23.6 * D, 43.2 * D, 9.46, 99); const [px, , pz] = inPassage(TILE_AT.a, TILE_AT.r), dx = q.x - px, dz = q.z - pz, d = Math.hypot(dx, dz) || 1e-6; if (d < 0.52) { q.x = px + dx / d * 0.52; q.z = pz + dz / d * 0.52; }
      }
    },
  };
}
/** The way whoever came in here has walked: along the picture, and at its end up to the wall. */
export function lastSteps(): Print[] { const p = (a: number, r: number): [number, number] => { const [x, , z] = inPassage(a * D, r); return [x, z]; }; return steps([[0.05, 14.3], [0.45, 15.3], p(-46, 8.9), p(-34, 8.85), p(-18, 8.95), p(0, 8.75), p(16, 8.9), p(30, 8.6), p(39, 8.65), p(44, 8.95), p(46.2, 9.45), p(46.4, 9.80)], 0.68); }
