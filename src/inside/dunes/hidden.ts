// The hidden room of the haven in the dunes, behind the last sail of the loft: a short dark way, and then a round chamber, and all round it the great wave, painted by people who had seen it. Still water stands in a basin; behind it, on a
// pillar, lies a tile of blue glaze. Somebody keeps the lamps burning.
import { clamp, mix, onFloor, round, TAU, type Lamp, type Opening, type P3, type Room, type Surface } from "./kit";
import { CARVED, CLAY, GLAZED, maker, of, PALE_WOOD, picture, PLASTER, SLABS, VAULTED, WOOD, type Make } from "../things";
import { WORN } from "../form";
import { LOFT } from "./loft";

/** The middle of the chamber, how wide it is; where the way there begins and ends; the basin; the pillar with the tile. */
export const HIDDEN = { x: LOFT.door, z: 27.3, r: 3.05, z0: LOFT.z1 + 0.5, half: LOFT.half, tall: LOFT.tall, basin: 0.95, pillar: 2.05, high: 0.98, wall: 2.95, rise: 1.7 } as const;
export function hiddenRoom(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [], m: Make = maker(surfaces, lamps), { x, z, r, z0, half, tall, basin, pillar, high, wall, rise } = HIDDEN, C = (p: P3): P3 => [x + p[0], p[1], z + p[2]];
  // --- The way: narrow, unplastered, with sand on its floor ----------------------------------------------------------------------
  const z2 = z - Math.sqrt(r * r - half * half) + 0.02, spring = tall - half, len = z2 - z0, HEWN = of(WORN, [0.70, 0.60, 0.475], 1.8);
  m.add("way", HEWN, 18, 9, (u, v) => { const t = u * (2 * spring + Math.PI * half), a = (t - spring) / half, q: [number, number] = t < spring ? [half, t] : t > spring + Math.PI * half ? [-half, 2 * spring + Math.PI * half - t] : [half * Math.cos(a), spring + half * Math.sin(a)], k = 0.035 * Math.sin(v * 9 + u * 7) * Math.sin(u * Math.PI); return [x + q[0] * (1 - k), q[1] * (1 - k), mix(z2, z0, v)]; }, (_, u, v) => [v * len, u * (2 * spring + 2)]);
  m.level("way floor", SLABS, x - half, x + half, z0, z2 + 0.1, 0, true);
  // --- The chamber ----------------------------------------------------------------------------------------------------------------
  m.add("floor", SLABS, 30, 8, (u, v) => C(round(TAU * u, mix(r + 0.05, basin, v), 0)), onFloor);
  // Its door lies in the direction of -z; from there the picture runs round to the other side of the door, in three parts.
  const gap = Math.asin(half / r) + 0.05, a0 = Math.PI + gap, a1 = 3 * Math.PI - gap, y0 = 0.36, y1 = 2.76, on = (a: number, y: number, q: number = r): P3 => C(round(a, q, y));
  for (let k = 0; k < 3; k++) m.add("wave " + k, picture(3 + k, 0.8), 16, 6, (u, v) => on(mix(a1, a0, (k + u) / 3), mix(y0, y1, v)), (_, u, v) => [u, v]);
  m.add("wall foot", of(WORN, [0.80, 0.735, 0.62], 1.3, 0.05, 1.1), 48, 4, (u, v) => { const [q, y] = v < 0.6 ? [0.07, 0.33 * v / 0.6] : [0.07 * (1 - (v - 0.6) / 0.4), 0.33 + 0.045 * (v - 0.6) / 0.4]; return on(mix(a1, a0, u), y, r - q); });
  m.add("wall ledge", CARVED, 48, 5, (u, v) => on(mix(a1, a0, u), y1 - 0.01 + 0.17 * v, r - 0.09 * Math.sin(Math.PI * v) ** 0.7));
  { const nu = 10, b0 = Math.PI - gap, b1 = Math.PI + gap; m.add("over the door", PLASTER, nu, 3, (u, v) => { const a = mix(b1, b0, u), px = Math.sin(a) * r, low = spring + Math.sqrt(Math.max(0, half * half - px * px)); return on(a, mix(Math.abs(px) >= half ? 0 : low, y1, v)); }, (p) => [p[0], p[1]]); }
  m.add("vault", VAULTED, 48, 10, (u, v) => { const w = v * Math.PI / 2; return on(-TAU * u, wall - 0.03 + rise * Math.sin(w), Math.max(0.02, r * Math.cos(w))); }, (_, u, v) => [-u * 19.2, v * 4.8]);
  { const a = 0.5, q = 0.9, y = wall - 0.03 + rise * Math.sqrt(1 - (q / r) ** 2), n: P3 = [Math.sin(a) * q / r ** 2, (y - wall) / rise ** 2, Math.cos(a) * q / r ** 2], l = Math.hypot(...n); openings.push({ kind: "hole", at: on(a, y, q), n: [n[0] / l, n[1] / l, n[2] / l], r: 0.17 }); }
  // --- The basin, the pillar with the tile, and what people have left there -----------------------------------------------------------
  const rim = 0.30; m.add("basin rim", CARVED, 36, 7, (u, v) => { const w = Math.PI * v, q = basin + 0.13 - 0.13 * Math.cos(w); return C(round(TAU * u, v <= 0 ? basin + 0.26 : basin + 0.26 - (q - basin), v <= 0 ? 0 : rim * Math.min(1, Math.sin(w) ** 0.35 + (v > 0.5 ? 0 : 0)) * (v >= 1 ? 0.55 : 1))); }, (_, u, v) => [u * 6.5, v * 0.6]);
  m.add("basin inside", CARVED, 30, 3, (u, v) => C(round(-TAU * u, basin, mix(-0.05, rim * 0.92, v)))); m.add("water", { skin: 1, size: 5, tint: [0.012, 0.045, 0.055], shine: 1, rough: 0 }, 30, 4, (u, v) => C(round(TAU * u, basin * (1 - v), rim - 0.085)));
  const pz = z + pillar; m.turned("pillar", CARVED, x, 0, pz, [[0.26, 0], [0.25, 0.10], [0.17, 0.16], [0.15, 0.50], [0.165, 0.80], [0.23, 0.90], [0.24, high]], { round: 20 }); m.turned("pillar head", CARVED, x, high, pz, [[0.24, 0], [0.12, 0.004], [0.001, 0.005]], { round: 20, fine: 1 });
  m.box("tile rest", WOOD, x, high, pz + 0.09, 0.075, 0.07, 0.025, 0, { worn: 0.006 });
  // (Shells, laid out in bowls, and an oar that nobody here has any use for.)
  for (const [k, a, q] of [[0, 0.62, 2.55], [1, -0.70, 2.60]] as const) { const p = on(a, 0, q); m.turned("bowl " + k, CLAY, p[0], 0, p[2], [[0.08, 0], [0.17, 0.05], [0.215, 0.115]], { round: 16 }); m.turned("bowl in " + k, CLAY, p[0], 0, p[2], [[0.001, 0.03], [0.15, 0.05], [0.21, 0.115]], { round: 16, inner: true }); for (let i = 0; i < 6; i++) { const b = i * 1.05 + k, d = i ? 0.085 : 0; m.turned(`shell ${k} ${i}`, of(WORN, [0.86, 0.79, 0.70], 0.6, 0.3), p[0] + Math.sin(b) * d, 0.075 + 0.012 * (i % 3), p[2] + Math.cos(b) * d, [[0.004, 0], [0.038, 0.012], [0.030, 0.034], [0.012, 0.052], [0.002, 0.064]], { round: 8, fine: 1, squash: 0.62, turn: b * 2 }); } }
  { const a = 1.62, foot = on(a, 0.01, r - 0.62), head = on(a + 0.05, 2.35, r - 0.10); m.log("oar", PALE_WOOD, foot, head, 0.026, 0.022, 7); const f = 0.26, q: P3 = [mix(foot[0], head[0], f * 0.5), mix(foot[1], head[1], f * 0.5), mix(foot[2], head[2], f * 0.5)]; for (const e of [1, -1]) m.add("blade " + e, PALE_WOOD, 3, 6, (u, v) => { const s = (e > 0 ? u : 1 - u) * 2 - 1, wide = 0.085 * Math.sin(Math.PI * clamp(0.12 + v * 0.80, 0, 1)) ** 0.5, tan: P3 = [Math.cos(a), 0, -Math.sin(a)], t = (v - 0.5) * f; return [q[0] + (head[0] - foot[0]) * t * 1.9 + tan[0] * s * wide - Math.sin(a) * 0.012 * e, q[1] + (head[1] - foot[1]) * t * 1.9 + 0.05, q[2] + (head[2] - foot[2]) * t * 1.9 + tan[2] * s * wide - Math.cos(a) * 0.012 * e]; }); }
  m.lamp([x + 0.44, 0.19, pz - 0.10], 0.42, 0, true); m.lamp([x - 0.46, 0.19, pz - 0.04], 0.38, 0, true); { const p = on(-1.75, 0.19, 2.68), q = on(2.15, 0.19, 2.66); m.lamp(p, 0.42, 0, true); m.lamp(q, 0.42, 0, true); } void GLAZED;
  return {
    name: "hidden", surfaces, lamps, openings, floor: () => 0, gate: { x, z: z0 + 0.6, yaw: Math.PI }, side: 512, eyes: [6.0, 5.4], burn: [0.36, 0.36], white: [0.84, 1.0, 1.42], probes: { from: [x - 2.6, 0.5, z0], to: [x + 2.6, 2.6, z + 2.6], step: 0.75, up: 0.9 },
    solid(at) {
      // In the way there, or in the chamber: whichever is nearer.
      const B = 0.3, hx = half - B, zc = z - Math.sqrt((r - B) ** 2 - hx * hx) + 0.02, wx = clamp(at.x, x - hx, x + hx), wz = Math.min(at.z, zc), dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6, k = clamp(d, basin + 0.26 + B * 0.7, r - B), cx = x + dx / d * k, cz = z + dz / d * k;
      if (Math.hypot(wx - at.x, wz - at.z) <= Math.hypot(cx - at.x, cz - at.z)) { at.x = wx; at.z = wz; return; } at.x = cx; at.z = cz;
      for (const [px, q, w] of [[x, pz, 0.26], [...on(0.62, 0, 2.55).filter((_, i) => i !== 1), 0.22], [...on(-0.70, 0, 2.60).filter((_, i) => i !== 1), 0.22]] as [number, number, number][]) { const ex = at.x - px, ez = at.z - q, f = Math.hypot(ex, ez) || 1e-6; if (f < w + B * 0.8) { at.x = px + ex / f * (w + B * 0.8); at.z = q + ez / f * (w + B * 0.8); } }
    },
  };
}
