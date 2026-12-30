// What the whale has swallowed in a hundred years, and what has become of it: two boats, the bow of a third, half an aircraft, a bell, a mast with the rest of its sail, crates and jars; sand has drifted against all of it, and salt has grown on it. It lies between the ribs on either side: down the middle there is room for whoever comes next.
import { clamp, mix, smooth, TAU, WOVEN, type P3, type Stuff, type Surface } from "../form";
import { kit, type Bar, type Kit } from "../iron/kit";
import { oldLamp, tipped } from "../left/kit";
import { boat, oar, type Hull } from "../sea/boats";
import { floorAt } from "./shape";

const PLANK: Stuff = { skin: 2, size: 1.7, tint: [0.300, 0.232, 0.170], shine: 0.07, rough: 1.2 }, DARK: Stuff = { ...PLANK, tint: [0.185, 0.136, 0.100] }, PALE: Stuff = { ...PLANK, size: 1.3, tint: [0.420, 0.330, 0.235] }, BLUE: Stuff = { ...PLANK, tint: [0.130, 0.190, 0.215] }, RUST: Stuff = { skin: 3, size: 0.6, tint: [0.175, 0.098, 0.062], shine: 0.10, rough: 1 };
/** Bronze gone green, and salt. (`size` is what the shader knows them by: render/inside/whale.glsl.ts.) */
export const BRONZE: Stuff = { skin: 1, size: 6.66, tint: [0.170, 0.260, 0.210], shine: 0.4, rough: 0.7 }, SALT: Stuff = { skin: 1, size: 4.74, tint: [0.640, 0.600, 0.545], shine: 0.35, rough: 1 };
const CLAY: Stuff = { skin: 1, size: 0.7, tint: [0.390, 0.245, 0.165], shine: 0.10, rough: 0.5 }, SOOTY: Stuff = { skin: 1, size: 0.6, tint: [0.045, 0.048, 0.042], shine: 0.10, rough: 0.6 }, HEMP: Stuff = { skin: WOVEN, size: 0, tint: [0.335, 0.255, 0.160], shine: 0, rough: 1 }, LINEN: Stuff = { skin: WOVEN, size: 0, tint: [0.560, 0.480, 0.365], shine: 0, rough: 1 }, SAIL: Stuff = { skin: WOVEN, size: 0, tint: [0.400, 0.235, 0.160], shine: 0, rough: 1 };

