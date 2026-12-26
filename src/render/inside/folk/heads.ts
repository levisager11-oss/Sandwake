// What is worn on the head, and over the face: nobody's is ever seen. First a thin cloth over all of it, then what is wound or drawn over that, and before the
// eyes and the mouth a mask: leather with goggles, a plate of brass, smoked glass, a woven veil, or the green glass that only one person has.
import { noise } from "../../../world/noise";
import { bell, CHEST, clamp, ease, HEAD, mix, NECK, table } from "../../pilot/form";
import { BRASS, CORD, GAUZE, GLASS, GREEN, HEADCLOTH, LEATHER, OVER, PLATE, SASH, SNOUT, THIN, UNDER, WOOL, type Point, type Table } from "./sew";
import { carried, onShoulders, TAU } from "./robes";
import { WOUND_OF } from "./weave";

const PI = Math.PI;
/** The middle of the skull, half as wide, how high its crown is over that and its chin under it, how far it reaches forward and back, and where its middle is. */
export const MID = 1.668, WIDE = 0.080, HIGH = 0.106, LOW = 0.118, FRONT = 0.095, BACK = 0.104, Z = 0.004;
/** A place on the head, `off` away from it: seen from its middle at the angle `a` (0 in front, a quarter turn to the right) at height y. */
export function onHead(y: number, a: number, off: number, p: { x: number; y: number; z: number }): void {
  const h = y - MID, t = clamp(h > 0 ? h / HIGH : h / LOW, -1, 1), q = h > 0 ? Math.sqrt(Math.max(0, 1 - t ** 2.25)) : 1 - 0.26 * t * t, s = Math.sin(a), c = Math.cos(a), up = h > 0 ? t : 0;
  p.x = s * WIDE * q + s * off * (1 - up * 0.6); p.y = y + off * up; p.z = Z - c * (c > 0 ? FRONT : BACK) * q - c * off * (1 - up * 0.6);
}
const at = { x: 0, y: 0, z: 0 }, NECKS = [[1.40, 0.120], [1.44, 0.092], [1.48, 0.070], [1.52, 0.063], [1.56, 0.066]] as const, r1 = [0];

/** A thin cloth over head and neck. Hardly anything of it is seen, but where it is, it is cloth. */
export function under(t: Table): void {
  t.net([[10, 8], [7, 5]], THIN, HEADCLOTH, (u, v, p) => {
    const a = u * TAU, y = mix(MID + HIGH, 1.42, v ** 0.9), c = Math.cos(a); onHead(Math.max(1.55, y), a, 0.004 - 0.014 * bell((y - 1.667) / 0.075) * ease(0.0, 0.4, c), at); const n = ease(1.60, 1.53, y), r = table(NECKS, y, r1)[0]; p.x = mix(at.x, Math.sin(a) * r * 1.05, n); p.z = mix(at.z, 0.016 - c * r, n); p.y = y > 1.55 ? at.y : y;
    if (y > 1.55) p.a = HEAD; else if (y > 1.49) { p.a = NECK; p.b = HEAD; p.w = ease(1.49, 1.56, y) * 0.8; } else { p.a = NECK; p.b = CHEST; p.w = ease(1.50, 1.42, y); }
    p.u = a * 0.09; p.v = y; p.fu = u * 0.7; p.fv = v; p.deep = 0.004; p.shade = mix(1, 0.6, ease(1.62, 1.54, y));
  }, { closed: true, folds: "wound" });
}

