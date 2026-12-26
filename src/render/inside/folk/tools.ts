// What people have in their hands, laid as it lies in the right one: the tube of the grip runs through the fist, its thumb end is up (see `grip` in limbs.ts).
import { bell, ease, mix } from "../../pilot/form";
import { noise } from "../../../world/noise";
import { LAP, TOOL } from "./form";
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
/** A needle, and the thread from it to the cloth. */
export function needle(t: Table): void {
  turned(t, IRON, SASH, [[0.052, 0.0003], [0.044, 0.0014], [-0.028, 0.0018], [-0.034, 0.0003]], 5, 4, 1);
}
/** The cloth that is mended: it lies over the knees, one corner is drawn up to the hands. Laid on the joint of the hips, where they are when somebody sits (limbs.ts puts it there). */
export function mending(t: Table): void {
  t.net([[16, 13], [7, 6]], WOOL, UNDER, (u, v, p) => {
    const x = (u - 0.5) * 0.86, s = v * 0.92, knee = bell((Math.abs(x) - 0.15) / 0.17), up = 0.085 * bell((s - 0.13) / 0.20) * bell(x / 0.17), over = Math.max(0, s - 0.44), aside = Math.max(0, Math.abs(x) - 0.27);
    p.x = x * (1 - 0.18 * ease(0.2, 0.43, Math.abs(x))); p.y = 0.030 + 0.040 * knee + up - 0.9 * over - 1.3 * aside * ease(0, 0.12, aside) - 0.045 * bell(x / 0.12) * ease(0.1, 0.4, s) + 0.012 * noise(x * 11, s * 9, 671); p.z = -0.02 - Math.min(s, 0.44) - 0.10 * over ** 1.4 - 0.05 * ease(0, 0.1, over); p.a = LAP;
    p.u = x; p.v = s; p.fu = u * 0.9; p.fv = v * 0.9; p.deep = 0.022; p.edge = Math.min(Math.min(u, 1 - u) * 0.86, Math.min(v, 1 - v) * 0.92); p.shade = 1 - 0.3 * bell(x / 0.1) * ease(0.1, 0.4, s);
  }, { folds: "cloak", flip: false });
}
export { THIN, OVER };
