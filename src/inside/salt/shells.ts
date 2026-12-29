// The hidden room of the white house, under the crust of the lake, behind a hatch that is under water at all other times: a round chamber with daylight that comes down through the salt, green as in the sea. In its wall somebody has set shells,
// one for every day of a year, in thirteen rings of twenty-eight, the smallest in the middle; a pale one for every full moon. And they still tell the tide of a sea that is not there any more.
import { arch, clamp, mix, onFloor, round, TAU, WORN, type Lamp, type Opening, type P3, type Room, type Stuff, type Surface } from "../form";
import { CLAY, maker, of, PALE_WOOD, WOOD } from "../things";
import { BASIN, BLOCK, CRUST, CUT } from "./hall";
import { dicer } from "./kit";

/** The middle of the chamber, how wide it is, how deep its floor lies; where the way there begins; its wall and its ceiling; the pillar with the tile. */
export const SHELLS = { z: 20.3, r: 4.2, y: BASIN.floor, z0: 13.8, half: BASIN.hatch, tall: BASIN.tall, wall: 3.05, rise: 0.95, pillar: 2.15, high: 0.96, /** The calendar: how high its middle is over the floor, from which to which ring it goes. */ middle: 1.74, first: 0.27, last: 1.42 } as const;
const SHELL = (tint: P3): Stuff => of(WORN, tint, 0.25, 0.34);
/** One day after the other, from the middle outwards: ring, place in it, how large. */
export function day(n: number): { a: number; r: number; size: number; moon: boolean } { const ring = Math.floor(n / 28), k = n % 28, r = mix(SHELLS.first, SHELLS.last, (ring + k / 28) / 13); return { a: TAU * k / 28 + 0.10 * ring, r, size: 0.52 * TAU * r / 28 * (1 + 0.13 * Math.cos(TAU * 2 * k / 28)), moon: k === 14 }; }
export function saltShells(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [], m = maker(surfaces, lamps), { z, r, y: Y, z0, half, tall, wall, rise, pillar, high, middle } = SHELLS, dice = dicer(364), C = (p: P3): P3 => [p[0], Y + p[1], z + p[2]];
  // --- The way: hewn into the crust, wet ---------------------------------------------------------------------------------------------------------------------
  // (Where it begins it has the very outline of the arch in the basin, piece by piece: nobody looks through between the two (it reaches two centimetres into the other, and is wider by the thickness of a nail). Only farther in is it hewn as it came.)
  const z2 = z - Math.sqrt(r * r - half * half) + 0.02, spring = tall - half, len = z2 - z0, mouth = arch(half, tall, 1);
  m.add("way", CUT, 22, 6, (u, v) => { const [x, y] = mouth(1 - u), k = 0.03 * Math.sin(v * 9 + u * 7) * Math.sin(u * Math.PI) * (1 - v ** 4) - 0.005 * v ** 4; return [x * (1 - k), Y + y * (1 - k), mix(z2, z0, v)]; }, (_, u, v) => [v * len, u * (2 * spring + 2)]);
  m.level("way floor", CRUST, -half, half, z0, z2 + 0.1, Y, true);
  // --- The chamber ----------------------------------------------------------------------------------------------------------------------------------------------
  m.add("floor", CRUST, 30, 8, (u, v) => C(round(TAU * u, mix(r + 0.05, 0.02, v), 0)), onFloor); const gap = Math.asin(half / r), a0 = Math.PI + gap, a1 = 3 * Math.PI - gap, on = (a: number, y: number, q: number = r): P3 => C(round(a, q, y));
  for (let k = 0; k < 4; k++) m.add("wall " + k, BLOCK, 12, 5, (u, v) => on(mix(a1, a0, (k + u) / 4), wall * v), (p) => [Math.atan2(p[0], p[2] - z) * -r, p[1]]);
  // (Lines go round it, one over the other: here stood the water, and here, and here.)
  for (const [k, y, h] of [[0, 0.34, 0.030], [1, 0.55, 0.022], [2, 0.80, 0.034], [3, 1.02, 0.018]] as const) m.add("line " + k, CUT, 40, 3, (u, v) => { const a = mix(a1, a0, u), n = 0.35 * Math.sin(a * 7 + k * 2) + 0.65 * Math.sin(a * 17 + k); return on(a, y + 0.012 * n + h * (v - 0.5) * (1.2 + 0.5 * n), r - (0.020 + 0.007 * n) * Math.sin(Math.PI * v) ** 0.6); });
  { const nu = 10, b0 = Math.PI - gap, b1 = Math.PI + gap; m.add("over the way", BLOCK, nu, 3, (u, v) => { const a = mix(b1, b0, u), px = Math.sin(a) * r, low = spring + Math.sqrt(Math.max(0, half * half - px * px)); return on(a, mix(Math.abs(px) >= half ? 0 : low, wall, v)); }, (p) => [p[0], p[1]]); }
  // Its ceiling is the crust of the lake itself, thin in the middle: daylight comes through it.
  const over = (a: number, w: number): P3 => { const n = 0.05 * Math.sin(a * 5 + w * 5) + 0.04 * Math.sin(a * 11 - w * 9); return on(a, wall - 0.02 + (rise + n * (1 - w * 0.64)) * Math.sin(w), Math.max(0.02, r * Math.cos(w))); }, CEILING: Stuff = of(WORN, [0.80, 0.87, 0.85], 1.4, 0.05), W0 = 1.10;
  m.add("vault", CEILING, 40, 6, (u, v) => over(-TAU * u, v * W0), onFloor); m.add("vault thin", CEILING, 40, 5, (u, v) => over(-TAU * u, mix(W0, Math.PI / 2 - 0.03, v)), onFloor); surfaces[surfaces.length - 1].lets = [0.155, 0.46, 0.41];
  for (let k = 0; k < 26; k++) { const a = dice() * TAU, q = r * (0.15 + 0.72 * Math.sqrt(dice())), l = 0.10 + 0.42 * dice() ** 2, t = 0.018 + 0.05 * l, y = wall - 0.02 + rise * Math.sqrt(Math.max(0, 1 - (q / r) ** 2)) + 0.03; m.turned("icicle " + k, CUT, Math.sin(a) * q, Y + y - l, z + Math.cos(a) * q, [[0.003, 0], [t * 0.35, l * 0.35], [t * 0.7, l * 0.75], [t * 1.7, l]], { round: 7, fine: 1 }); }
  m.turned("great icicle", CUT, 0.02, Y + wall + rise - 0.62, z, [[0.004, 0], [0.022, 0.24], [0.055, 0.46], [0.11, 0.58], [0.21, 0.66]], { round: 12, fine: 1 });
  // --- The calendar: a round field of smooth salt, and the shells in it, a week in one piece -------------------------------------------------------------------------
  const face = (x: number, y: number, out: number): P3 => { const a = -x / r; return on(a, y, r - out); }; // (x to the right as one looks at it from the door)
  m.add("field", CUT, 48, 5, (u, v) => { const a = TAU * u, q = 1.60 * (1 - v) + 0.02; return face(Math.cos(a) * q, middle + Math.sin(a) * q, v < 0.01 ? 0 : 0.035); }, (p) => [Math.atan2(p[0], p[2] - z) * -r * 1.0, p[1]]);
  const TINTS: P3[] = [[0.84, 0.72, 0.60], [0.80, 0.62, 0.50], [0.86, 0.80, 0.72], [0.70, 0.52, 0.45], [0.82, 0.74, 0.58]], N = 7;
  for (let week = 0; week < 52; week++) { const days = Array.from({ length: 7 }, (_, i) => day(week * 7 + i)), n = 7 * (N + 1); m.add("shells " + week, SHELL(TINTS[(week * 3 + (week >> 2)) % 5]), n, 3, (u, v) => {
    // A fan: its hinge towards the middle of the calendar, its ribs outwards; round, and standing a little away from the wall. Between two of them the piece has no width.
    const c = u * n, k = Math.min(6, Math.floor(c / (N + 1))), i = c - k * (N + 1), { a, r: q, size } = days[k], flat = i > N, t = clamp(i / N, 0, 1), b = mix(1.22, -1.22, t), l = (flat ? 0 : v) * (1 + 0.05 * Math.cos(b * 2)), cx = Math.cos(a), cy = Math.sin(a), px = (l * Math.cos(b * 0.92) - 0.42) * size * 1.25, py = l * Math.sin(b * 0.92) * size * 1.12, up = 0.035 + size * 0.34 * Math.sin(Math.PI * clamp(0.10 + 0.86 * l, 0, 1)) * Math.cos(b * 0.72);
    return face(cx * (q + px) - cy * py, middle + cy * (q + px) + cx * py, flat ? 0.030 : up); }, (_, u, v) => { const c = u * n, k = Math.floor(c / (N + 1)); return [(c - k * (N + 1)) / N, v]; }); }
  // (On the day of every full moon a pale one; the others are as the sea has left them, no two alike.)
  for (const s of surfaces) { const w = /^shells (\d+)$/.exec(s.name); if (!w) continue; const days = Array.from({ length: 7 }, (_, i) => ({ n: +w[1] * 7 + i, ...day(+w[1] * 7 + i) })); s.soiled = (p) => { const x = Math.atan2(p[0], p[2] - z) * -r, y = p[1] - Y - middle; let best = 1e9, k = 0; for (const { n, a, r: q } of days) { const f = Math.hypot(Math.cos(a) * q - x, Math.sin(a) * q - y); if (f < best) { best = f; k = n; } } return k % 28 === 14 ? 1.28 : 0.74 + 0.22 * ((k * 0.618) % 1); }; }
  { m.add("first shell", SHELL([0.90, 0.80, 0.68]), 90, 7, (u, v) => { const t = u * 2.6 * TAU, q = 0.205 * Math.exp(-0.115 * t), b = Math.PI * (v * 1.0), tube = q * 0.44; return face(Math.cos(t) * q * 0.80 + Math.cos(t) * tube * Math.cos(b), middle + Math.sin(t) * q * 0.80 + Math.sin(t) * tube * Math.cos(b), 0.034 + tube * 1.1 * Math.sin(b) + 0.03 * (1 - q / 0.205)); }, (_, u, v) => [u * 14, v]); }
  // --- A pillar with the tile; what people have laid down here: shells in bowls, a little boat of bark, small lamps --------------------------------------------------------
  const pz = z + pillar; m.turned("pillar", CUT, 0, Y, pz, [[0.30, 0], [0.27, 0.10], [0.19, 0.18], [0.165, 0.50], [0.18, 0.78], [0.235, 0.89], [0.245, high]], { round: 20 }); m.turned("pillar head", CUT, 0, Y + high, pz, [[0.245, 0], [0.12, 0.004], [0.001, 0.005]], { round: 20, fine: 1 }); m.box("tile rest", WOOD, 0, Y + high, pz + 0.09, 0.075, 0.07, 0.025, 0, { worn: 0.006 });
  for (const [k, a, q] of [[0, 1.05, 3.45], [1, -1.15, 3.50]] as const) { const p = on(a, 0, q); m.turned("bowl " + k, CLAY, p[0], Y, p[2], [[0.09, 0], [0.19, 0.05], [0.235, 0.12]], { round: 18 }); m.turned("bowl in " + k, CLAY, p[0], Y, p[2], [[0.001, 0.03], [0.17, 0.05], [0.23, 0.12]], { round: 18, inner: true }); for (let i = 0; i < 6; i++) { const b = i * 1.05 + k, d = i ? 0.09 : 0; m.turned(`loose shell ${k} ${i}`, SHELL(TINTS[(i + k) % 5]), p[0] + Math.sin(b) * d, Y + 0.075 + 0.012 * (i % 3), p[2] + Math.cos(b) * d, [[0.004, 0], [0.042, 0.012], [0.034, 0.036], [0.013, 0.056], [0.002, 0.068]], { round: 8, fine: 1, squash: 0.62, turn: b * 2 }); } }
  { const p = on(-2.0, 0, 3.55); for (const e of [1, -1]) m.add("bark boat " + e, PALE_WOOD, 12, 3, (u, v) => { const x = mix(-0.42, 0.42, u) * (e > 0 ? 1 : -1), b = 0.115 * Math.sqrt(Math.max(0, 1 - (x / 0.42) ** 2)), w = v * Math.PI / 2; return [p[0] + x * 0.8 - e * Math.sin(w) * b * 0.6, Y + 0.015 + 0.13 * (1 - Math.cos(w)) + 0.05 * (x / 0.42) ** 2, p[2] + x * 0.6 + e * Math.sin(w) * b * 0.8]; }); m.log("bark mast", PALE_WOOD, [p[0], Y + 0.03, p[2]], [p[0] + 0.01, Y + 0.50, p[2]], 0.008, 0.006, 5); }
  for (const [a, q, b] of [[0.42, 2.55, 0.42], [-0.42, 2.55, 0.42], [1.5, 3.65, 0.34], [-1.6, 3.65, 0.34], [2.45, 3.6, 0.34]] as const) { const p = on(a, 0.19, q); m.lamp(p, b, 0, true); }
  return {
    name: "salt-shells", surfaces, lamps, openings, floor: () => Y, gate: { x: 0, z: z0 + 0.6, yaw: Math.PI }, side: 512, bounces: 8, eyes: [2.7, 4.6], burn: [0.42, 0.38], white: [0.92, 1.0, 1.20], probes: { from: [-3.4, Y + 0.5, z0], to: [3.4, Y + 2.7, z + 3.4], step: 0.85, up: 0.9 },
    solid(at) {
      // In the way there, or in the chamber: whichever is nearer.
      const B = 0.3, hx = half - B * 0.85, zc = z - Math.sqrt((r - B) ** 2 - hx * hx) + 0.02, wx = clamp(at.x, -hx, hx), wz = Math.min(at.z, zc), dz = at.z - z, d = Math.hypot(at.x, dz) || 1e-6, k = Math.min(d, r - B), cx = at.x / d * k, cz = z + dz / d * k;
      if (Math.hypot(wx - at.x, wz - at.z) <= Math.hypot(cx - at.x, cz - at.z)) { at.x = wx; at.z = wz; return; } at.x = cx; at.z = cz;
      const stands: [number, number, number][] = [[0, pz, 0.28]]; for (const [a, q, w] of [[1.05, 3.45, 0.24], [-1.15, 3.50, 0.24], [-2.0, 3.55, 0.38], [0.42, 2.55, 0.10], [-0.42, 2.55, 0.10]]) { const p = on(a, 0, q); stands.push([p[0], p[2], w]); }
      for (const [px, q, w] of stands) { const ex = at.x - px, ez = at.z - q, f = Math.hypot(ex, ez) || 1e-6; if (f < w + B * 0.8) { at.x = px + ex / f * (w + B * 0.8); at.z = q + ez / f * (w + B * 0.8); } }
    },
  };
}
