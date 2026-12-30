// The coat: long, of waxed cloth that was once dark and is now the colour of what it has been through. Two rows of buttons, a
// wide collar, a belt that draws it together, skirts down to the calves with a slit behind.
import { noise } from "../../world/noise";
import { ALONG, ARM, BELLY, CHEST, clamp, COLLAR, COLS, CUFF, ease, ELBOW, FORE, FOREARM, bell, mix, NECK, OUT, PELVIS, ROWS, SHOULDER, SHOULDERS, SKIRT, table, UPPER } from "./form";
import { BRASS, COAT, HORN, LEATHER, type Cut, type Point } from "./cut";

const PI = Math.PI, TAU = 2 * PI;
/** Height; half as wide; how far it reaches before its middle and behind it; where that middle is. */
const TRUNK = [
  [0.97, 0.168, 0.126, 0.138, 0.004], [1.03, 0.158, 0.118, 0.122, 0.006], [1.075, 0.153, 0.112, 0.114, 0.008], [1.12, 0.170, 0.130, 0.128, 0.010], [1.20, 0.184, 0.142, 0.140, 0.012], [1.30, 0.196, 0.150, 0.152, 0.014],
  [1.37, 0.192, 0.143, 0.154, 0.018], [1.42, 0.177, 0.122, 0.144, 0.020], [1.455, 0.150, 0.100, 0.126, 0.022], [1.485, 0.110, 0.084, 0.104, 0.022], [1.515, 0.076, 0.068, 0.078, 0.020],
] as const;
/** The angle 0 lies in front, a quarter turn on is the right side, a half the back. */
const row = [0, 0, 0, 0], round = (v: number, n: number): number => Math.sign(v) * Math.abs(v) ** n;
/** Folds of the upper part: drawn together over the belt, pulled from the armpits, hollow between the shoulder blades. */
function crumple(y: number, a: number): number {
  const over = bell((y - 1.115) / 0.075), pleats = over * (0.0095 * noise(a * 4.4 + 40, y * 5, 511) + 0.004 * noise(a * 11 + 9, y * 9, 512));
  const side = Math.abs(Math.sin(a)), pull = 0.0095 * noise(a * 2.2 + 7, y * 14 + 2.5 * side, 513) * ease(1.12, 1.22, y) * (1 - ease(1.38, 1.46, y));
  return over * 0.006 + pleats + pull - 0.010 * bell((a - PI) / 0.5) * bell((y - 1.27) / 0.16);
}
/** A place on the outside of the coat above the hips, `off` metres away from it. */
export function onTrunk(y: number, a: number, off: number, p: Point | number[]): void {
  table(TRUNK, y, row);
  const [w, f, b, mid] = row, s = Math.sin(a), c = Math.cos(a), sx = round(s, 0.86), sz = round(c, 0.86), more = off + crumple(y, a);
  const x = sx * w + s * more, z = mid - sz * (c > 0 ? f : b) - c * more;
  if (Array.isArray(p)) { p[0] = x; p[1] = y; p[2] = z; } else { p.x = x; p.y = y; p.z = z; }
}
/** On which joints the trunk hangs, from the hips up to the neck. */
export function hang(p: Point): void {
  const y = p.y;
  if (y < 1.02) { p.a = PELVIS; p.b = BELLY; p.w = 0; } else if (y < 1.13) { p.a = PELVIS; p.b = BELLY; p.w = ease(1.0, 1.13, y); } else if (y < 1.27) { p.a = BELLY; p.b = CHEST; p.w = ease(1.13, 1.27, y); }
  else {
    const out = ease(0.07, 0.19, Math.abs(p.x)) * ease(1.27, 1.40, y), up = ease(1.47, 1.53, y);
    p.a = CHEST; p.b = up > out ? NECK : COLLAR; p.w = up > out ? 0.8 * up : 0.85 * out;
  }
}
/** (The net round the trunk is laid in one piece: what hangs on the left collar bone has to be told so.) */
export const sides = (p: Point, left: number): void => { if (p.b === COLLAR && p.x < 0) p.b = COLLAR + left; };
const dusty = (y: number): number => 0.75 * ease(0.95, 0.42, y) + 0.22 * ease(1.36, 1.47, y);

