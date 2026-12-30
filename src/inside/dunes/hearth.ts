// The hearth of a haven in the dunes: here they bake and cook for everybody. A vault blackened by the smoke of centuries, a fire under a hood, bread on the table, jars, sacks and wood. Whoever looks closely finds waves under the soot
// of the wall: a frieze that somebody painted long before the first fire. (The door lies at +z, 14 m from the middle of the hall, as for all rooms beside it.)
import { between, clamp, mix, picture as _p, type Lamp, type Opening, type P3, type Room, type Surface } from "./kit";
import { behind, DOOR } from "./door";
import { BLOCKS, BRASS, BREAD, CARVED, CHAR, CLAY, GLAZED, IRON, keepIn, LINEN, maker, OCHRE, of, PALE_WOOD, PLASTER, SAGE, SLABS, SOOT, UMBER, VAULTED, WOOD, woven } from "../things";
import { WORN } from "../form";

/** Half its width, from the door to its back wall, how high its walls are and how much its vault rises (m). */
export const HEARTH = { w: 2.9, z0: 14, z1: 19.7, wall: 2.36, rise: 1.34, frieze: [1.66, 2.32] } as const;
export function hearthRoom(): Room {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [], m = maker(surfaces, lamps), { w, z0, z1, wall, rise, frieze } = HEARTH;
  /** The nearer to the fire and the higher, the blacker. */
  const soot = (p: P3): number => { const d = Math.hypot(p[0] * 0.7, p[2] - z1 + 0.4), up = clamp((p[1] - 0.8) / 2.2, 0, 1); return mix(1, 0.11, clamp(1.42 - d / 3.9, 0, 1) * (0.22 + 0.78 * up)); };
  const last = (): Surface => surfaces[surfaces.length - 1], sooty = (from: number): void => { for (const s of surfaces.slice(from)) s.soiled = soot; };
  m.level("floor", SLABS, -w, w, z0, z1, 0, true); m.level("threshold", SLABS, -0.95, 0.95, 13.2, z0, 0, true);
  // --- The walls, with the frieze between the plaster below and the vault above -----------------------------------------------
  let from = surfaces.length; const [f0, f1] = frieze, FR = _p(0, 1.2), long = z1 - z0;
  m.wall("door wall", PLASTER, [-w, 0, z0], [w, 0, z0], wall, { ...DOOR, deep: 0.78, band: 0.12 });
  for (const [name, a, b] of [["east", [w, 0, z0], [w, 0, z1]], ["west", [-w, 0, z1], [-w, 0, z0]]] as const) {
    m.wall(name + " low", PLASTER, a, b, f0); const dz = Math.sign(b[2] - a[2]);
    m.add(name + " frieze", FR, 44, 5, (u, v) => [a[0], mix(f0, f1, v), a[2] + dz * long * u], (_, u, v) => [u * long / 2.64 + (dz > 0 ? 0 : 0.4), v]); m.add(name + " line", CARVED, 8, 3, (u, v) => [a[0] - dz * 0.045 * Math.sin(Math.PI * v), mix(f0 - 0.06, f0, v), a[2] + dz * long * u]);
    m.add(name + " upper line", CARVED, 8, 3, (u, v) => [a[0] - dz * 0.06 * Math.sin(Math.PI * v), mix(f1, f1 + 0.08, v), a[2] + dz * long * u]);
  }
  m.wall("back low", PLASTER, [w, 0, z1], [-w, 0, z1], wall);
  const lune = (name: string, z: number, dx: number): void => m.add(name, PLASTER, 20, 4, (u, v) => { const x = -dx * w * Math.cos(Math.PI * u); return [x, wall + v * rise * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)), z]; }, (p) => [p[0], p[1]]);
  lune("door lune", z0, 1); lune("back lune", z1, -1);
  for (let k = 0; k < 3; k++) m.add("vault " + k, VAULTED, 20, 4, (u, v) => { const a = Math.PI * u; return [-w * Math.cos(a), wall + rise * Math.sin(a), mix(z0, z1, (k + v) / 3)]; }, (_, u, v) => [(k + v) * long / 3, u * 7.2]);
  { const a = 0.36 * Math.PI, at: P3 = [-w * Math.cos(a), wall + rise * Math.sin(a), 16.2], n = [at[0] / w ** 2, (at[1] - wall) / rise ** 2], l = Math.hypot(...n); openings.push({ kind: "hole", at, n: [n[0] / l, n[1] / l, 0], r: 0.30 }); }
  sooty(from);
  // Black with soot is the frieze, the more the nearer it is to the fire; but beside the lamp on the right somebody has wiped a place clean.
  for (const s of surfaces) if (s.name.endsWith(" frieze")) s.soiled = (p) => { const black = clamp((p[2] - 15.0) / 2.6 + 0.16 * Math.sin(p[2] * 7 + p[1] * 9), 0, 1), wiped = p[0] > 0 ? clamp(1.45 - Math.hypot((p[2] - 17.78) / 0.62, (p[1] - 2.00) / 0.36) + 0.12 * Math.sin(p[2] * 23 + p[1] * 31), 0, 1) : 0; return mix(1, 0.13, black * (1 - 0.92 * wiped)); };
  // --- The fire: two piers, a beam of oak, a hood up to the vault, a floor of its own a step higher ----------------------------
  from = surfaces.length; const deep = 0.98, zf = z1 - deep;
  m.box("hearth floor", BLOCKS, 0, 0, z1 - deep / 2, 1.42, 0.30, deep / 2, 0, { top: of(WORN, [0.32, 0.27, 0.23], 1.2) }); for (const e of [-1, 1]) { m.box("pier " + e, BLOCKS, e * 1.22, 0.30, z1 - deep / 2, 0.20, 1.02, deep / 2 - 0.02, 0, { top: null }); m.box("pier head " + e, CARVED, e * 1.20, 1.32, z1 - deep / 2 - 0.02, 0.27, 0.12, deep / 2 + 0.02, 0, { top: null }); }
  m.box("beam", WOOD, 0, 1.44, zf + 0.12, 1.52, 0.20, 0.15); m.box("beam rest", WOOD, 0, 1.44, z1 - 0.35, 1.42, 0.14, 0.35, 0, { below: true });
  { const y0 = 1.64, y1 = 3.64, A = 1.44, B = 0.66, c = z1 - 0.42; m.add("hood", PLASTER, 6, 6, between([A, y0, zf + 0.02], [-A, y0, zf + 0.02], [B, y1, c], [-B, y1, c])); m.add("hood left", PLASTER, 2, 6, between([-A, y0, zf + 0.02], [-A, y0, z1], [-B, y1, c], [-B, y1, z1])); m.add("hood right", PLASTER, 2, 6, between([A, y0, z1], [A, y0, zf + 0.02], [B, y1, z1], [B, y1, c])); }
  sooty(from);
  m.add("fire back", SOOT, 4, 3, between([1.02, 0.3, z1 - 0.03], [-1.02, 0.3, z1 - 0.03], [1.02, 1.44, z1 - 0.03], [-1.02, 1.44, z1 - 0.03]));
  for (const [k, a, b, r] of [[0, [-0.46, 0.36, z1 - 0.38], [0.40, 0.40, z1 - 0.58], 0.075], [1, [-0.34, 0.37, z1 - 0.64], [0.44, 0.36, z1 - 0.34], 0.065], [2, [-0.30, 0.42, z1 - 0.30], [0.12, 0.62, z1 - 0.60], 0.055], [3, [0.34, 0.41, z1 - 0.32], [-0.06, 0.60, z1 - 0.62], 0.05]] as const) m.log("burning log " + k, CHAR, a, b, r, r * 0.85);
  m.turned("cauldron", IRON, 0, 0.78, z1 - 0.48, [[0.06, 0], [0.20, 0.03], [0.27, 0.14], [0.25, 0.27], [0.215, 0.33], [0.24, 0.36]], { round: 16 }); m.turned("stew", of(WORN, [0.30, 0.15, 0.05], 0.4, 0.4), 0, 1.08, z1 - 0.48, [[0.22, 0], [0.12, 0.008], [0.001, 0.01]], { round: 12, fine: 1 });
  for (const e of [-1, 1]) m.log("cauldron chain " + e, IRON, [e * 0.23, 1.13, z1 - 0.48], [0, 1.45, z1 - 0.48], 0.009, 0.009, 4);
  lamps.push({ at: [-0.10, 0.62, z1 - 0.52], size: 0.16, light: [5.2, 2.9, 1.15], fire: 0.62 }); lamps.push({ at: [0.22, 0.54, z1 - 0.46], size: 0.12, light: [2.6, 1.4, 0.55], fire: 0.44 });
  m.stool("stool", WOOD, -1.75, 18.25, 0.17, 0.42, 0.4);
  // --- The table on the right hand, and what lies on it ---------------------------------------------------------------------
  { const x = 1.72, z = 16.5, h = 0.76; m.box("table", PALE_WOOD, x, h - 0.055, z, 0.46, 0.055, 1.25, 0, { below: true }); for (const e of [-1, 1]) for (const f of [-1, 1]) m.box(`table leg ${e} ${f}`, WOOD, x + e * 0.38, 0, z + f * 1.10, 0.045, h - 0.055, 0.045, 0, { top: null }); m.box("table bar", WOOD, x, 0.16, z, 0.03, 0.06, 1.08);
    for (const [k, px, pz, s, t] of [[0, 1.92, 15.55, 1, 0.3], [1, 1.66, 15.44, 0.92, 1.4], [2, 1.94, 15.88, 1.06, 2.3], [3, 1.80, 15.68, 0.96, 0.9], [4, 1.60, 15.76, 0.9, 2.9]] as const) m.turned("loaf " + k, BREAD, px, k === 3 ? h + 0.085 : h, pz, [[0.10 * s, 0], [0.135 * s, 0.025], [0.12 * s, 0.07], [0.06 * s, 0.098], [0.001, 0.103]], { round: 12, squash: 0.78, turn: t });
    m.turned("dough", of(WORN, [0.83, 0.765, 0.64], 0.55, 0.10), 1.60, h, 16.55, [[0.10, 0], [0.145, 0.018], [0.150, 0.045], [0.118, 0.078], [0.060, 0.092], [0.001, 0.094]], { round: 26, squash: 0.80, turn: 0.5, soft: true }); m.turned("dough 2", of(WORN, [0.83, 0.765, 0.64], 0.55, 0.10), 1.83, h, 16.93, [[0.04, 0], [0.062, 0.012], [0.055, 0.036], [0.028, 0.050], [0.001, 0.052]], { round: 18, soft: true }); /* (Flour: a thin sheet over the boards that is wood at its rim and white in the middle, so that it has no edge.) */ {
      const fx = 1.70, fz = 16.70, ax = 0.40, az = 0.74, n = (a: number, b: number): number => Math.sin(a * 17 + b * 9) * Math.sin(b * 23 - a * 7) * 0.5 + Math.sin(a * 41 + 1) * Math.sin(b * 37 + 2) * 0.3;
      m.add("flour", { ...PALE_WOOD, shine: 0.02 }, 26, 44, (u, v) => [fx - ax + 2 * ax * u, h + 0.0014, fz + az - 2 * az * v], (p) => [p[2], p[0]]); last().soiled = (p) => { const x = p[0] - fx, z = p[2] - fz, spot = (cx: number, cz: number, r: number): number => clamp(1.25 - Math.hypot(x - cx, (z - cz) * 0.85) / r + 0.42 * n(x, z), 0, 1), rim = clamp(6 * (1 - Math.max(Math.abs(x) / ax, Math.abs(z) / az)), 0, 1), k = Math.min(1, spot(-0.09, -0.12, 0.27) + 0.7 * spot(0.17, 0.30, 0.13) + 0.55 * spot(-0.20, 0.42, 0.11) + 0.5 * spot(0.22, -0.48, 0.12)) * rim; return 1 + 1.55 * k * k * (3 - 2 * k); };
    }
    m.turned("bowl", CLAY, 1.95, h, 17.10, [[0.06, 0], [0.13, 0.05], [0.175, 0.115]], { round: 16 }); m.turned("bowl inside", CLAY, 1.95, h, 17.10, [[0.001, 0.02], [0.11, 0.05], [0.170, 0.115]], { round: 16, inner: true }); m.turned("jug", GLAZED, 1.62, h, 17.38, [[0.06, 0], [0.095, 0.08], [0.085, 0.17], [0.045, 0.23], [0.058, 0.28]], { round: 14 }); m.soft("cloth on the table", woven(LINEN, 0.05), 1.98, h, 17.5, 0.13, 0.035, 0.17, 0.3); }
  // --- Jars, a shelf, sacks, wood ---------------------------------------------------------------------------------------------
  const JAR = [[0.12, 0], [0.24, 0.20], [0.31, 0.48], [0.27, 0.78], [0.15, 0.94], [0.135, 1.00], [0.17, 1.05]] as const;
  for (const [k, z, s] of [[0, 15.05, 0.94], [1, 15.75, 1.08], [2, 16.45, 0.86]] as const) { m.turned("jar " + k, CLAY, -w + 0.40, 0, z, JAR.map(([r, h]) => [r * s, h * s] as const), { round: 18 }); m.turned("lid " + k, WOOD, -w + 0.40, 1.04 * s, z, [[0.17 * s, 0], [0.175 * s, 0.02], [0.03, 0.035], [0.028, 0.07], [0.001, 0.08]], { round: 12, fine: 1 }); }
  m.box("shelf", WOOD, -w + 0.17, 1.10, 18.0, 0.17, 0.035, 0.62, 0, { below: true }); for (const [k, z, s, t] of [[0, 17.55, 0.20, 0], [1, 17.85, 0.26, 1], [2, 18.12, 0.17, 0], [3, 18.40, 0.23, 1]] as const) m.turned("pot " + k, t ? GLAZED : CLAY, -w + 0.17, 1.135, z, [[0.30 * s, 0], [0.50 * s, 0.35 * s], [0.42 * s, 0.80 * s], [0.24 * s, 0.98 * s], [0.30 * s, 1.08 * s]], { round: 12, fine: 1 });
  for (const [k, x, z, s] of [[0, 2.42, 14.55, 1], [1, 1.95, 14.42, 0.86], [2, 2.45, 15.05, 0.78]] as const) m.turned("sack " + k, woven([0.46, 0.35, 0.215]), x, 0, z, [[0.16 * s, 0], [0.27 * s, 0.10 * s], [0.265 * s, 0.34 * s], [0.20 * s, 0.52 * s], [0.07 * s, 0.60 * s], [0.12 * s, 0.70 * s], [0.02, 0.69 * s]], { round: 12, squash: 0.85, turn: k * 1.3 });
  for (let k = 0; k < 13; k++) { const row = k < 5 ? 0 : k < 9 ? 1 : k < 12 ? 2 : 3, i = k - [0, 5, 9, 12][row], x = 1.72 + row * 0.075 + i * 0.155, y = 0.075 + row * 0.128; m.log("wood " + k, WOOD, [x, y, z1 - 0.06], [x + 0.02 * Math.sin(k * 5), y, z1 - 0.78 - 0.08 * Math.sin(k * 7)], 0.068 + 0.01 * Math.sin(k * 3), 0.062, 7); }
  m.turned("basket", of(WORN, UMBER, 1.6), -2.25, 0, 19.0, [[0.20, 0], [0.27, 0.14], [0.30, 0.30]], { round: 14, fine: 1 }); for (let k = 0; k < 5; k++) m.turned("coal " + k, CHAR, -2.25 + 0.12 * Math.sin(k * 2.4), 0.20 + 0.03 * k, 19.0 + 0.12 * Math.cos(k * 2.4), [[0.05, 0], [0.09, 0.05], [0.05, 0.10], [0.001, 0.11]], { round: 7, fine: 1, squash: 0.7, turn: k });
  // A pole under the vault, with pans, herbs and strings of onions.
  m.log("pole", WOOD, [-1.95, 2.72, 15.35], [2.05, 2.72, 15.35], 0.028); m.bunch("herbs 0", SAGE, -1.45, 2.70, 15.35, 0.50, 0.15); m.bunch("herbs 1", OCHRE, -1.08, 2.70, 15.37, 0.42, 0.12); m.onions("onions 0", -0.70, 2.70, 15.35, 9); m.onions("onions 1", -0.52, 2.70, 15.36, 7); m.bunch("herbs 2", SAGE, 1.72, 2.70, 15.35, 0.46, 0.14);
  for (const [k, x, q] of [[0, 0.78, 0.15], [1, 1.10, 0.12], [2, 1.38, 0.095]] as const) { m.dish("pan " + k, BRASS, x, 2.42 - q * 0.4, 15.34, q, 0.25, 0.035); m.log("pan hook " + k, IRON, [x, 2.42 + q * 0.6, 15.345], [x, 2.71, 15.35], 0.008, 0.006, 5); }
  m.lamp([w - 0.16, 1.88, 17.9], 0.55); m.lamp([-w + 0.16, 1.92, 15.4], 0.5); void last;
  const keep = keepIn({ free: [[-0.85, 12.4, 0.85, 14.6], [-w, z0, w, z1]], round: [[-w + 0.40, 15.05, 0.28], [-w + 0.40, 15.75, 0.30], [-w + 0.40, 16.45, 0.26], [2.2, 14.6, 0.42], [-2.25, 19.0, 0.28]], boxes: [[1.72, 16.5, 0.46, 1.25], [0, z1 - deep / 2, 1.45, deep / 2], [2.15, z1 - 0.4, 0.55, 0.42], [-1.75, 18.25, 0.17, 0.17]] });
  return { name: "hearth", beyond: [behind((x, y, z) => [x, y, z], 12.95, 1, 0.22)], surfaces, lamps, openings, floor: () => 0, solid: keep, gate: { x: 0, z: 14.6, yaw: Math.PI }, side: 512, eyes: [5.2, 4.8], burn: [0.36, 0.36], white: [0.90, 1.0, 1.22], probes: { from: [-2.6, 0.5, 13.4], to: [2.6, 2.6, 19.2], step: 0.75, up: 0.9 } };
}