/** One turn of the cloth round the head: how high its middle lies, so much higher in front and on the right, so broad and so thick, and so far out. */
type Turn = readonly [number, number, number, number, number, number];
const WINDS: Record<"high" | "low" | "slant", readonly Turn[]> = {
  high: [[1.712, 0.004, 0.006, 0.070, 0.026, 0.006], [1.742, 0.026, -0.026, 0.074, 0.032, 0.010], [1.752, 0.004, 0.030, 0.074, 0.031, 0.016], [1.788, 0.018, -0.010, 0.070, 0.028, 0.012]],
  low: [[1.708, 0.006, 0.010, 0.062, 0.022, 0.005], [1.732, 0.026, -0.022, 0.064, 0.026, 0.009], [1.758, 0.008, 0.016, 0.066, 0.025, 0.008]],
  slant: [[1.711, 0.010, -0.014, 0.068, 0.024, 0.005], [1.742, 0.000, 0.036, 0.078, 0.034, 0.011], [1.774, 0.024, 0.008, 0.074, 0.030, 0.010]],
};
/** On the outside of what is wound: as broad as the head and a little broader, and nearly flat above. */
function onTurban(y: number, a: number, off: number, p: { x: number; y: number; z: number }): void {
  if (y < 1.70) { onHead(y, a, off, p); return; } const k = Math.min(0.985, (y - 1.70) / 0.150), q = (1 - k ** 3) ** 0.42, s = Math.sin(a), c = Math.cos(a), up = k ** 3 * 0.6; onHead(1.70, a, 0, p); p.x = p.x * q + s * off * (1 - up); p.z = Z + (p.z - Z) * q - c * off * (1 - up); p.y = y + off * up;
}
/** A long cloth wound round the head, each turn across the one before. */
export function wound(t: Table, how: keyof typeof WINDS): void {
  WINDS[how].forEach(([y0, fore, right, broad, fat, off], k) => t.net([[20, 4], [9, 2]], THIN, HEADCLOTH, (u, v, p) => {
    const a = u * TAU, q = (v * 2 - 1) * 1.55, c = Math.cos(a), s = Math.sin(a), wave = 0.0045 * noise(a * 0.9 + k * 7, 2.5, 651), b = broad * (1 + 0.16 * noise(a * 0.7 + k * 5, 8.5, 652)), y = y0 + fore * c + right * s + wave + Math.sin(-q) * b / 2;
    onTurban(y, a, off + fat * Math.max(0, Math.cos(q)) ** 0.75 - 0.004, p); p.a = HEAD;
    p.u = a * 0.13; p.v = v * broad * 1.3; p.fu = u * 0.8 + k * 0.31; p.fv = (0.1 + k * 0.23 + v * broad * 1.25 / WOUND_OF[1]) % 1 + 0.001; if (v > 0) p.fv = 0.1 + k * 0.23 + v * broad * 1.25 / WOUND_OF[1];
    p.deep = 0.0085; p.shade = mix(0.35, 1, ease(0, 0.6, Math.cos(q))); p.wear = 0.25 * ease(0.7, 1, Math.cos(q));
  }, { closed: true, folds: "wound" }));
  // The crown: what is left of the cloth, laid over the top in slack folds.
  const [top, fore, right] = WINDS[how][WINDS[how].length - 1];
  t.net([[12, 3], [7, 2]], THIN, HEADCLOTH, (u, v, p) => { const a = u * TAU, r = 1 - v; const tilt = (fore * Math.cos(a) + right * Math.sin(a)) * r; onTurban(top + 0.008 + tilt, a, 0.018, at); p.x = at.x * r; p.z = Z + (at.z - Z) * r + 0.006 * v; p.y = top + 0.017 + tilt + 0.030 * Math.sin(v * PI / 2) + 0.006 * Math.sin(a * 2 + 1) * r; p.a = HEAD; p.u = p.x; p.v = p.z; p.fu = p.x * 1.1 + 0.3; p.fv = p.z * 3 + 0.4; p.deep = 0.009; p.shade = mix(0.7, 1, v); }, { closed: true, flip: true, folds: "wound" });
}

