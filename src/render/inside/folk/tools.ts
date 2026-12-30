// What people have in their hands, laid as it lies in the right one: the tube of the grip runs through the fist, its thumb end is up (see `grip` in limbs.ts).
import { bell, mix } from "../../pilot/form";
import { noise } from "../../../world/noise";
import { SKIRT, SKIRT_COLS, SKIRT_ROWS, TOOL } from "./form";
import { CLAY, IRON, OVER, SASH, THIN, UNDER, WOOD, WOOL, type Table } from "./sew";
import { TAU } from "./robes";

/** Something turned: heights and how thick it is there. */
function turned(t: Table, stuff: number, dye: number, rows: readonly (readonly [number, number, number?])[], round: number, few: number, wear = 0.4): void {
  const n = rows.length - 1; t.net([[round, n], [few, Math.max(2, Math.ceil(n / 2))]], stuff, dye, (u, v, p) => { const a = u * TAU, [y, r, shade] = rows[Math.round(v * n)]; p.x = Math.cos(a) * r; p.y = y; p.z = Math.sin(a) * r; p.a = TOOL; p.u = a * Math.max(0.02, r); p.v = y; p.wear = wear; p.shade = shade ?? 1; }, { closed: true });
}
/** A jar for water, of clay: it stands on its foot at the zero, with a neck and a rim. */
export function jar(t: Table): void {
  turned(t, CLAY, SASH, [[0.330, 0.024, 0.15], [0.372, 0.036, 0.3], [0.392, 0.049, 1], [0.386, 0.055, 1], [0.372, 0.050, 0.9], [0.345, 0.041, 0.8], [0.315, 0.052, 0.9], [0.270, 0.098, 1], [0.205, 0.128, 1], [0.135, 0.125, 1], [0.070, 0.095, 0.95], [0.020, 0.062, 0.8], [0.0, 0.056, 0.6], [0.0, 0.001, 0.5]], 16, 8);
  // Two small ears.
  for (const s of [1, -1]) t.net([[7, 4], [4, 2]], CLAY, SASH, (u, v, p) => { const a = mix(-0.3, 2.9, u), b = v * TAU, r = 0.030 + 0.007 * Math.cos(b); p.x = s * (0.055 + Math.sin(a) * r * 1.1); p.y = 0.330 + Math.cos(a) * r; p.z = 0.010 * Math.sin(b); p.a = TOOL; p.u = u * 0.08; p.v = v * 0.03; p.wear = 0.4; }, { flip: s < 0 });
}
/** A long ladle of wood: held near its upper end, the bowl below. */
export function ladle(t: Table): void {
  turned(t, WOOD, SASH, [[0.115, 0.001], [0.115, 0.010], [0.090, 0.0115], [0.0, 0.0100], [-0.25, 0.0095], [-0.40, 0.011]], 6, 4);
  t.net([[9, 5], [5, 2]], WOOD, SASH, (u, v, p) => { const a = u * TAU, b = v * 2.7, r = 0.042 * Math.sin(Math.min(b, 1.75)) * (b > 1.75 ? 1 - (b - 1.75) : 1); p.x = Math.cos(a) * r; p.y = -0.445 - 0.028 * Math.cos(Math.min(b, 1.75)) * -1 * -1 + (b > 1.75 ? 0.008 : 0); p.z = Math.sin(a) * r - 0.030; p.a = TOOL; p.u = a * 0.02; p.v = b * 0.03; p.shade = b > 1.75 ? 0.5 : 1; p.wear = 0.6; }, { closed: true, flip: true });
}
/** An iron for the fire, with a hook. */
export function poker(t: Table): void {
  turned(t, IRON, SASH, [[0.105, 0.001], [0.105, 0.013], [0.090, 0.013], [0.085, 0.0075], [-0.10, 0.0070], [-0.62, 0.0060], [-0.66, 0.0045], [-0.70, 0.001]], 6, 4);
  t.net([[5, 5], [3, 2]], IRON, SASH, (u, v, p) => { const b = u * TAU, a = v * 2.2, r = 0.0055 * (1 - 0.6 * v); p.x = Math.cos(b) * r; p.y = -0.61 - Math.cos(a) * 0.028 + 0.028 + Math.sin(b) * r * 0.6; p.z = -Math.sin(a) * 0.034 - Math.sin(b) * r; p.a = TOOL; p.u = b * 0.01; p.v = a * 0.03; p.wear = 0.5; }, { closed: true });
}
/** A long iron with a crossbar at its end, to draw the slag from what is molten: held far up, its other end nearly two metres away. */
export function rake(t: Table): void {
  turned(t, IRON, SASH, [[0.95, 0.001], [0.95, 0.014], [0.90, 0.014], [0.0, 0.0125], [-1.10, 0.0120], [-1.88, 0.0115], [-1.90, 0.001]], 7, 4);
  t.net([[9, 5], [6, 3]], IRON, SASH, (u, v, p) => { const b = u * TAU, x = (v - 0.5) * 0.30, r = 0.013 * (v === 0 || v === 1 ? 0.05 : 1); p.x = x; p.y = -1.89 + Math.cos(b) * r * 1.6; p.z = Math.sin(b) * r; p.a = TOOL; p.u = b * 0.01; p.v = x; p.wear = 0.7; }, { closed: true, flip: true });
}
/** A smith's hammer: held at the end of its handle, the head beyond the thumb. */
export function hammer(t: Table): void {
  turned(t, WOOD, SASH, [[0.300, 0.001], [0.300, 0.012], [0.120, 0.0125], [0.0, 0.0145], [-0.085, 0.0155], [-0.095, 0.001]], 8, 5);
  t.net([[8, 7], [8, 4]], IRON, SASH, (u, v, p) => { const b = u * TAU + 0.3927, z = [-0.072, -0.072, -0.060, 0, 0.060, 0.072, 0.072][Math.round(v * 6)], r = [0.001, 0.024, 0.030, 0.029, 0.030, 0.024, 0.001][Math.round(v * 6)] * 1.05; p.x = Math.cos(b) * r; p.y = 0.265 + Math.sin(b) * r; p.z = z; p.a = TOOL; p.u = b * 0.03; p.v = z; p.wear = 0.8; }, { closed: true });
}
/** A needle, and the thread from it to the cloth. */
export function needle(t: Table): void {
  turned(t, IRON, SASH, [[0.052, 0.0003], [0.044, 0.0014], [-0.028, 0.0018], [-0.034, 0.0003]], 5, 4, 1);
}
/** The cloth that is mended: laid over the knees, on top of the robe and with it (so on a seat it hangs from the knees, on the floor it spreads); in the middle it is drawn up to the hands. */
export function mending(t: Table): void {
  t.net([[18, 12], [7, 6]], WOOL, UNDER, (u, v, p) => {
    const c = u * 2 - 1, s = mix(1.25, 4.9, v) + 0.12 * Math.sin(u * 9) - 0.25 * Math.abs(c) ** 3, up = bell((s - 2.0) / 1.0) * bell(c / 0.42), rim = Math.max(Math.abs(c), Math.abs(v * 2 - 1)) > 0.995; p.a = SKIRT; p.x = c * 2.75 + 0.2; if (p.x < 0) p.x += SKIRT_COLS; p.y = s;
    p.z = rim ? 0.010 : 0.020 + 0.055 * up + 0.010 * noise(u * 5, v * 6, 671); p.u = c * 0.42; p.v = v * 0.62; p.fu = (c * 2.75 + 0.2) / SKIRT_COLS; p.fv = s / (SKIRT_ROWS - 1); p.deep = 0.35 * 0.064; p.edge = Math.min(Math.min(u, 1 - u) * 0.84, Math.min(v, 1 - v) * 0.62); p.shade = rim ? 0.65 : 1; p.wear = rim ? 0.6 : 0.1;
  }, { folds: "skirt" });
}
export { THIN, OVER };
