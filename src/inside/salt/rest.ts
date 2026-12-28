// Where guests of the white house sit and play, and sleep: a low room with blocks of rose-coloured salt in its walls, and a lamp behind each. The light comes out of the walls themselves.
import { mix, TAU, type Lamp, type Opening, type P3, type Room, type Stuff, type Surface } from "../form";
import { BRASS, GLAZED, keepIn, LINEN, MADDER, maker, OCHRE, picture, SAGE, woven } from "../things";
import { WORN } from "../form";
import { BLUE, CUT, GREY_WOOD, SMOOTH } from "./hall";
import { BEYOND, dicer, inVault, ROSY, shellOf } from "./kit";

export const GLOW = { w: 2.95, z0: 14, z1: 19.6, wall: 2.1, rise: 1.05, table: [-0.35, 16.8], high: 0.31 } as const;
export function saltRest(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [], m = maker(surfaces, lamps), { w, z0, z1, wall, rise, table: [tx, tz], high } = GLOW, dice = dicer(5), TABLE: Stuff = { skin: 2, size: 0.62, tint: [0.20, 0.17, 0.145], shine: 0.16, rough: 0.7 };
  const from = surfaces.length; shellOf(m, w, z0, z1, wall, rise, ["east"], SMOOTH); void from;
  openings.push({ kind: "hole", ...inVault(-0.7, 15.6, w, wall, rise), r: 0.20 });
  // --- The bed: an alcove in the wall on the right, with a low arch before it ---------------------------------------------------------------------------
  const az = 17.35, ah = 1.12, deep = 1.2; m.wall("east wall", SMOOTH, [w, 0, z0], [w, 0, z1], wall, { half: ah, high: 1.66, aside: az - (z0 + z1) / 2, deep, band: 0.20, tip: 0.66 }); m.add("alcove back", SMOOTH, 5, 4, (u, v) => [w + deep - 0.01, 1.70 * v, mix(az - ah - 0.05, az + ah + 0.05, u)], (p) => [p[2], p[1]]);
  m.box("bed", CUT, w + deep / 2 + 0.03, 0, az, deep / 2 + 0.03, 0.42, ah - 0.01, 0, { worn: 0.03 }); m.soft("mattress", woven(LINEN, 0.14), w + 0.64, 0.42, az, 0.54, 0.15, 1.04, 0, 0.3); m.soft("pillow", woven([0.70, 0.66, 0.58]), w + 0.68, 0.54, az + 0.80, 0.34, 0.15, 0.20, 0.08); m.soft("blanket", woven(BLUE, 0.20), w + 0.60, 0.535, az - 0.52, 0.51, 0.10, 0.46, 0.05, 0.3);
  // --- Blocks of rose salt with a lamp behind them: rough lumps in niches of the walls, larger ones on the floor --------------------------------------------
  /** A lump as it was hewn from the rock, with flat faces and blunt edges, and hollowed out from below for its lamp: the middle of its foot, half its width and depth, its height. The nearer the lamp, the brighter it is (`soiled`: salt.glsl.ts reads it). */
  const lump = (name: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, much: number): void => {
    const cuts = Array.from({ length: 15 }, (_, i): readonly [number, number, number, number] => { const a = i * 2.4 + 1.1 * dice(), up = i < 9 ? -0.25 + 0.75 * dice() : 0.55 + 0.45 * dice(), q = Math.sqrt(1 - up * up); return [Math.sin(a) * q, up, Math.cos(a) * q, 0.80 + 0.20 * dice()]; }), a0 = dice() * 9;
    m.add(name, { skin: WORN, size: 0, tint: ROSY, shine: 0.22, rough: 1.1 }, 30, 15, (u, v) => {
      const a = -TAU * u, b = Math.PI * (v - 0.5), d: P3 = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; let t = Math.max(0, -d[1] / 0.80) ** 16; for (const [nx, ny, nz, h] of cuts) t += Math.max(0, (d[0] * nx + d[1] * ny + d[2] * nz) / h) ** 16;
      const r = t ** (-1 / 16) * (1 + 0.018 * Math.sin(d[0] * 9 + a0) * Math.sin(d[1] * 8 - a0) + 0.012 * Math.sin(d[2] * 17 + d[1] * 13)); return [x + d[0] * r * sx, y + sy * 0.46 + d[1] * r * sy * 0.54, z + d[2] * r * sz];
    }); const s = surfaces[surfaces.length - 1]; s.gives = [4.0 * much, 2.05 * much, 1.02 * much]; s.broad = true; s.soiled = (p) => 0.18 + 0.82 * Math.exp(-(((p[1] - y - sy * 0.34) / (sy * 0.40)) ** 2)) * Math.exp(-0.35 * (((p[0] - x) / sx) ** 2 + ((p[2] - z) / sz) ** 2));
  };
  /** (A larger one stands on a round of wood.) */
  const stands = (name: string, x: number, z: number, sx: number, sy: number, sz: number, much: number): void => { m.turned(name + " foot", GREY_WOOD, x, 0, z, [[0.94, 0], [1.0, 0.012], [1.0, 0.040], [0.96, 0.05], [0.001, 0.051]].map(([r, h]) => [r * sx, h] as const), { round: 20, fine: 1, squash: sz / sx }); lump(name, x, 0.045, z, sx, sy, sz, much); };
  // (In the wall on the left three niches, in the back wall one wide one.)
  for (const [k, z, h] of [[0, 15.3, 0.92], [1, 16.75, 1.0], [2, 18.2, 0.90]] as const) { m.box("niche foot " + k, CUT, -w + 0.15, 0.72, z, 0.17, 0.07, 0.42, 0, { below: true, worn: 0.02 }); lump(`lump ${k} a`, -w + 0.18, 0.79, z - 0.15, 0.125, 0.37 * h, 0.155, 0.95); lump(`lump ${k} b`, -w + 0.18, 0.79, z + 0.19, 0.10, 0.23 * h, 0.12, 0.72); }
  stands("great lump", -1.95, 19.14, 0.35, 0.88, 0.30, 0.90); stands("great lump 2", -1.28, 19.26, 0.22, 0.44, 0.20, 0.70); stands("great lump 3", 1.95, 19.18, 0.29, 0.62, 0.26, 0.82); stands("by the bed", w - 0.33, 15.85, 0.19, 0.36, 0.18, 0.74);
  // --- Carpets, the low table, cushions ---------------------------------------------------------------------------------------------------------------------
  m.rug("great carpet", picture(1), tx + 0.12, tz + 0.08, 3.5, 2.6, -0.03); m.rug("mat by the door", woven([0.62, 0.57, 0.47], 0.13), 0.35, 14.72, 1.3, 0.85, -0.05, 0.012); m.rug("small carpet", picture(2), 1.65, 18.55, 1.35, 1.55, 0.10, 0.016);
  m.box("low table", TABLE, tx, high - 0.055, tz, 0.60, 0.055, 0.36, 0, { below: true, worn: 0.02 }); for (const e of [-1, 1]) for (const f of [-1, 1]) m.box(`low leg ${e} ${f}`, TABLE, tx + e * 0.52, 0.012, tz + f * 0.28, 0.05, high - 0.066, 0.05, 0, { top: null, worn: 0.02 });
  for (const [k, x, z, s, turn, dye, st] of [[0, tx, tz + 0.92, 1, 0.05, BLUE, 0], [1, tx, tz - 0.92, 1, -0.06, LINEN, 0.08], [2, tx - 1.18, tz + 0.28, 0.92, 1.4, BLUE, 0.09], [3, tx + 1.27, tz - 0.30, 0.95, 1.7, MADDER, 0], [4, 0.55, 19.15, 0.9, 0.4, SAGE, 0], [5, -0.35, 19.2, 0.86, -0.2, LINEN, 0.10], [6, 1.2, 17.95, 0.82, 1.2, OCHRE, 0.07]] as const) m.soft("cushion " + k, woven(dye as P3, st), x, 0.02, z, 0.31 * s, 0.17 * s, 0.29 * s, turn);
  { const x = 1.15, z = 15.95; m.turned("tray", BRASS, x, 0.16, z, [[0.001, 0.004], [0.24, 0], [0.275, 0.022], [0.285, 0.03]], { round: 22, fine: 1 }); m.turned("tray stand", GREY_WOOD, x, 0, z, [[0.17, 0], [0.12, 0.06], [0.16, 0.155]], { round: 12, fine: 1 }); m.turned("kettle", BRASS, x + 0.03, 0.185, z - 0.04, [[0.055, 0], [0.095, 0.03], [0.10, 0.08], [0.06, 0.13], [0.03, 0.155], [0.035, 0.18], [0.008, 0.20], [0.012, 0.215]], { round: 14 }); m.log("spout", BRASS, [x - 0.05, 0.245, z - 0.02], [x - 0.15, 0.345, z + 0.02], 0.014, 0.008, 6); for (const [k, a] of [[0, 0.6], [1, 2.2], [2, 3.7]] as const) { const cx = x + 0.17 * Math.sin(a), cz = z + 0.17 * Math.cos(a); m.turned("cup " + k, GLAZED, cx, 0.18, cz, [[0.018, 0], [0.034, 0.022], [0.038, 0.052]], { round: 12, fine: 1 }); m.turned("cup in " + k, GLAZED, cx, 0.18, cz, [[0.001, 0.022], [0.030, 0.026], [0.036, 0.052]], { round: 12, fine: 1, inner: true }); } }
  m.hung("wall cloth", woven(BLUE, 0.30), [1.30, 1.95, z1 - 0.13], [0.20, 1.95, z1 - 0.13], 1.45, 0.05, 2); m.log("wall pole", GREY_WOOD, [1.42, 1.97, z1 - 0.04], [0.08, 1.97, z1 - 0.04], 0.018);
  m.lamp([tx + 0.05, 1.90, tz + 0.02], 0.80, 1.15); m.lamp([1.70, 0.20, 16.75], 0.32, 0, true);
  const keep = keepIn({ free: [[-0.85, 12.4, 0.85, 14.6], [-w, z0, w, z1]], round: [[1.15, 15.95, 0.26], [-1.95, 19.14, 0.35], [1.95, 19.18, 0.29], [w - 0.33, 15.85, 0.2]], boxes: [[tx, tz, 0.60, 0.36], [-0.3, 19.3, 1.2, 0.35], [-w + 0.13, 16.75, 0.05, 1.9]] });
  return { name: "salt-rest", beyond: BEYOND, surfaces, lamps, openings, floor: () => 0, solid: keep, gate: { x: 0, z: 14.6, yaw: Math.PI }, side: 512, bounces: 8, eyes: [3.6, 3.5], burn: [0.30, 0.34], white: [0.93, 1.0, 1.10], probes: { from: [-2.6, 0.4, 13.4], to: [3.8, 2.3, 19.4], step: 0.75, up: 0.8 } };
}