/** Wound loosely round the neck, up to the chin: rolls of cloth that lie on one another. `up`: how high it goes in front. */
export function cowl(t: Table, dye: number, up: number): void {
  t.net([[22, 8], [9, 4]], dye === OVER ? WOOL : THIN, dye, (u, v, p) => {
    const a = u * TAU, c = Math.cos(a), hi = mix(up, 1.585, (1 - c) / 2) + 0.006 * Math.sin(a * 2 + 1), lo = mix(1.395, 1.455, ((1 - c) / 2) ** 0.6) + 0.008 * Math.sin(a + 2), way = 2.4 * v + a / TAU + 0.12 * noise(a + 3, 1.5, 653), k = way - Math.floor(way), roll = Math.sin(PI * k ** 0.8) ** 0.6, body = Math.sin(PI * clamp(v * 0.9 + 0.06, 0, 1)) ** 0.55;
    const r = 0.070 + (c > 0 ? 0.030 * c : 0.014 * -c) + 0.046 * body + 0.018 * roll * body + 0.040 * v * (0.6 + 0.4 * c) + 0.006 * noise(a * 1.4 + 5, way * 3, 654); p.x = Math.sin(a) * r * 1.10; p.y = mix(hi, lo, v); p.z = 0.014 - c * r;
    if (v < 0.5) { p.a = NECK; p.b = HEAD; p.w = 0.8 * (1 - 2 * v) + 0.05; } else { p.a = NECK; p.b = CHEST; p.w = clamp((v - 0.5) * 2.2, 0, 1); }
    p.u = a * 0.15; p.v = way * 0.10; p.fu = u + 0.13; p.fv = 0.1 + v * 0.75 + 0.1 * u * 0; p.deep = 0.012; p.shade = (0.40 + 0.60 * roll) * mix(0.7, 1, ease(0, 0.2, v)) * mix(1, 0.75, ease(0.85, 1, v));
  }, { closed: true, folds: "wound" });
}
/** Drawn over the nose, just under the eyes, and falling from there: tight over the bridge of it, in slack folds under the chin, down over the breast. `long`: to where. */
export function veil(t: Table, dye: number, long: number, top = 1.650): void {
  t.net([[16, 10], [7, 5]], THIN, dye, (u, v, p) => {
    const fine = !t.form, a = mix(-1.75, 1.75, u), side = Math.abs(u * 2 - 1), w = fine ? Math.max(0, (v * 10 - 1) / 9) : v, fold = fine && v === 0, high = mix(top - 0.004, top - 0.018, side ** 1.5) + 0.014 * bell(a / 0.55) + 0.003 * Math.sin(a * 2.2 + 0.7), low = mix(long, 1.50, side ** 1.6), y = mix(high, low, w ** 0.95) - (fold ? 0.004 : 0);
    onHead(Math.max(1.565, y), a, 0.013 + 0.020 * bell(a / 0.40) * bell((y - 1.628) / 0.045) + 0.010 * bell(a / 0.8) * bell((y - 1.585) / 0.05) - (fold ? 0.008 : 0), at);
    // Under the chin it hangs free, a little before the neck, until it lies on what is round the shoulders.
    const free = ease(1.585, 1.50, y), front = Math.cos(a), z = Z - 0.128 * front - 0.045 * ease(1.52, 1.38, y) * front; p.x = mix(at.x, Math.sin(a) * mix(0.098, 0.118, ease(1.56, 1.40, y)), free); p.z = mix(at.z, z, free); p.y = y;
    if (y > 1.56) p.a = HEAD; else if (y > 1.46) { p.a = HEAD; p.b = NECK; p.w = ease(1.56, 1.47, y); } else { p.a = NECK; p.b = CHEST; p.w = ease(1.47, 1.36, y); }
    p.u = a * 0.12; p.v = w * 0.3; p.fu = 0.05 + u * 0.36; p.fv = 0.55 + w * 0.8 + 0.18 * side * side; p.deep = fold ? 0 : mix(0.005, 0.017, ease(1.62, 1.50, y)); p.edge = Math.min(w * 0.30, (1 - w) * 0.30); p.shade = (fold ? 0.5 : 1) * mix(1, 0.72, bell((y - 1.545) / 0.05) * front); p.wear = v < 0.2 ? 0.35 : 0.1;
  }, { folds: "wound", flip: false });
}
/** Dark gauze before the eyes, set back between what lies above and below. */
export function gauze(t: Table): void {
  t.net([[10, 3], [5, 1]], GAUZE, UNDER, (u, v, p) => { const a = mix(-1.35, 1.35, u), y = mix(1.704, 1.630, v); onHead(y, a, 0.0035 + 0.010 * bell(a / 0.20) * (0.3 + 0.7 * v) - 0.006 * bell((Math.abs(a) - 0.38) / 0.26), p); p.a = HEAD; p.u = a * 0.1; p.v = y; p.shade = mix(0.55, 1, ease(0.0, 0.6, v)); });
}