/** From a space of its own into the belly: turned about the three axes (first rolled over its length, then pitched, then turned round), and put down. */
export function laid(at: P3, turn: number, pitch = 0, roll = 0): (p: P3) => P3 {
  const [ct, st, cp, sp, cr, sr] = [Math.cos(turn), Math.sin(turn), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  return ([x, y, z]) => { const a = x * cr + y * sr, b = y * cr - x * sr, c = b * cp - z * sp, d = z * cp + b * sp; return [at[0] + a * ct + d * st, at[1] + c, at[2] - a * st + d * ct]; };
}
/** The two things of all that one can take along: where each lies, and from how near one gets hold of it (m). */
export const THINGS = { part: { at: [4.42, floorAt(4.42, -7.55) + 0.13, -7.55] as P3, reach: 1.25 }, load: { at: [-4.30, floorAt(-4.30, -3.35) + 0.30, -3.35] as P3, reach: 1.25 } } as const;

const LONGBOAT: Hull = { long: 7.6, wide: 2.25, deep: 0.92, rises: 0.95, seed: 3, planks: 8, lost: 2.4, thwarts: [0.28, 0.72] }, SKIFF: Hull = { long: 4.7, wide: 1.36, deep: 0.55, rises: 0.62, seed: 8, planks: 5, thwarts: [0.36, 0.66] }, BOW: Hull = { long: 8.2, wide: 2.3, deep: 1.05, rises: 1.35, seed: 6, planks: 7, lost: 2, thwarts: [] };
/** A boat out of its own timber: that of the last sea is newer. */
function hulk(k: Kit, name: string, h: Hull, put: (p: P3) => P3, out: Stuff, in_: Stuff): void { const from = k.surfaces.length; boat(k, name, h, put); for (const s of k.surfaces.slice(from)) s.stuff = / out /.test(s.name) ? out : / timbers| ribs/.test(s.name) ? DARK : in_; }
/** Salt that has grown: a handful of cubes, half in each other. */
function crystals(k: Kit, name: string, x: number, z: number, many: number, wide: number, high: number, y = floorAt(x, z)): void {
  const rows: P3[][] = []; for (let i = 0; i < many; i++) {
    const a = i * 2.4 + x, d = wide * Math.sqrt(i / many), h = high * (1 - 0.6 * i / many) * (0.7 + 0.5 * Math.abs(Math.sin(i * 3.7 + z))), put = laid([x + Math.sin(a) * d, y - h * 0.30, z + Math.cos(a) * d], a * 1.7, 0.30 * Math.sin(i * 2.1), 0.34 * Math.cos(i * 1.3 + z)), w = h * 0.52;
    const ring = (q: number, up: number): P3[] => [[-q, up, q], [q, up, q], [q, up, -q], [-q, up, -q], [-q, up, q]].map((p) => put(p as unknown as P3)); rows.push(ring(w, 0).map(() => put([0, 0, 0])), ring(w, 0), ring(w, h - 0.02), ring(w - 0.02, h), ring(0, h)); rows.push(rows[rows.length - 1]);
  }
  k.net(name, SALT, rows, (_, u, v) => [u * 1.1, v * many * 0.42], { spread: [0.8, many * 0.35] });
}
const crate = (k: Kit, name: string, x: number, z: number, hx: number, h: number, hz: number, turn: number, stuff = PLANK, up = 0, tip = 0): void => {
  // Boards with gaps between them, held by battens; it has sunk in, and leans.
  const put = laid([x, floorAt(x, z) - 0.06 + up, z], turn, tip, tip * 0.7), bars: Bar[] = [], frame: Bar[] = [], n = 3, w = h / n * 0.45; for (let i = 0; i < n; i++) { const y = (i + 0.5) * h / n; for (const [a, b] of [[[-hx, hz], [hx, hz]], [[hx, hz], [hx, -hz]], [[hx, -hz], [-hx, -hz]], [[-hx, -hz], [-hx, hz]]] as const) bars.push({ at: [put([a[0], y, a[1]]), put([b[0], y, b[1]])], r: 0.018, flat: w, sawn: true, up: put2(put, [0, 1, 0]) }); }
  for (let i = 0; i < 4; i++) { const q = -hx + (i + 0.5) * hx / 2; if (i === 2 && tip) continue; bars.push({ at: [put([q, h, -hz - 0.01]), put([q, h, hz + 0.01])], r: hx / 4 * 0.94, flat: 0.016, sawn: true, up: put2(put, [0, 1, 0]) }); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) frame.push({ at: [put([a * (hx + 0.022), 0, b * (hz + 0.022) * 0.94]), put([a * (hx + 0.022), h, b * (hz + 0.022) * 0.94])], r: 0.035, flat: 0.016, sawn: true, up: put2(put, [1, 0, 0]) });
  k.bars(name, stuff, bars, 4, { spread: [0.5, 5] }); k.bars(name + " battens", DARK, frame, 4, { spread: [0.3, 1.6] });
};
const put2 = (put: (p: P3) => P3, d: P3): P3 => { const a = put([0, 0, 0]), b = put(d); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };
/** Something turned on a wheel, lying or leaning as it was left. */
const turned = (k: Kit, name: string, stuff: Stuff, put: (p: P3) => P3, outline: readonly (readonly [number, number])[], round = 16): void => { k.net(name, stuff, outline.map(([r, y]) => Array.from({ length: round + 1 }, (_, i) => { const a = TAU * i / round; return put([Math.sin(a) * r, y, Math.cos(a) * r]); })), (_, u, v) => [u * 2.6, v * 1.2]); };

/** All of it, a piece with each step: somebody is flying meanwhile. */
export function* finds(): Generator<undefined, Surface[]> {
  const k = kit();
  yield;
  // --- On the left: a long boat on its side, open to the nave, its keel against the ribs; a third of its planks are gone -----------------------------------
  hulk(k, "long boat", LONGBOAT, laid([-5.75, 0.24, -6.0], 0.10, 0.04, 0.70), PLANK, DARK); yield;
  oar(k, "oar", laid([-4.55, 0.42, -8.2], 1.25, 0, 0.30)); for (const s of k.surfaces.slice(-2)) s.stuff = PALE;
  yield;
  // --- On the right, where the light falls: the bell of a harbour, on its side, half sunk in -----------------------------------------------------------------
  { const put = laid([5.15, -0.16, -1.75], -2.15, -0.62, 0.12), O = [[0.94, 0], [0.985, 0.03], [0.975, 0.09], [0.915, 0.20], [0.895, 0.235], [0.905, 0.255], [0.850, 0.36], [0.790, 0.55], [0.735, 0.80], [0.690, 1.05], [0.655, 1.28], [0.672, 1.295], [0.672, 1.325], [0.645, 1.34], [0.615, 1.47], [0.540, 1.62], [0.400, 1.73], [0.190, 1.785], [0.001, 1.80]] as const, I = [[0.001, 1.64], [0.40, 1.60], [0.55, 1.40], [0.62, 1.05], [0.69, 0.66], [0.78, 0.32], [0.88, 0.10], [0.94, 0]] as const;
    turned(k, "bell", BRONZE, put, O, 32); turned(k, "bell inside", SOOTY, put, I, 28); k.surfaces[k.surfaces.length - 2].lay = (_, u, v) => [u * 5.6, v * 1.9]; k.bars("bell crown", BRONZE, [{ at: [[-0.17, 1.74, 0], [-0.20, 1.92, 0], [-0.08, 2.03, 0], [0.08, 2.03, 0], [0.20, 1.92, 0], [0.17, 1.74, 0]].map((p) => put(p as unknown as P3)), r: 0.05 }], 6); k.bars("clapper", RUST, [{ at: [[0.02, 0.95, 0.10], [0.05, 0.30, 0.44], [0.06, 0.02, 0.62]].map((p) => put(p as unknown as P3)), r: [0.030, 0.035, 0.095] }], 7);
    crystals(k, "salt by the bell", 4.15, -0.55, 7, 0.34, 0.26); crystals(k, "salt on the bell", 5.35, -0.75, 6, 0.38, 0.30); }
  yield;
  // --- Behind it half an aircraft: the hoops of its hull, one wing thrown up against the ribs, what is left of its cloth ------------------------------------------
  { const put = laid([5.25, 0.40, -8.5], 0.16, -0.05, -0.18), hoops: Bar[] = [], R = (z: number): number => 0.56 * Math.sqrt(Math.max(0.05, 1 - (z / 2.9) ** 2)) + 0.10; for (const [i, z] of [-2.3, -1.6, -0.85, 0, 0.9, 1.75].entries()) { const r = R(z), gone = i === 1 ? 0.62 : i === 4 ? 0.80 : 1; hoops.push({ at: Array.from({ length: 11 }, (_, j) => { const a = -0.7 + TAU * gone * j / 10; return put([Math.sin(a) * r, r + 0.05 - Math.cos(a) * r * 1.12, z]); }), r: 0.022 }); }
    const rails: Bar[] = [[0.6, 1], [2.0, 1], [-0.6, 0.8], [-2.1, 1], [3.14, 0.7]].map(([a, l]) => ({ at: Array.from({ length: 6 }, (_, j) => { const z = mix(-2.7, mix(-2.7, 2.3, l), j / 5), r = R(z); return put([Math.sin(a) * r, r + 0.05 - Math.cos(a) * r * 1.12, z]); }), r: 0.026 })); k.bars("hull hoops", PALE, hoops, 5, { spread: [0.3, 9] }); k.bars("hull rails", DARK, rails, 6, { spread: [0.3, 9] });
    const cloth = (name: string, a0: number, a1: number, z0: number, z1: number, torn: number): void => { k.add(name, LINEN, 6, 5, (u, v) => { const z = mix(z0, z1, v), r = R(z) + 0.012, a = mix(a0, mix(a0, a1, 0.62 + 0.24 * Math.sin(v * torn + a0) + 0.14 * Math.sin(v * torn * 2.7)), u); return put([Math.sin(a) * r, r + 0.05 - Math.cos(a) * r * 1.12 - 0.04 * Math.sin(Math.PI * v) * u, z]); }, (_, u, v) => [u * 1.1, v * (z1 - z0)]); }; for (const [i, a0, a1, z0, z1, torn] of [[0, 1.0, 2.5, -2.3, -1.6, 5], [1, 0.8, 1.9, -1.6, -0.85, 7], [2, -2.3, -0.9, -0.85, 0, 6], [3, 2.1, 3.5, 0, 0.9, 8], [4, -2.6, -1.3, 0.9, 1.75, 5]] as const) cloth("hull cloth " + i, a0, a1, z0, z1, torn);
    yield;
    // The wing: an arm, a wrist, and from there long fingers, as a bat has them; between them cloth, most of it in rags.
    const root: P3 = [5.0, 0.95, -7.9], elbow: P3 = [5.45, 2.75, -7.1], wrist: P3 = [5.75, 4.35, -8.6], tips: P3[] = [[5.05, 6.55, -9.6], [5.75, 5.15, -11.9], [6.15, 3.05, -12.6], [6.05, 1.25, -11.9]], bow = (a: P3, b: P3, out: number): P3[] => Array.from({ length: 7 }, (_, j) => { const t = j / 6, w = out * Math.sin(Math.PI * t); return [mix(a[0], b[0], t) - w * 0.35, mix(a[1], b[1], t) + w, mix(a[2], b[2], t)]; });
    k.bars("wing arm", DARK, [{ at: [root, [5.2, 1.9, -7.35], elbow], r: [0.060, 0.050, 0.055] }, { at: [elbow, [5.65, 3.6, -7.75], wrist], r: [0.050, 0.040, 0.050] }], 7, { spread: [0.5, 5] }); const fingers = tips.map((t, i) => bow(wrist, t, [0.10, 0.34, 0.30, 0.16][i])); k.bars("wing fingers", PALE, fingers.map((at) => ({ at, r: [0.030, 0.026, 0.023, 0.020, 0.017, 0.013, 0.009] })), 6, { spread: [0.3, 9] });
    const on = (i: number, t: number): P3 => { const f = fingers[i], q = clamp(t, 0, 1) * 6, j = Math.min(5, Math.floor(q)); return [0, 1, 2].map((c) => mix(f[j][c], f[j + 1][c], q - j)) as unknown as P3; }; for (let i = 0; i < 3; i++) k.add("wing cloth " + i, LINEN, 7, 9, (u, v) => { const most = [0.97, 0.80, 0.92][i], ragged = most - [0.10, 0.34, 0.16][i] * Math.abs(Math.sin(u * (5 + 3 * i) + i * 1.7)) - 0.05 * Math.abs(Math.sin(u * 17 + i)), t = 0.02 + v * ragged, a = on(i, t), b = on(i + 1, t), sag = 0.16 * Math.sin(Math.PI * u) * t; return [mix(a[0], b[0], u) - sag, mix(a[1], b[1], u) - sag * 0.6, mix(a[2], b[2], u)]; }, (_, u, v) => [u * 1.9 + i * 2, v * 3.2]);
    k.bars("rigging", RUST, [{ at: [root, [5.35, 2.4, -9.6], on(2, 0.96)], r: 0.006 }, { at: [elbow, on(0, 0.5)], r: 0.005 }], 4, { spread: [0.1, 6] }); }
  yield;
  // --- Before one's eyes on the left: what was somebody's load ---------------------------------------------------------------------------------------------------
  crate(k, "crate 0", -5.35, 5.2, 0.52, 0.72, 0.44, 0.25); crate(k, "crate 1", -5.75, 6.75, 0.60, 0.66, 0.42, -0.35, DARK, 0, 0.10); crate(k, "crate 2", -5.5, 5.35, 0.36, 0.48, 0.32, 0.75, PALE, 0.72); crate(k, "crate 3", -4.75, 7.75, 0.40, 0.46, 0.40, 0.6, BLUE, -0.10, -0.16);
  yield;
  { const B = [[0.001, 0.02], [0.27, 0.02], [0.285, 0.0], [0.335, 0.20], [0.355, 0.44], [0.335, 0.68], [0.285, 0.88], [0.265, 0.88], [0.26, 0.84], [0.001, 0.84]] as const, bands = (put: (p: P3) => P3, n: number): void => { k.bars("hoops of cask " + n, RUST, [0.13, 0.31, 0.57, 0.75].map((y) => { const r = 0.340 + 0.018 * (1 - ((y - 0.44) / 0.31) ** 2); return { at: Array.from({ length: 12 }, (_, i) => { const a = TAU * i / 11; return put([Math.sin(a) * r, y, Math.cos(a) * r]); }), r: 0.006, flat: 0.024, up: put2(put, [0, 1, 0]), shut: true }; }), 4, { spread: [0.1, 8] }); };
    for (const [n, put] of [laid([-6.05, 0.62, 8.35], 0.4, 0.06, -0.05), laid([-4.95, 0.36, 3.95], 1.1, 1.50, 0.06)].entries()) { turned(k, "cask " + n, n ? DARK : PLANK, put, B, 16); k.surfaces[k.surfaces.length - 1].lay = (_, u, v) => [v * 1.6, u * 2.2]; bands(put, n); }
    const J = [[0.001, 0], [0.05, 0.01], [0.12, 0.12], [0.20, 0.34], [0.225, 0.52], [0.19, 0.68], [0.09, 0.78], [0.075, 0.90], [0.10, 0.94], [0.085, 0.945], [0.06, 0.90], [0.05, 0.7], [0.001, 0.69]] as const; for (const [n, put] of [laid([-5.0, 0.06, 9.0], 0.3, 0.55, 0.2), laid([-5.55, 0.22, 9.45], 1.9, 1.32, 0.0), laid([4.55, 0.10, 11.3], 0.7, 1.25, 0.3)].entries()) turned(k, "jar " + n, CLAY, put, J, 11); }
  yield;
  { // A net over it, with its floats.
    const h = (x: number, z: number): number => { const f = floorAt(x, z), d = Math.max(0, 1 - Math.max(Math.abs(x + 5.75) / 0.66, Math.abs(z - 6.75) / 0.50)); return f + 0.05 + 0.62 * smooth(0, 0.22, d); }, lines: Bar[] = []; for (let i = 0; i <= 6; i++) lines.push({ at: Array.from({ length: 9 }, (_, j) => { const x = -6.6 + 1.95 * j / 8 + 0.05 * Math.sin(i * 3 + j), z = 6.15 + 1.35 * i / 6 + 0.09 * Math.sin(j * 1.9 + i); return [x, h(x, z), z]; }), r: 0.007 }); for (let j = 0; j <= 8; j++) lines.push({ at: Array.from({ length: 8 }, (_, i) => { const x = -6.6 + 1.95 * j / 8 + 0.07 * Math.sin(i * 2.3 + j), z = 6.15 + 1.35 * i / 7 + 0.05 * Math.sin(j * 1.9 + i * 2); return [x, h(x, z), z]; }), r: 0.007 }); k.bars("net", HEMP, lines, 3, { spread: [0.2, 14] });
    for (let i = 0; i < 5; i++) { const x = -4.66 - 0.10 * Math.sin(i * 2), z = 6.2 + 0.30 * i; turned(k, "float " + i, PALE, laid([x, h(x, z) - 0.02, z], i, 1.4), [[0.001, 0], [0.05, 0.015], [0.065, 0.06], [0.05, 0.105], [0.001, 0.12]], 9); } }
  yield;
  // --- Across from it a small boat stands upright between two ribs, like a saint's niche in a wall -----------------------------------------------------------------
  hulk(k, "skiff", SKIFF, laid([6.05, 2.20, 6.0], -Math.PI / 2 - 0.10, -1.30, 0.05), BLUE, PLANK);
  oar(k, "oar of the skiff", laid([5.55, 1.05, 7.75], -0.25, 0, -1.26)); for (const s of k.surfaces.slice(-2)) s.stuff = PALE;
  yield;
  // --- Far back on the right a mast, with its yard and the rest of a sail -------------------------------------------------------------------------------------------
  { const a: P3 = [4.75, 0.05, -11.9], b: P3 = [4.95, 7.1, -17.2], at = (t: number): P3 => [0, 1, 2].map((q) => mix(a[q], b[q], t)) as unknown as P3, y0: P3 = [3.85, 4.05, -13.1], y1: P3 = [5.25, 5.6, -17.3]; k.bars("mast", DARK, [{ at: [at(-0.02), at(0.33), at(0.66), at(1)], r: [0.135, 0.125, 0.105, 0.080] }], 10, { spread: [0.9, 8] }); k.bars("yard", PALE, [{ at: [y0, [4.2, 4.95, -15.2], y1], r: [0.045, 0.065, 0.040] }], 8, { spread: [0.4, 4.6] });
    k.add("sail rag", SAIL, 20, 9, (u, v) => { const long = (1.55 + 0.85 * Math.sin(u * 2.6 + 0.5) - 0.8 * Math.abs(Math.sin(u * 7.5)) ** 3) * (1 - v), f = 0.10 * Math.sin(u * 23 + v * 2) * (1.2 - 0.6 * v); return [mix(y0[0], y1[0], u) - f, mix(y0[1], y1[1], u) - 0.05 - long - 0.10 * Math.sin(Math.PI * ((u * 5) % 1)) * v, mix(y0[2], y1[2], u) + f * 0.4]; }, (_, u, v) => [u * 4.6, v * 2.2], 0.5); k.bars("shroud", HEMP, [{ at: [at(0.98), [4.4, 3.0, -17.3], [4.0, floorAt(4.0, -17.8), -17.8]], r: 0.012 }, { at: [at(0.6), [4.9, 2.3, -13.2], [5.0, floorAt(5, -12.3), -12.3]], r: 0.012 }], 5, { spread: [0.1, 9] }); }
  yield;
  // --- And before the rose, black against its light, the bow of a ship that has gone down in the sand --------------------------------------------------------------
  hulk(k, "bow", BOW, laid([-2.35, -1.35, -15.9], 0.30, 0.66, -0.16), DARK, DARK);
  yield;
  // --- Near the throat an anchor, as high as a man, and its chain; a helm that leans on a rib; a lamp somebody has put down ------------------------------------------------
  { const put = laid([5.1, 0.10, 12.4], 0.5, 0.42, -0.30); k.bars("anchor", RUST, [{ at: [put([0, -0.1, 0]), put([0, 1.0, 0]), put([0, 2.05, 0])], r: [0.085, 0.070, 0.055] }, { at: Array.from({ length: 9 }, (_, j) => { const w = mix(-1.05, 1.05, j / 8); return put([Math.sin(w) * 0.88, 0.80 - Math.cos(w) * 0.88, 0]); }), r: [0.030, 0.050, 0.062, 0.070, 0.080, 0.070, 0.062, 0.050, 0.030] }, { at: Array.from({ length: 11 }, (_, j) => { const w = TAU * j / 10; return put([Math.sin(w) * 0.17, 2.24 - Math.cos(w) * 0.17, 0]); }), r: 0.028, shut: true }], 8, { spread: [0.5, 7] }); k.bars("anchor stock", DARK, [{ at: [put([0, 1.88, -0.95]), put([0, 1.88, 0]), put([0, 1.88, 0.95])], r: [0.050, 0.085, 0.050], flat: 0.07 }], 8, { spread: [0.4, 2] });
    for (const e of [-1, 1]) k.bars("fluke " + e, RUST, [{ at: [put([e * 0.52, 0.12, 0]), put([e * 0.73, 0.32, 0]), put([e * 0.86, 0.58, 0])], r: [0.05, 0.20, 0.02], flat: 0.02, up: put2(put, [-e * 0.8, 0.5, 0]) }], 8); const links: Bar[] = []; for (let i = 0; i < 11; i++) { const t = i / 10, x = mix(4.6, 3.75, t) + 0.25 * Math.sin(t * 7), z = mix(13.6, 15.7, t), y = floorAt(x, z) + 0.035, q = laid([x, y, z], -0.55 + 0.3 * Math.sin(t * 7), 0, i % 2 ? 1.2 : 0.2); links.push({ at: Array.from({ length: 8 }, (_, j) => { const w = TAU * j / 7; return q([Math.sin(w) * 0.065, 0, Math.cos(w) * 0.135]); }), r: 0.020, shut: true }); } k.bars("anchor chain", RUST, links, 4, { spread: [0.2, 9] }); }
  { const put = laid([-5.35, 0.72, 1.95], 1.32, -0.34, 0.2); k.bars("helm", DARK, [{ at: Array.from({ length: 25 }, (_, j) => { const w = TAU * j / 24; return put([Math.sin(w) * 0.56, Math.cos(w) * 0.56, 0]); }), r: 0.050, flat: 0.036, shut: true, up: put2(put, [0, 0, 1]) }], 8, { spread: [0.35, 3.6] }); k.bars("spokes of the helm", PLANK, Array.from({ length: 8 }, (_, i) => { const w = TAU * i / 8, r = i === 3 ? 0.56 : 0.80; return { at: [0.05, 0.30, 0.56, 0.63, 0.72, r].map((q) => put([Math.sin(w) * q, Math.cos(w) * q, 0])), r: [0.022, 0.026, 0.018, 0.018, 0.025, 0.014] }; }), 6, { spread: [0.3, 6] }); turned(k, "hub of the helm", BRONZE, (p) => put([p[0], p[2], p[1] - 0.06]), [[0.001, 0], [0.09, 0.0], [0.11, 0.03], [0.11, 0.09], [0.07, 0.12], [0.001, 0.13]], 14); }
  k.surfaces.push(...tipped(oldLamp(BRONZE), [-4.55, floorAt(-4.55, 2.65) + 0.02, 2.65], 0.6, 0.35, 0.8)); yield;
  // Salt where the wet has stood longest.
  for (const [i, x, z, n, w, h] of [[0, -4.55, 0.55, 8, 0.45, 0.34], [1, 5.9, 9.3, 8, 0.50, 0.42], [2, -5.6, -11.2, 9, 0.60, 0.46], [3, 1.6, -18.0, 8, 0.55, 0.40], [4, -5.35, 12.3, 7, 0.45, 0.34]] as const) crystals(k, "salt " + i, x, z, n, w, h);
  return k.surfaces;
}

/** What of it one cannot walk through: upright walls round (x, z, how far) and four-cornered places (x, z, half their size, how they are turned). The four-cornered ones reach to the skin behind, so nobody gets behind them. */
const ROUND: readonly (readonly [number, number, number])[] = [[4.15, -0.55, 0.42], [5.2, -1.6, 1.15], [-4.85, 3.95, 0.55], [5.1, 12.4, 0.85], [-4.55, 0.55, 0.55], [-5.45, 1.95, 0.80], [-4.55, 2.65, 0.12], [5.9, 9.3, 0.7], [1.6, -18.0, 0.7], [4.55, 11.3, 0.45], [4.75, -11.95, 0.30], [4.0, -17.8, 0.12]];
const BOXES: readonly (readonly [number, number, number, number, number])[] = [[-5.85, -6.0, 1.55, 3.95, 0.10], [5.55, -8.7, 1.15, 2.75, 0.12], [6.4, -11.2, 1.2, 1.4, 0], [-5.75, 6.6, 1.35, 2.05, 0], [-5.7, 9.1, 1.0, 0.8, 0], [6.35, 6.1, 0.95, 1.9, 0], [-5.6, -11.2, 0.75, 0.75, 0], [-5.5, 12.3, 0.7, 0.6, 0], [5.3, -14.6, 0.85, 2.8, 0], [-3.55, -17.9, 1.5, 1.75, 0.20]];
export function stands(at: { x: number; z: number }, B = 0.3): void {
  for (const [x, z, r] of ROUND) { const dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6; if (d < r + B) { at.x = x + dx / d * (r + B); at.z = z + dz / d * (r + B); } }
  for (const [x, z, hx, hz, turn] of BOXES) { const c = Math.cos(turn), s = Math.sin(turn), dx = at.x - x, dz = at.z - z; let p = c * dx - s * dz, q = s * dx + c * dz; const w = hx + B, d = hz + B; if (Math.abs(p) >= w || Math.abs(q) >= d) continue; const inward = x > 0 ? w + p : w - p; /* (Towards the nave, or past one of its ends: never towards the wall.) */ if (d - Math.abs(q) < inward) q = Math.sign(q || 1) * d; else p = x > 0 ? -w : w; at.x = x + c * p + s * q; at.z = z - s * p + c * q; }
}
