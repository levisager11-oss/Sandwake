// Where one rests in the hanging village: a room with light clay on its walls and carpets over its boards, the low table with the board for the game of stones, and at its end a low window from wall to wall with a thin cloth before it, that is full of light all day.
import { mix, WOVEN, type Opening, type P3, type Room, type Stuff } from "../form";
import { BRASS, CLAY, GLAZED, IRON, keepIn, picture } from "../things";
import { board, cell, ceiling, DARK } from "./cell";
import { CREAM, HEWN, MUD, NIGHT, POLE, ROSE, RUST, SAFFRON, TEAL, TERRA, upright, wicker, WOAD, wool } from "./kit";
import { L2 } from "./plan";

/** Half its width, from the door to the window, how high; the low table: its middle, and how high it is. */
export const REST = { w: 2.9, z0: 14, z1: 19.5, high: 2.75, table: [-0.45, 16.7], tall: 0.31 } as const;
const TABLE: Stuff = { skin: 2, size: 0.62, tint: [0.170, 0.122, 0.090], shine: 0.16, rough: 0.7 }, LIME: Stuff = { ...MUD, tint: [0.80, 0.69, 0.555], rough: 0.8 };
export function restRoom(): Room {
  const { w, z0, z1, high, table: [tx, tz], tall } = REST, F = L2, az = 17.35, c = cell(w, z0, z1, high, LIME, { out: 0.06, along: "z",
    // In the back wall the window, in the right-hand wall a niche with a bed, in the left-hand one two small ones with a lamp in each.
    back: [{ x: 0, y: F + 0.62, half: 1.72, tall: 1.20, tip: 0.42, deep: 0.42, wide: 2.0, high: 1.62, way: LIME, lip: 0.07 }], east: [{ x: az, y: F, half: 1.08, tall: 1.72, tip: 0.7, deep: 1.18, wide: 1.35, high: 2.05, way: LIME, lip: 0.08 }],
    west: [{ x: -18.35, y: F + 0.95, half: 0.24, tall: 0.55, tip: 1, deep: 0.24, wide: 0.40, high: 0.75, way: LIME, lip: 0.04 }, { x: -15.35, y: F + 0.95, half: 0.24, tall: 0.55, tip: 1, deep: 0.24, wide: 0.40, high: 0.75, way: LIME, lip: 0.04 }] }), { surfaces, lamps, m, k } = c, wov = (dye: P3, st = 0): Stuff => wool(dye, st);
  ceiling(c, w, z0, z1, high, [14.75, 15.85, 17.0, 18.15, 19.2]);
  // The window: a lattice of thin poles, and before it the cloth, with the whole day behind it.
  k.logs("lattice", POLE, [...[-1.12, -0.35, 0.46, 1.18].map((x, i) => [[[x, F + 0.6, z1 + 0.30], [x + 0.03 * Math.sin(i * 5), F + 1.2, z1 + 0.29], [x + 0.05 * Math.sin(i * 3), F + 1.86, z1 + 0.30]], 0.024, 0.019] as const), [[[-1.75, F + 1.27, z1 + 0.32], [0, F + 1.25, z1 + 0.31], [1.75, F + 1.30, z1 + 0.32]], 0.017] as const], { round: 6, step: 3 });
  m.add("light cloth", { skin: WOVEN, size: 0.62, tint: [0.80, 0.70, 0.54], shine: 0, rough: 1 }, 26, 5, (u, v) => [mix(1.82, -1.82, u), F + mix(0.55, 1.95, v), z1 + 0.40 + 0.022 * Math.sin(u * 31) + 0.012 * Math.sin(u * 83)], (_, u, v) => [u * 3.6, v * 1.4]); surfaces[surfaces.length - 1].lets = [0.44, 0.375, 0.27]; const openings: Opening[] = [{ kind: "window", turn: 0, near: z1, far: z1 + 0.34, wide: 3.3, low: F + 0.64, high: F + 1.80, aside: 0 }];
  for (const e of [-1, 1]) m.add(`side ${e} cloth`, wov(TERRA, 0.16), 14, 5, (u, v) => { const w_ = mix(0.40, 0.26, Math.sin(Math.PI * Math.min(1, (1 - v) * 1.3))), a = e < 0 ? 1.76 - u * w_ : -1.76 + (1 - u) * w_; return [a, F + mix(0.66, 1.92, v), z1 + 0.20 + 0.035 * Math.sin(u * 19 + e) * (1.2 - 0.5 * v)]; }, (_, u, v) => [u * 0.7, v * 1.3]);
  k.boxes("window seat", DARK, [board(0, F + 0.60, z1 + 0.10, 1.80, 0.30, 0.05)], { ends: true });
  // The bed in the niche, with somebody's blanket.
  m.add("niche back", LIME, 5, 4, (u, v) => [w + 1.24, F + 1.76 * v, mix(az - 1.14, az + 1.14, u)], (p) => [p[2], p[1]]); m.box("bed", HEWN, w + 0.62, F, az, 0.60, 0.40, 1.07, 0, { worn: 0.05 }); k.pad("mattress", wov([0.55, 0.46, 0.32], 0.12), w + 0.62, F + 0.40, az, 0.52, 0.15, 1.03, 0, 0.3); k.pad("pillow", wov(CREAM), w + 0.66, F + 0.52, az + 0.78, 0.33, 0.15, 0.20, 0.08); k.pad("blanket", wov(RUST, 0.20), w + 0.58, F + 0.515, az - 0.60, 0.49, 0.09, 0.38, 0.05, 0.3);
  // Carpets one over the other, the low table, cushions round it.
  m.rug("great carpet", picture(4), tx + 0.15, tz + 0.10, 3.4, 2.5, 0.04, F + 0.012); m.rug("striped rug", wov(WOAD, 0.26), 1.75, 18.55, 1.5, 1.45, -0.10, F + 0.018); m.rug("mat by the door", wicker([0.47, 0.36, 0.21], 0.024), 0.35, 14.70, 1.35, 0.9, 0.06, F + 0.010);
  m.box("low table", TABLE, tx, F + tall - 0.055, tz, 0.60, 0.055, 0.36, 0, { below: true, worn: 0.02 }); k.boxes("low legs", TABLE, [-1, 1].flatMap((e) => [-1, 1].map((f) => upright(tx + e * 0.52, F + 0.012, tz + f * 0.28, 0.05, tall - 0.066, 0.05))), { worn: 0.02 });
  for (const [i, x, z, s, turn, dye, st] of [[0, tx, tz + 0.92, 1, 0.05, TERRA, 0], [1, tx, tz - 0.92, 1, -0.06, TEAL, 0], [2, tx - 1.18, tz + 0.28, 0.92, 1.4, SAFFRON, 0.09], [3, tx + 1.25, tz - 0.30, 0.95, 1.7, WOAD, 0], [4, 1.35, 18.95, 0.9, 0.4, ROSE, 0.07], [5, 2.15, 18.75, 0.86, -0.2, CREAM, 0.10], [6, 1.7, 18.25, 0.8, 0.9, RUST, 0]] as const) k.pad("cushion " + i, wov(dye as P3, st), x, F + 0.02, z, 0.31 * s, 0.17 * s, 0.29 * s, turn);
  for (const [i, x, dye] of [[0, -1.2, SAFFRON], [1, -0.55, NIGHT], [2, 0.95, TERRA]] as const) k.pad("seat cushion " + i, wov(dye as P3, i === 1 ? 0.08 : 0), x, F + 0.60, z1 + 0.06, 0.29, 0.10, 0.22, 0.05 * i, 0.4);
  // Something hot to drink; a chest; a lute; shelves in the rock.
  { const x = 1.02, z = 15.9; m.turned("tray", BRASS, x, F + 0.16, z, [[0.001, 0.004], [0.24, 0.0], [0.275, 0.022], [0.285, 0.03]], { round: 22, fine: 1 }); m.turned("tray stand", DARK, x, F, z, [[0.17, 0], [0.12, 0.06], [0.16, 0.155]], { round: 12, fine: 1 }); k.pots("kettle", CLAY, [[0.055, 0], [0.095, 0.03], [0.10, 0.08], [0.06, 0.13], [0.03, 0.155], [0.035, 0.18], [0.008, 0.20], [0.012, 0.215]], [[x + 0.03, F + 0.185, z - 0.04]], { round: 14 }); m.log("spout", CLAY, [x - 0.05, F + 0.245, z - 0.02], [x - 0.15, F + 0.345, z + 0.02], 0.014, 0.008, 6);
    k.pots("cups", GLAZED, [[0.018, 0], [0.034, 0.02], [0.038, 0.055], [0.034, 0.053], [0.024, 0.022], [0, 0.020]], [0.6, 2.2, 3.7].map((a) => [x + 0.17 * Math.sin(a), F + 0.175, z + 0.17 * Math.cos(a)] as const), { round: 11 }); }
  m.box("chest", TABLE, 2.42, F + 0.035, 14.72, 0.30, 0.345, 0.46, 0, { top: null }); m.box("chest lid", TABLE, 2.42, F + 0.385, 14.72, 0.325, 0.075, 0.485, 0, { worn: 0.02, below: true }); k.boxes("chest bands", IRON, [-0.30, 0.30].map((f) => upright(2.42, F + 0.03, 14.72 + f, 0.307, 0.44, 0.022)), { worn: 0.004 }); k.pad("on the chest", wov([0.40, 0.33, 0.23], 0.06), 2.42, F + 0.46, 14.72, 0.25, 0.08, 0.33, 0.1, 0.35);
  k.boxes("shelf", DARK, [board(-w + 0.17, F + 1.62, 16.85, 0.15, 0.62)], { ends: true }); k.pots("shelf pots", GLAZED, [[0.055, 0], [0.095, 0.08], [0.085, 0.17], [0.045, 0.22], [0.055, 0.26], [0, 0.22]], [[-w + 0.17, F + 1.62, 16.45, 0.9], [-w + 0.16, F + 1.62, 17.22, 0.75]], { round: 13 }); k.pots("shelf pots 2", CLAY, [[0.05, 0], [0.09, 0.06], [0.07, 0.14], [0.08, 0.17], [0, 0.13]], [[-w + 0.17, F + 1.62, 16.72], [-w + 0.18, F + 1.62, 17.0, 0.8]], { round: 13 });
  // What is woven here in winter hangs on the wall over the door side.
  m.log("wall pole", POLE, [-w + 0.12, F + 2.05, 17.62], [-w + 0.12, F + 2.05, 16.08], 0.018);
  m.box("lute body", TABLE, 2.52, F + 0.02, 19.22, 0.15, 0.46, 0.05, -0.5, { worn: 0.045 }); m.log("lute neck", POLE, [2.51, F + 0.46, 19.24], [2.60, F + 1.05, 19.36], 0.022, 0.016, 6);
  k.lamps(lamps, [[[-w - 0.10, F + 1.13, 18.35], 0.5], [[-w - 0.10, F + 1.13, 15.35], 0.5], [[tx + 0.05, F + 1.98, tz + 0.02], 1.1, 0.72], [[1.55, F + 0.18, 16.35], 0.26], [[w - 0.12, F + 1.75, 15.55], 0.6]]);
  const keep = keepIn({ free: [[-0.85, 12.4, 0.85, 14.6], [-w, z0, w, z1]], round: [[1.02, 15.9, 0.26]], boxes: [[tx, tz, 0.60, 0.36], [2.42, 14.72, 0.32, 0.48], [1.75, 18.85, 0.75, 0.35]] });
  return { name: "canyon-rest", beyond: c.beyond, surfaces, lamps, openings, floor: () => F, solid: keep, gate: { x: 0, z: 14.6, yaw: Math.PI }, side: 512, eyes: [10.5, 7.0], burn: [0.13, 0.36], white: [0.84, 1.0, 1.36], probes: { from: [-2.5, F + 0.4, 13.4], to: [3.6, F + 2.4, 19.2], step: 0.75, up: 0.8 } };
}