/** Something that falls from the head onto the shoulders. Down to the neck it follows a table (how far down: how far out at the side, in front, behind), from there on the shoulders carry it. Its opening before the face: a table of angles. */
interface Falls { dye: number; stuff: number; top: number; neck: number; on: number; long: (a: number) => number; open: readonly (readonly [number, number])[]; shape: readonly (readonly [number, number, number, number])[]; roll: number; deep: number; back: number; cols: number }
const o1 = [0], o3 = [0, 0, 0], low = { x: 0, y: 0, z: 0 };
function falls(t: Table, w: Falls): void {
  t.net([[w.cols, 12], [10, 6]], w.stuff, w.dye, (u, v, p) => {
    // (Its first and last columns are turned in: the edge is a thick, soft roll.)
    const n = t.form ? 10 : w.cols, i = Math.round(u * n), rim = !t.form && (i === 0 || i === n), q = t.form ? u : clamp((i - 1) / (n - 2), 0, 1), a0 = table(w.open, v, o1)[0], a = mix(a0, TAU - a0, q), c = Math.cos(a), s = Math.sin(a), edge = Math.min(q, 1 - q);
    const k = Math.min(1, v / w.on), [side, fore, back] = table(w.shape, k, o3), y = mix(w.top, w.neck, k ** 1.12); p.x = s * side; p.z = 0.004 - c * (c > 0 ? fore : back); p.y = y - w.back * bell((k - 0.28) / 0.45) * Math.max(0, -c);
    const lies = ease(w.on - 0.10, w.on + 0.10, v); if (lies > 0) { onShoulders(Math.max(0, (v - w.on) / (1 - w.on)) * w.long(a) * mix(0.50, 1, ease(-0.05, 0.75, Math.min(a, TAU - a) - a0)) + 0.02 * lies, a, mix(0.026, 0.014, v), low); p.x = mix(p.x, low.x, lies); p.y = mix(p.y, low.y, lies); p.z = mix(p.z, low.z, lies); }
    if (rim) { p.x *= 0.93; p.z += w.roll; p.y -= 0.012 * ease(0.25, 0, v); }
    if (lies > 0.95) carried(p); else if (k > 0.55) { p.a = HEAD; p.b = NECK; p.w = ease(0.55, 1, k) * 0.85; if (lies > 0.4) { p.a = NECK; p.b = CHEST; p.w = ease(0.4, 0.95, lies); } } else p.a = HEAD;
    p.u = a * 0.13; p.v = v * 0.5; p.fu = 0.04 + 0.92 * q; p.fv = 0.02 + v * 0.60; p.deep = rim ? 0 : w.deep * ease(0.06, 0.45, v) * mix(0.35, 1, ease(0, 0.14, edge)); p.edge = rim ? 0 : Math.min(edge * 0.8, (1 - v) * 0.5); p.shade = (rim ? 0.55 : 1) * (1 - 0.30 * bell((v - w.on) / 0.13)); p.wear = 0.55 * ease(0.06, 0, edge) + 0.2 * bell(v / 0.2);
  }, { folds: "cloak" });
}
/** A hood: from its peak over the forehead round the back, down onto the shoulders. `deep`: a wide one that hangs far forward and hides whoever is in it. Its opening is a pointed arch. */
export function hood(t: Table, dye: number, deep: boolean): void {
  falls(t, { dye, stuff: WOOL, top: deep ? 1.838 : 1.822, neck: 1.515, on: 0.72, long: (a) => 0.185 + 0.085 * Math.sin(a) ** 2 + 0.05 * Math.max(0, -Math.cos(a)) + 0.010 * Math.sin(5 * a + 1), roll: 0.014, deep: 0.022, back: deep ? 0.050 : 0.030, cols: 24,
    open: [[0, 0.0], [0.09, 0.015], [0.15, 0.36], [0.24, 0.60], [0.40, 0.78], [0.55, 0.78], [0.70, 0.60], [0.80, 0.28], [1, 0.30]],
    shape: deep ? [[0, 0, 0, 0], [0.05, 0.036, 0.080, 0.055], [0.12, 0.070, 0.140, 0.092], [0.22, 0.096, 0.160, 0.128], [0.38, 0.116, 0.168, 0.152], [0.58, 0.122, 0.168, 0.160], [0.80, 0.116, 0.150, 0.140], [1, 0.118, 0.128, 0.118]] : [[0, 0, 0, 0], [0.05, 0.034, 0.066, 0.050], [0.12, 0.066, 0.116, 0.086], [0.22, 0.090, 0.134, 0.120], [0.38, 0.109, 0.142, 0.142], [0.58, 0.112, 0.143, 0.146], [0.80, 0.106, 0.130, 0.126], [1, 0.110, 0.115, 0.110]] });
}
/** A square cloth laid over the head and held by two cords: it falls straight over ears and nape onto the shoulders. */
export function draped(t: Table): void {
  falls(t, { dye: HEADCLOTH, stuff: THIN, top: 1.798, neck: 1.520, on: 0.66, long: (a) => 0.175 + 0.045 * Math.sin(a) ** 2 + 0.13 * Math.max(0, -Math.cos(a)) + 0.030 * Math.cos(4 * a), roll: 0.008, deep: 0.024, back: 0, cols: 24,
    open: [[0, 0.05], [0.10, 0.62], [0.20, 0.86], [0.40, 0.98], [0.60, 0.90], [0.78, 0.66], [1, 0.50]],
    shape: [[0, 0, 0, 0], [0.07, 0.048, 0.056, 0.060], [0.15, 0.074, 0.088, 0.092], [0.25, 0.0865, 0.104, 0.110], [0.32, 0.0880, 0.106, 0.112], [0.42, 0.100, 0.116, 0.124], [0.70, 0.124, 0.130, 0.140], [1, 0.134, 0.130, 0.130]] });
  for (const k of [0, 1]) t.net([[14, 3], [8, 2]], CORD, SASH, (u, v, p) => { const a = u * TAU, b = v * TAU, r = 0.0085; onHead(1.716 + k * 0.015, a, 0.016 + Math.cos(b) * r, p); p.y += Math.sin(b) * r + 0.012 * Math.cos(a) - 0.010; p.a = HEAD; p.u = a * 0.09; p.v = b * r; p.shade = Math.sin(b) < 0 ? 0.6 : 1; p.wear = 0.4; }, { closed: true, flip: true });
}