export function layCoat(cut: Cut, EACH: number): void {
  cut.net([[24, 10], [10, 5], [5, 2]], COAT, (u, v, p) => {
    const a = u * TAU, y = mix(1.0, 1.51, v); onTrunk(y, a, 0, p); hang(p); sides(p, EACH);
    p.u = a * 0.17; p.v = y; p.dust = dusty(y); p.wear = 0.25 * ease(1.38, 1.44, y);
    p.shade = clamp(0.88 + 14 * crumple(y, a), 0.45, 1) * (1 - 0.55 * bell((Math.abs(Math.sin(a)) - 1) / 0.12) * ease(1.12, 1.24, y)) * (1 - 0.5 * ease(1.44, 1.5, y));
  }, { closed: true, flip: true });
  // The front laps over to the left: its edge runs down from the collar and stands off a little.
  cut.net([[3, 8]], COAT, (u, v, p) => {
    const y = mix(1.07, 1.43, v), edge = -0.40 - 0.10 * v, a = mix(edge, -0.05, u); onTrunk(y, a, u === 0 ? 0.001 : 0.008 * (1 - ease(0.5, 1, u)) + 0.0015, p); hang(p); sides(p, EACH);
    p.u = a * 0.17 + 0.6; p.v = y; p.wear = u < 0.3 ? 0.85 : 0; p.shade = 0.95; p.dust = 0.1;
  }, { flip: true });
  // Lapels: folded open over the breast.
  cut.both((side) => cut.net([[4, 5], [2, 2]], COAT, (u, v, p) => {
    const y = mix(1.27, 1.475, v), inner = mix(0.02, 0.36, v ** 1.3), outer = inner + 0.02 + 0.62 * Math.min(1, v * 1.25) ** 1.2 * (v > 0.86 ? 1 - (v - 0.86) * 2.4 : 1);
    onTrunk(y, mix(inner, outer, u), 0.012 + 0.010 * Math.sin(u * PI * 0.8) * v + (side < 0 ? 0.002 : 0) - (u === 1 ? 0.008 : 0), p); hang(p);
    p.u = 0.9 + u * 0.13; p.v = y; p.wear = u > 0.75 || v > 0.9 ? 0.9 : 0.1; p.shade = mix(0.7, 1, u); p.dust = 0.12;
  }, { flip: true }));
  // The collar lies wide over the shoulders. It is open in front, where its two corners hang down on the lapels.
  cut.net([[18, 5], [10, 2]], COAT, (u, v, p) => {
    const t = clamp((v - 0.2) / 0.72, 0, 1), under = v > 0.95 ? 1 : 0, first = mix(0.22, 0.50, t), a = mix(first, TAU - first, u), front = Math.cos(a), high = mix(1.546, 1.506, ease(-0.4, 1, front));
    const low = mix(mix(1.414, 1.432, ease(-1, 0, front)), 1.352, bell((Math.min(u, 1 - u)) / 0.16)), edge = [0, 0, 0], top = [0, 0, 0];
    onTrunk(low, a, 0.017 - 0.009 * under + 0.006 * noise(a * 2.2, 3, 521) * t, edge);
    const r = v < 0.2 ? mix(0.080, 0.094, v / 0.2) : 0.094; top[0] = Math.sin(a) * r * 1.02; top[1] = v < 0.2 ? mix(1.492, high, Math.sin(v / 0.2 * PI / 2)) : high; top[2] = 0.020 - Math.cos(a) * r;
    const q = t ** 0.9, out = 0.012 * Math.sin(PI * t) + 0.003;
    p.x = mix(top[0], edge[0], q) + Math.sin(a) * out; p.y = mix(top[1], edge[1], t ** 1.25) + 0.004 * Math.sin(PI * t); p.z = mix(top[2], edge[2], q) - Math.cos(a) * out; hang(p); sides(p, EACH);
    if (p.b === NECK) p.w *= 0.5;
    p.u = a * 0.15; p.v = 0.2 + 0.13 * t; p.wear = v > 0.88 || Math.min(u, 1 - u) < 0.02 ? 0.95 : 0.45 * bell((v - 0.2) / 0.15); p.shade = v < 0.2 ? 0.5 : under ? 0.6 : 1; p.dust = 0.3 * bell((t - 0.4) / 0.4);
  });
  laySleeves(cut);
  laySkirts(cut);
  // Buttons of horn, two rows of them.
  cut.both(() => {
    for (const y of [1.125, 1.205, 1.285]) cut.net([[6, 2]], HORN, (u, v, p) => {
      const at = [0, 0, 0], out = [0, 0, 0], a = u * TAU, r = [0.0125, 0.0105, 0][Math.round(v * 2)], h = [0.004, 0.0105, 0.0085][Math.round(v * 2)];
      onTrunk(y, 0.34, 0.004, at); onTrunk(y, 0.34, 1.004, out); const nx = out[0] - at[0], nz = out[2] - at[2];
      p.x = at[0] + nx * h - nz * Math.cos(a) * r; p.y = y + Math.sin(a) * r; p.z = at[2] + nz * h + nx * Math.cos(a) * r; p.a = 0; hang(p); p.w = y > 1.2 ? 0.9 : p.w; p.shade = v > 0.8 ? 0.7 : 1; p.wear = v > 0.4 && v < 0.8 ? 1 : 0;
    }, { closed: true, flip: true, steps: true });
  });
}

/** How thick a sleeve is so far from the shoulder. */
const SLEEVE = [[-0.085, 0.036], [-0.05, 0.046], [0.0, 0.061], [0.05, 0.068], [0.10, 0.067], [0.18, 0.063], [0.26, 0.061], [0.32, 0.060], [0.40, 0.054], [0.47, 0.043]] as const;
const thick = [0];
/** `cloth`: what they are of. */
export function laySleeves(cut: Cut, cloth = COAT): void {
  cut.both((side) => cut.net([[12, 13], [6, 5], [3, 2]], cloth, (u, v, p) => {
    const s = mix(-0.085, 0.465, v ** 1.2), a = u * TAU, ahead = Math.cos(a), over = Math.sin(a); // (ahead: to the front; over: to the outside)
    // Cloth is pressed together in the crook of the arm, runs round it in long folds above, and lies in rings where the glove holds it.
    const crook = bell((s - ARM) / 0.11), rings = bell((s - 0.43) / 0.07);
    const fold = crook * (0.0095 * noise(s * 34, ahead * 1.6 + side * 3, 531) * (0.55 + 0.45 * ahead) + 0.005 * Math.max(0, -ahead)) + 0.0090 * noise(s * 12 + a * 0.75, over * 1.2 + side * 5, 532) * ease(0.02, 0.12, s) + rings * 0.0045 * noise(s * 52, a * 0.6, 533);
    // It comes out of the trunk level, and bends down round the shoulder.
    const lie = mix(PI / 2, OUT, ease(-0.055, 0.045, s)), sx = Math.sin(lie), cx = Math.cos(lie), r = table(SLEEVE, s, thick)[0] + fold;
    const x = s < 0 ? s * 0.97 : ALONG[0] * s, y = (s < 0 ? s * -0.10 : ALONG[1] * s) - 0.008 * ease(0.06, -0.02, s);
    p.x = SHOULDERS[0] + x + cx * over * r; p.y = SHOULDERS[1] + y + sx * over * r; p.z = SHOULDERS[2] - ahead * r * (1.04 + 0.05 * ahead * ahead);
    if (s < -0.02) { p.a = COLLAR; p.b = SHOULDER; p.w = ease(-0.07, 0.02, s); } else if (s < 0.10) { p.a = SHOULDER; p.b = UPPER; p.w = ease(-0.02, 0.08, s); }
    else if (s < ARM) { p.a = UPPER; p.b = ELBOW; p.w = ease(ARM - 0.09, ARM + 0.01, s); } else if (s < ARM + 0.12) { p.a = ELBOW; p.b = FORE; p.w = ease(ARM - 0.01, ARM + 0.09, s); } else { p.a = FORE; p.b = CUFF; p.w = ease(ARM + 0.14, ARM + FOREARM, s); }
    p.u = a * 0.062 + 0.3; p.v = s + side; p.shade = clamp(0.92 + 16 * fold, 0.45, 1) * mix(0.35, 1, ease(-0.055, 0.0, s)) * (1 - 0.35 * Math.max(0, -over) * ease(0.25, 0, s));
    p.dust = 0.20 * ease(0.1, -0.02, s) + 0.08; p.wear = 0.55 * crook * Math.max(0, -ahead);
  }, { closed: true }));
}