// --- Before the face ---

const LENS = 0.0345, EYE = 1.668;
/** Goggles: two round glasses in brass, each in a cup of leather, or one broad glass; and their strap. `high`: whether something is wound over the strap behind. */
export function goggles(t: Table, one: boolean, strap: boolean, wide = 0.98): void {
  t.net([[12, 4], [6, 1]], LEATHER, SASH, (u, v, p) => { const a = mix(-1.32, 1.32, u) * wide, rim = v === 0 || v === 1, h = (one ? 0.036 : 0.033) - 0.010 * Math.abs(u * 2 - 1) ** 2, y = EYE + (v - 0.5) * -2 * h - 0.012 * bell(a / 0.35) * (v > 0.7 ? -1 : 0); onHead(y, a, rim ? 0.0045 : 0.0125, p); p.a = HEAD; p.u = a * 0.09 + 0.3; p.v = y; p.wear = rim ? 0 : 0.35; p.shade = rim ? 0.5 : 0.8; });
  if (strap) t.net([[14, 3], [6, 1]], LEATHER, SASH, (u, v, p) => { const a = mix(1.12, TAU - 1.12, u), k = Math.round(v * 3), w = t.form ? 1 - v * 2 : [1, 0.92, -0.92, -1][k], y = EYE + 0.004 + 0.020 * bell((a - PI) / 1.8) + w * 0.0125; onHead(y, a, t.form || k % 3 ? 0.0150 : 0.006, p); p.a = HEAD; p.u = a * 0.09 + 0.7; p.v = y; p.wear = k % 3 ? 0.55 : 0; });
  if (one) {
    const line = [[-0.006, 1.10, 0], [0.0145, 1.10, 1], [0.0185, 1.00, 1], [0.0165, 0.90, 0.6], [0.012, 0.88, 0]] as const, oval = (b: number, k: number, off: number, p: Point): void => { const a = round(Math.cos(b), 0.72) * wide * k, y = EYE + round(Math.sin(b), 0.80) * 0.0275 * k - 0.010 * bell(a / 0.30) * Math.max(0, -Math.sin(b)); onHead(y, a, off + 0.008, p); p.a = HEAD; };
    t.net([[22, 4], [9, 2]], BRASS, SASH, (u, v, p) => { const j = t.form ? Math.round(v * 2) * 2 : Math.round(v * 4); oval(u * TAU, line[j][1], line[j][0], p); p.wear = line[j][2]; p.u = u * 0.3; p.v = v * 0.02; p.shade = j === 4 ? 0.4 : 1; }, { closed: true, flip: true });
    t.net([[22, 3], [9, 1]], GLASS, UNDER, (u, v, p) => { oval(u * TAU, 0.92 * (1 - v), 0.0145 + 0.004 * (1 - (1 - v) ** 2), p); p.shade = mix(0.75, 1, v); p.u = p.x; p.v = p.y; }, { closed: true, flip: true }); return;
  }
  t.both(() => {
    // Each eye looks a little outwards.
    const turn = 0.24, cx = LENS, cz = Z - FRONT - 0.003, c = Math.cos(turn), s = Math.sin(turn), put = (a: number, r: number, h: number, p: Point): void => { const x = Math.cos(a) * r, y = Math.sin(a) * r; p.x = cx + x * c + s * h; p.y = EYE + y * 0.96; p.z = cz + x * s - c * h; p.a = HEAD; };
    const ring = [[0.0370, -0.012, 0.6, 0], [0.0335, 0.008, 0.9, 0.4], [0.0318, 0.0130, 1, 0.8], [0.0322, 0.0175, 1, 1], [0.0298, 0.0215, 1, 0.9], [0.0262, 0.0205, 1, 0.6], [0.0260, 0.015, 0.4, 0]] as const;
    t.net([[12, 6], [7, 2]], BRASS, SASH, (u, v, p) => { const [r, h, shade, wear] = ring[t.form ? [0, 3, 5][Math.round(v * 2)] : Math.round(v * 6)], a = u * TAU; put(a, r, h, p); p.shade = shade; p.wear = wear; p.u = a * r; p.v = h; }, { closed: true, flip: true });
    t.net([[12, 2], [7, 1]], GLASS, UNDER, (u, v, p) => { const a = u * TAU, r = 0.0264 * (1 - v); put(a, r, 0.0222 - 0.0052 * (1 - v) ** 2, p); p.shade = mix(0.7, 1, ease(0, 0.4, v)); p.u = p.x; p.v = p.y; }, { closed: true, flip: true });
  });
}
const round = (v: number, n: number): number => Math.sign(v) * Math.abs(v) ** n;
/** The lower half of a face, moulded in leather: sewn down the middle, with a small sieve of brass on either side to breathe through. */
export function snout(t: Table): void {
  t.net([[16, 9], [7, 4]], SNOUT, SASH, (u, v, p) => {
    const a = mix(-1.42, 1.42, u), side = Math.abs(u * 2 - 1), rim = !t.form && (v === 0 || v === 1 || side > 0.99), top = mix(1.652, 1.636, side ** 2) - 0.004 * bell(a / 0.2), low = mix(1.538, 1.575, side ** 1.5), y = mix(top, low, v);
    onHead(Math.max(1.552, y), a, (rim ? 0.003 : 0.0115) + 0.026 * bell(a / 0.42) * bell((y - 1.618) / 0.055) + 0.017 * bell(a / 0.80) * bell((y - 1.580) / 0.045) + 0.0025 * bell(a / 0.035), p); if (y < 1.552) p.y = y; p.a = HEAD;
    p.u = p.x; p.v = y - 1.6; p.wear = rim ? 0.7 : 0.35 * bell(a / 0.35) * bell((y - 1.62) / 0.05); p.shade = rim ? 0.6 : 1; p.edge = Math.min((1 - side) * 0.12, Math.min(v, 1 - v) * 0.10);
  });
  t.both(() => t.net([[9, 4], [5, 1]], BRASS, SASH, (u, v, p) => { const b = u * TAU, r = [0.0165, 0.0160, 0.0130, 0.0115, 0][t.form ? Math.round(v) * 4 : Math.round(v * 4)], h = [0.000, 0.0060, 0.0080, 0.0050, 0.0058][t.form ? Math.round(v) * 4 : Math.round(v * 4)]; onHead(1.590, 0.66, 0.018 + h, at); const c = Math.cos(0.66), s = Math.sin(0.66), x = Math.cos(b) * r; p.x = at.x + x * c; p.y = 1.590 + Math.sin(b) * r; p.z = at.z + x * s; p.a = HEAD; p.wear = v > 0.1 && v < 0.7 ? 1 : 0.1; p.shade = v > 0.7 ? 0.45 : 1; p.u = b * r; p.v = r; }, { closed: true, flip: true }));
}
/** A plate of beaten brass over the whole face: a low ridge down the middle, two narrow slits, small holes over mouth and cheeks (both are drawn, folk.glsl.ts), and a rolled rim. */
export function plate(t: Table): void {
  t.net([[18, 13], [8, 6]], PLATE, SASH, (u, v, p) => {
    const q = u * 2 - 1, k = 1 - v * 2, out = Math.max(Math.abs(q), Math.abs(k)), arch = Math.sqrt(Math.max(0, 1 - 0.42 * k * k)), a = q * (k < 0 ? mix(1.12, 0.62, k * k) : mix(1.12, 0.90, k * k)) * arch ** 0.3, y = mix(1.546, 1.762, 1 - v) - 0.020 * q * q * (k > 0 ? k : 0) + 0.016 * q * q * Math.max(0, -k), rim = !t.form && out > 0.99;
    onHead(Math.max(1.556, y), a, 0.020 + 0.016 * bell(a / 0.16) * bell((y - 1.640) / 0.075) + 0.008 * bell(a / 0.5) * bell((y - 1.585) / 0.05) - 0.007 * bell((Math.abs(a) - 0.40) / 0.30) * bell((y - 1.672) / 0.028) - (rim ? 0.011 : 0) + 0.003 * ease(0.80, 0.95, out), p); p.y = y; p.a = HEAD;
    p.u = p.x; p.v = y - EYE; p.edge = (1 - out) * 0.10; p.wear = rim ? 0.4 : 0.35 + 0.65 * bell(a / 0.10) * bell((y - 1.65) / 0.09) + 0.6 * ease(0.82, 0.95, out); p.shade = rim ? 0.5 : 1;
  });
}
/** One broad piece of smoked glass over eyes and nose, bent round the face, in a narrow frame. Or, for the traveller, green glass over all of the face. */
export function visor(t: Table, green: boolean): void {
  const y0 = green ? 1.652 : 1.672, high = green ? 0.104 : 0.040, wide = green ? 1.02 : 1.10, bulge = green ? 0.020 : 0.014, oval = (b: number, k: number, off: number, p: Point): void => {
    const c = Math.cos(b), s = Math.sin(b), a = round(c, green ? 0.86 : 0.66) * wide * k * (green && s < 0 ? 1 - 0.30 * s * s * k : 1), y = y0 + round(s, green ? 0.95 : 0.78) * high * k; onHead(clamp(y, 1.556, 1.755), a, off + bulge * (1 - k * k) + (green ? 0.012 : 0.014), p); p.y = y; p.a = HEAD;
  };
  t.net([[26, 5], [10, 2]], green ? GREEN : GLASS, UNDER, (u, v, p) => { oval(u * TAU, 0.97 * (1 - v) + 1e-4, 0.004, p); p.u = p.x; p.v = p.y - y0; p.edge = v * 0.1; p.shade = mix(0.8, 1, v); }, { closed: true, flip: true });
  const rim = [[1.12, -0.010, 0], [1.09, 0.006, 0.7], [1.03, 0.0095, 1], [0.965, 0.0070, 0.8], [0.955, 0.001, 0]] as const;
  t.net([[26, 4], [10, 2]], green ? LEATHER : BRASS, green ? UNDER : SASH, (u, v, p) => { const j = t.form ? Math.round(v * 2) * 2 : Math.round(v * 4), [k, off, wear] = rim[j]; oval(u * TAU, k, off, p); p.wear = wear * (green ? 0.5 : 1); p.u = u * 0.5; p.v = v * 0.02; p.shade = j === 0 ? 0.5 : j === 4 ? 0.4 : 1; }, { closed: true, flip: true });
}