/** Folds of the skirts: none under the belt but its pleats, deep and slow ones at the hem. */
const sway = (u: number, v: number, side: number): number => v ** 0.7 * 0.046 * noise(u * 0.95 + side * 9, v * 0.30, 541) + (1 - v) ** 2 * 0.009 * noise(u * 3.6 + side * 5, v * 1.4, 542) + 0.004 * noise(u * 2.2, v * 3.4 + side, 543);
export function laySkirts(cut: Cut, of = COAT, pockets = true): void {
  const cols = COLS - 1, rows = ROWS - 1;
  const cloth = (u: number, v: number, side: number, off: number, p: Point): void => {
    p.a = SKIRT; p.x = u * cols; p.y = v * rows; p.z = sway(p.x, v, side) + off + (side > 0 ? 0.004 : -0.004) * bell(p.x / 1.6);
    p.u = u * 0.92 + (side > 0 ? 0 : 1.37); p.v = v * 0.61; p.shade = clamp(0.9 + 13 * p.z, 0.5, 1) * mix(0.72, 1, ease(0, 0.12, v)); p.dust = 0.10 + 0.85 * v ** 2.6;
  };
  cut.both((side) => {
    cut.net([[16, 9], [6, 4], [4, 1]], of, (u, v, p) => {
      // (The last row is turned in: the hem has a thickness.)
      const fine = cut.form === 0, w = fine ? Math.min(1, v * 9 / 8) : v, edge = fine && v === 1;
      cloth(u, w, side, edge ? -0.009 : 0, p);
      p.wear = Math.max(0.8 * ease(0.90, 1, w), 0.7 * ease(0.05, 0, Math.min(u, 1 - u)));
    });
    // A pocket with its flap on each side.
    if (!pockets) return;
    cut.net([[5, 4]], COAT, (u, v, p) => {
      const rim = Math.min(u, 1 - u, 1 - v) < 0.01; cloth(mix(0.30, 0.50, u), mix(0.20, 0.52, v), side, rim ? 0.001 : 0.009 + 0.004 * Math.sin(v * PI), p);
      p.u += 0.4; p.wear = rim ? 0.9 : 0.05; p.dust += 0.1; p.shade *= rim ? 0.75 : 1;
    });
    cut.net([[4, 3]], COAT, (u, v, p) => {
      const rim = Math.min(u, 1 - u, 1 - v) < 0.01; cloth(mix(0.288, 0.512, u), mix(0.17, 0.30 - 0.018 * Math.abs(u * 2 - 1), v), side, rim ? 0.010 : 0.018, p);
      p.u += 0.7; p.wear = rim ? 1 : 0.1; p.shade = rim ? 0.8 : 1; p.dust += 0.15 * (1 - v);
    });
  });
}

/** The belt and its buckle; what hangs on it is in gear.ts. */
export function layBelt(cut: Cut): void {
  cut.net([[24, 3], [10, 1]], LEATHER, (u, v, p) => {
    const a = u * TAU, k = cut.form ? 1 : Math.round(v * 3), y = cut.form ? mix(1.05, 1.098, v) : [1.05, 1.052, 1.096, 1.098][k], tip = 0.006 * Math.sin(a * 2 + 1);
    onTrunk(1.075, a, cut.form ? 0.017 : k === 0 || k === 3 ? 0.002 : 0.0085, p); p.y = y + tip; hang(p); p.u = a * 0.155; p.v = y; p.wear = k === 1 || k === 2 ? 0.55 : 0; p.shade = 0.95; p.dust = 0.12;
  }, { closed: true, flip: true, steps: true });
  // Its end hangs down beside the buckle.
  cut.net([[2, 5]], LEATHER, (u, v, p) => { onTrunk(1.075, -0.42 - 0.5 * v ** 1.4 * 0.3, 0.013 + 0.012 * v, p); const c = (u - 0.5) * 0.038 * (v > 0.95 ? 0.4 : 1); p.x += c * 0.85; p.y = 1.075 - 0.13 * v + c * 0.35 - 0.02 * (1 - v); p.z -= 0.004 * Math.abs(c) * 20; p.a = PELVIS; p.u = v * 0.15; p.v = 0.4 + c; p.wear = u === 0.5 ? 0.1 : 0.9; }, { steps: true });
  const at = [0, 0, 0]; onTrunk(1.075, -0.12, 0.019, at);
  // (A square of four bars, and the tongue across it.)
  const w = 0.033, h = 0.031, nose = (x: number, y: number, out: number, p: Point): void => { p.x = at[0] + x; p.y = at[1] + y; p.z = at[2] - out + 1.2 * x * x; p.a = PELVIS; p.b = BELLY; p.w = 0.5; p.shade = 1; };
  cut.net([[4, 4]], BRASS, (u, v, p) => {
    const k = Math.round(u * 4) % 4, q = Math.round(v * 4) % 4, x = [1, 1, -1, -1][k], y = [1, -1, -1, 1][k], d = [0.0045, 0.0045, -0.0045, -0.0045][q];
    nose(x * (w + d), y * (h + d), [0, 0.008, 0.008, 0][q], p); p.wear = q === 1 || q === 2 ? 1 : 0.2; p.u = u * 0.2; p.v = v * 0.03;
  }, { steps: true });
  cut.net([[2, 1]], BRASS, (u, v, p) => { nose(mix(-w, w, v), (u - 0.5) * 0.008, u === 0.5 ? 0.013 : 0.007, p); p.wear = u === 0.5 ? 1 : 0; p.u = v * 0.06; p.v = u * 0.01; }, { steps: true });
}
