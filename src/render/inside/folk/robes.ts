// What is worn from the neck down: the robe, drawn together by a sash, its sleeves, what is laid over it, hands in gloves or bandages, shoes; and
// the small things people hang on themselves. All of it at rest, as it was cut: a body that stands straight, arms a little out (render/pilot/form.ts).
import { noise } from "../../../world/noise";
import { ALONG, ARM, BALL, bell, BELLY, CHEST, clamp, COLLAR, CUFF, ease, EACH, ELBOW, FINGER, FINGERS, FOOT, FORE, FOREARM, HAND, KNEE, mix, NECK, OUT, PALM, PELVIS, SHIN, SHOULDER, SHOULDERS, table, THUMB, TIPS, TOES, UPPER } from "../../pilot/form";
import { AT_HIPS, CLOAK, CLOAK_COLS, CLOAK_ROWS, INDEX, INDEX_TIP, SKIRT, SKIRT_COLS, SKIRT_ROWS, SLEEVE, TAIL, TAIL_COLS, TAIL_ROWS, WAIST } from "./form";
import { BANDAGE, BRASS, CLAY, CORD, HEADCLOTH, IRON, LEATHER, OVER, ROBE, SASH, THIN, UNDER, WOOL, type Point, type Table } from "./sew";
import { CLOAK_OF, SKIRT_OF, WOUND_OF } from "./weave";

export const TAU = 2 * Math.PI, PI = Math.PI;
/** Height; half as wide; how far it reaches before its middle and behind it; where that middle is. Loose: it blouses over the sash. */
const ROBES = [
  [0.98, 0.172, 0.132, 0.132, 0.006], [1.04, 0.162, 0.122, 0.122, 0.008], [1.085, 0.164, 0.128, 0.124, 0.010], [1.120, 0.188, 0.152, 0.138, 0.010], [1.19, 0.200, 0.153, 0.142, 0.012], [1.29, 0.212, 0.146, 0.150, 0.016],
  [1.37, 0.210, 0.130, 0.150, 0.020], [1.42, 0.190, 0.108, 0.142, 0.022], [1.455, 0.156, 0.092, 0.126, 0.024], [1.485, 0.114, 0.080, 0.104, 0.024], [1.515, 0.080, 0.068, 0.082, 0.022],
] as const;
const row = [0, 0, 0, 0], round = (v: number, n: number): number => Math.sign(v) * Math.abs(v) ** n;
/** A place on the outside of the robe above the hips, `off` metres away from it. The angle 0 lies in front, a quarter turn on is the right side, a half the back. */
export function onRobe(y: number, a: number, off: number, p: { x: number; y: number; z: number }): void {
  table(ROBES, y, row); const [w, f, b, mid] = row, s = Math.sin(a), c = Math.cos(a);
  p.x = round(s, 0.88) * w + s * off; p.y = y; p.z = mid - round(c, 0.88) * (c > 0 ? f : b) - c * off;
}
/** What lies on the shoulders: so far from the neck, how far out it is from the middle and how high, at the side, in front, behind. */
const MANTLE = [[0, 0.088, 1.532, 0.082, 1.518, 0.092, 1.535], [0.07, 0.150, 1.506, 0.114, 1.462, 0.122, 1.476], [0.13, 0.205, 1.476, 0.137, 1.405, 0.146, 1.420], [0.19, 0.252, 1.428, 0.152, 1.346, 0.160, 1.360], [0.26, 0.276, 1.356, 0.162, 1.276, 0.168, 1.290], [0.34, 0.290, 1.270, 0.168, 1.196, 0.170, 1.210], [0.44, 0.300, 1.170, 0.166, 1.096, 0.166, 1.110]] as const, lies = [0, 0, 0, 0, 0, 0];
/** A place on the shoulders, in the direction `a` from the neck and `d` metres from it, `off` metres over what is worn there. */
export function onShoulders(d: number, a: number, off: number, p: { x: number; y: number; z: number }): void {
  table(MANTLE, d, lies); const s = Math.sin(a), c = Math.cos(a), side = Math.abs(s) ** 2.4, k = c > 0 ? 2 : 4, r = mix(lies[k], lies[0], side), y = mix(lies[k + 1], lies[1], side), flat = ease(0.26, 0.10, d) * side;
  p.x = s * (r + off * (1 - 0.6 * flat)); p.y = y + off * (0.25 + 0.75 * flat); p.z = 0.022 - c * (r + off * (1 - 0.6 * flat));
}
/** On which joints it hangs there: the breast, and farther out the shoulder that carries it. */
export function carried(p: Point): void {
  const side = p.x < 0 ? EACH : 0, x = Math.abs(p.x), far = ease(0.10, 0.20, x); if (p.y > 1.47 && far < 0.4) { p.a = CHEST; p.b = NECK; p.w = 0.6 * ease(1.47, 1.53, p.y); } else if (x > 0.20 && p.y < 1.42) { p.a = SHOULDER + side; p.b = CHEST; p.w = mix(0.55, 0.08, ease(0.20, 0.27, x)); } else { p.a = CHEST; p.b = SHOULDER + side; p.w = far * 0.60; }
}
/** On which joints the trunk hangs, from the hips up to the neck, and out to the arms. */
export function hang(p: Point): void {
  const y = p.y, side = p.x < 0 ? EACH : 0;
  if (y < 1.02) { p.a = PELVIS; p.b = BELLY; p.w = 0; } else if (y < 1.13) { p.a = PELVIS; p.b = BELLY; p.w = ease(1.0, 1.13, y); } else if (y < 1.27) { p.a = BELLY; p.b = CHEST; p.w = ease(1.13, 1.27, y); }
  else { const out = ease(0.07, 0.19, Math.abs(p.x)) * ease(1.27, 1.40, y), up = ease(1.47, 1.53, y); p.a = CHEST; p.b = up > out ? NECK : COLLAR + side; p.w = up > out ? 0.8 * up : 0.85 * out; }
}
const thick = [0, 0];

export function robe(t: Table): void {
  t.net([[26, 9], [12, 4]], WOOL, ROBE, (u, v, p) => {
    const a = u * TAU, y = mix(1.03, 1.505, v); onRobe(y, a, 0, p); hang(p);
    p.u = a * 0.19; p.v = -y; p.fu = u; p.fv = (1.52 - y) / 0.5; p.deep = 0.030 * mix(1, 0.45, ease(1.30, 1.46, y));
    p.shade = (1 - 0.45 * bell((Math.abs(Math.sin(a)) - 1) / 0.14) * ease(1.12, 1.24, y)) * mix(0.55, 1, ease(1.08, 1.14, y)); p.wear = 0.5 * ease(1.38, 1.45, y);
  }, { closed: true, flip: true, folds: "trunk" });
}
/** One edge of the robe is laid over the other: it runs from the neck to the sash, and on below it. */
export function lap(t: Table): void {
  t.net([[2, 7], [1, 2]], WOOL, ROBE, (u, v, p) => {
    const y = mix(1.08, 1.49, v), a = mix(-0.62, 0.20, v ** 0.9) + (u - 1) * mix(0.16, 0.22, v); onRobe(y, a, u === 1 ? 0.003 : 0.0075, p); hang(p);
    p.u = u * 0.035; p.v = -y; p.edge = u * 0.036; p.deep = 0; p.shade = u === 1 ? 0.6 : 1; p.wear = 0.4;
  }, { flip: true });
  t.net([[2, 9], [1, 3]], WOOL, ROBE, (u, v, p) => { p.a = SKIRT; p.x = SKIRT_COLS - 0.95 + (u - 1) * 0.30; p.y = v * (SKIRT_ROWS - 1); p.z = u === 1 ? 0.001 : 0.006; p.u = u * 0.035; p.v = 1.1 + v * 0.9; p.edge = Math.min(u * 0.036, (1 - v) * 0.9); p.fu = p.x / SKIRT_COLS; p.fv = v; p.deep = 0.9 * 0.064; p.shade = u === 1 ? 0.6 : 1; }, { folds: "skirt" });
}
export function skirt(t: Table): void {
  t.net([[56, 8], [20, 4]], WOOL, ROBE, (u, v, p) => {
    // (The last row is turned in: the hem has a thickness.)
    const fine = t.form === 0, w = fine ? Math.min(1, v * 8 / 7) : v, in_ = fine && v === 1; p.a = SKIRT; p.x = u * SKIRT_COLS; p.y = w * (SKIRT_ROWS - 1) - (in_ ? 0.06 : 0); p.z = in_ ? -0.012 : 0;
    p.u = u * SKIRT_OF[0]; p.v = w * SKIRT_OF[1]; p.fu = u; p.fv = w; p.deep = 0.064; p.edge = in_ ? 0 : (1 - w) * 0.9; p.shade = in_ ? 0.5 : mix(0.6, 1, ease(0, 0.10, w)); p.wear = 0.5 * ease(0.93, 1, w);
  }, { closed: true, folds: "skirt" });
}

/** How thick a sleeve is so far from the shoulder: ahead and behind, and to the sides. */
const SLEEVES = {
  bell: { to: 0.505, of: [[-0.085, 0.040, 0.040], [-0.045, 0.060, 0.050], [0.0, 0.080, 0.058], [0.08, 0.094, 0.071], [0.18, 0.092, 0.072], [0.28, 0.098, 0.070], [0.36, 0.114, 0.068], [0.44, 0.136, 0.064], [0.52, 0.152, 0.060]] },
  plain: { to: 0.500, of: [[-0.085, 0.040, 0.040], [-0.045, 0.060, 0.050], [0.0, 0.078, 0.058], [0.08, 0.086, 0.069], [0.18, 0.082, 0.070], [0.28, 0.083, 0.070], [0.38, 0.080, 0.067], [0.46, 0.074, 0.060], [0.52, 0.070, 0.056]] },
  rolled: { to: 0.330, of: [[-0.085, 0.040, 0.040], [-0.045, 0.060, 0.050], [0.0, 0.078, 0.058], [0.08, 0.088, 0.070], [0.16, 0.087, 0.075], [0.23, 0.086, 0.076], [0.28, 0.076, 0.070], [0.305, 0.066, 0.063], [0.34, 0.058, 0.055]] },
} as const;
export type Sleeve = keyof typeof SLEEVES;
/** From here on a wide sleeve hangs from the forearm (m from the shoulder), so far down at its beginning, and so much farther with every metre. */
export const HANGS = ARM + 0.03, SAGS = 0.050, FALLS_BY = 0.24;
export function sleeves(t: Table, kind: Sleeve, dye = ROBE): void {
  const { to, of } = SLEEVES[kind], wide = kind === "bell";
  t.both((side) => t.net([[12, 11], [7, 5]], WOOL, dye, (u, v, p) => {
    const fine = t.form === 0, w = fine ? Math.min(1, v * 11 / 10) : v, in_ = fine && v === 1, s = mix(-0.085, to, w ** 1.1) - (in_ ? 0.014 : 0), a = u * TAU, ahead = Math.cos(a), over = Math.sin(a); table(of, s, thick);
    // It comes out of the trunk level, and bends down round the shoulder.
    const lie = mix(PI / 2, OUT, ease(-0.055, 0.045, s)), sx = Math.sin(lie), cx = Math.cos(lie), k = in_ ? 0.94 : 1, ra = thick[0] * k, ro = thick[1] * k, x = s < 0 ? s * 0.97 : ALONG[0] * s, y = (s < 0 ? s * -0.10 : ALONG[1] * s) - 0.012 * ease(0.09, -0.02, s);
    p.x = SHOULDERS[0] + x + cx * over * ro; p.y = SHOULDERS[1] + y + sx * over * ro; p.z = SHOULDERS[2] - ahead * ra;
    if (s < -0.02) { p.a = COLLAR; p.b = SHOULDER; p.w = ease(-0.07, 0.02, s); } else if (s < 0.10) { p.a = SHOULDER; p.b = UPPER; p.w = ease(-0.02, 0.08, s); } else if (s < ARM) { p.a = UPPER; p.b = ELBOW; p.w = ease(ARM - 0.10, ARM + 0.02, s); }
    else { p.a = ELBOW; p.b = wide ? SLEEVE : FORE; p.w = ease(ARM - 0.02, ARM + 0.11, s); }
    const deep = kind === "rolled" ? 0.022 : kind === "plain" ? mix(0.024, 0.013, ease(0.24, 0.38, s)) : 0.024; p.u = a * (wide ? 0.11 : 0.08); p.v = s; p.fu = u; p.fv = clamp(s / 0.58, 0, 1); p.deep = in_ ? 0 : deep * mix(0.6, 1, ease(0.0, 0.2, s)) * (kind === "rolled" && s > 0.24 ? 0.5 : 1);
    p.edge = in_ ? 0 : (to - s) * 0.95; p.shade = mix(0.35, 1, ease(-0.055, 0.0, s)) * (in_ ? 0.45 : 1); p.wear = 0.5 * bell((s - ARM) / 0.08) * Math.max(0, -ahead) + 0.4 * ease(to - 0.02, to, s); void side;
  }, { closed: true, folds: "sleeve" }));
  // Rolled up: a thick ring of cloth above the elbow's end.
  if (kind === "rolled") t.both(() => t.net([[10, 3], [6, 2]], WOOL, dye, (u, v, p) => {
    const a = u * TAU, r = v * PI, s = 0.318 - Math.cos(r) * 0.020 + 0.004 * Math.sin(a * 2 + 1), q = 0.056 + 0.016 * Math.sin(r) + 0.003 * noise(a * 2, v * 3, 641); p.x = SHOULDERS[0] + ALONG[0] * s + ALONG[1] * -Math.sin(a) * q; p.y = SHOULDERS[1] + ALONG[1] * s + ALONG[0] * Math.sin(a) * q; p.z = SHOULDERS[2] - Math.cos(a) * q * 1.08;
    p.a = ELBOW; p.b = FORE; p.w = 0.8; p.u = a * 0.06; p.v = s; p.fu = u * 0.45; p.fv = v * 0.3; p.deep = 0.006; p.edge = 0.02 + 0.03 * v; p.wear = 0.4;
  }, { closed: true, folds: "wound" }));
}
/** A place on the right arm: `s` along it from the shoulder, `ahead` to the front (where the thumb is), `palm` towards the body. */
export function onArm(s: number, ahead: number, palm: number, p: Point): void { const [dx, dy] = ALONG; p.x = SHOULDERS[0] + dx * s + dy * palm; p.y = SHOULDERS[1] + dy * s - dx * palm; p.z = SHOULDERS[2] - ahead; }
const WRIST = ARM + FOREARM, BARE = [[0.24, 0.047], [0.30, 0.046], [0.36, 0.043], [0.44, 0.036], [0.50, 0.031], [0.545, 0.033]] as const;
/** Under the sleeve: a forearm wound with bands, or a tight sleeve of leather. */
export function forearms(t: Table, stuff: number): void {
  t.both((side) => t.net([[8, 4], [5, 2]], stuff, UNDER, (u, v, p) => {
    const a = u * TAU, s = mix(0.25, 0.545, v), r = table(BARE, s, thick)[0]; onArm(s, Math.cos(a) * r * 1.03, Math.sin(a) * r * mix(1, 0.84, ease(0.42, 0.53, s)), p);
    if (s < ARM + 0.09) { p.a = ELBOW; p.b = FORE; p.w = ease(ARM - 0.03, ARM + 0.07, s); } else if (s > 0.51) { p.a = CUFF; p.b = HAND; p.w = ease(0.51, 0.545, s); } else { p.a = FORE; p.b = CUFF; p.w = ease(ARM + 0.14, WRIST - 0.02, s); }
    p.u = stuff === BANDAGE ? u + 0.13 * side : a * 0.045; p.v = s; p.shade = 0.9; p.wear = 0.2;
  }, { closed: true, flip: true }));
}
export function hands(t: Table, palm: number, fingers: number): void {
  t.both((side) => {
    const mitten = t.form > 0;
    t.net([[8, 4], [5, 3]], palm, UNDER, (u, v, p) => {
      const a = u * TAU, far = mitten ? 0.165 : PALM + 0.012, s = v * far, q = s / PALM, w = mitten ? 0.040 * Math.sqrt(1 - ease(0.6, 1.02, v) * 0.95) : mix(0.031, 0.043, ease(0, 0.6, q)) * (v === 1 ? 0.88 : 1), h = mitten ? 0.020 * Math.sqrt(1 - ease(0.7, 1.02, v) * 0.95) : mix(0.026, 0.0160, ease(0, 0.95, q)) * (v === 1 ? 0.6 : 1);
      onArm(WRIST + s, round(Math.cos(a), 0.8) * w, Math.sin(a) * h + 0.002 * bell((q - 0.5) / 0.5), p); p.a = HAND; p.b = FINGERS; p.w = ease(PALM - 0.012, PALM + 0.02, s);
      p.u = palm === BANDAGE ? u + 0.2 * side : Math.cos(a) * 0.05; p.v = s; p.wear = 0.45 * bell((q - 0.98) / 0.12) * Math.max(0, -Math.sin(a));
    }, { closed: true, flip: true });
    if (mitten) return;
    [0.0315, 0.0108, -0.0102, -0.0305].forEach((ahead, k) => {
      const long = [0.080, 0.088, 0.083, 0.066][k], fat = [0.0112, 0.0116, 0.0110, 0.0098][k];
      t.net([[5, 3]], fingers, UNDER, (u, v, p) => {
        const a = u * TAU, j = Math.round(v * 3), s = -0.012 + (long + 0.012) * [0, 0.54, 0.90, 1][j], r = fat * [1.0, 1.02, 0.86, 0.08][j]; onArm(WRIST + PALM + s - 0.004 * Math.abs(k - 1), ahead + Math.cos(a) * r, Math.sin(a) * r * 1.05, p);
        p.a = k ? FINGERS : INDEX; p.b = k ? TIPS : INDEX_TIP; p.w = ease(FINGER - 0.012, FINGER + 0.012, s); p.u = a * 0.012 + k * 0.05; p.v = s; p.shade = 0.65 + 0.35 * Math.abs(Math.sin(a)); p.wear = 0.7 * bell((s - FINGER) / 0.014) * Math.max(0, -Math.sin(a));
      }, { closed: true, flip: true });
    });
    t.net([[5, 4]], fingers, UNDER, (u, v, p) => {
      const a = u * TAU, j = Math.round(v * 4), s = [0, 0.32, 0.62, 0.90, 1][j] * 0.080, r = [0.020, 0.0165, 0.0135, 0.0106, 0.0008][j], c = Math.cos(a) * r, q = Math.sin(a) * r;
      onArm(WRIST + 0.012 + s * 0.74 - c * 0.62, 0.018 + s * 0.62 + c * 0.74, 0.008 + s * 0.28 + q, p); p.a = HAND; p.b = THUMB; p.w = ease(0.0, 0.022, s); p.u = a * 0.014 + 0.3; p.v = s; p.shade = 0.9; p.wear = 0.4 * bell((v - 0.55) / 0.15);
    }, { closed: true, flip: true });
  });
}

/** Along the foot from the heel to the toes: half as wide, how high. */
const LAST = [[-0.076, 0.012, 0.030], [-0.066, 0.027, 0.070], [-0.045, 0.034, 0.098], [-0.005, 0.0350, 0.104], [0.035, 0.0355, 0.097], [0.075, 0.0410, 0.076], [0.118, 0.0455, 0.058], [0.158, 0.0430, 0.049], [0.186, 0.0320, 0.043], [0.203, 0.014, 0.036]] as const, foot = [0, 0];
const CALF = [[0.05, 0.043, 0.012], [0.12, 0.041, 0.012], [0.20, 0.046, 0.013], [0.27, 0.051, 0.015], [0.34, 0.056, 0.016], [0.41, 0.050, 0.010], [0.45, 0.040, 0.004]] as const;
/** Soft shoes of leather with a thin sole, and calves wound with bands; or boots. */
export function feet(t: Table, boots: boolean): void {
  const X = 0.094;
  t.both((side) => {
    t.net([[8, 4], [5, 2]], boots ? LEATHER : BANDAGE, boots ? SASH : UNDER, (u, v, p) => {
      const a = u * TAU, y = mix(0.44, 0.085, v), [r0, back] = table(CALF, y, foot), r = r0 + (boots ? 0.006 : 0); p.x = X + Math.sin(a) * r; p.y = y; p.z = back - Math.cos(a) * r * (1 + 0.15 * ease(0.16, 0.08, y));
      if (y < 0.17) { p.a = SHIN; p.b = FOOT; p.w = ease(0.165, 0.095, y); } else { p.a = KNEE; p.b = SHIN; p.w = ease(0.52, 0.42, y); } p.u = boots ? a * 0.05 : u + 0.1 * side; p.v = y; p.shade = 0.9; p.wear = boots ? 0.3 * Math.max(0, Math.cos(a)) : 0.1;
    }, { closed: true });
    const n = LAST.length - 1;
    t.net([[8, 7], [5, 4]], LEATHER, SASH, (u, v, p) => {
      const s = mix(LAST[0][0], LAST[n][0], t.form ? v : 0.5 - 0.5 * Math.cos(v * PI * 0.94 + 0.1)), [w, high] = table(LAST, s, foot), a = u * TAU, c = Math.cos(a), q = Math.sin(a), flat = 0.018, mid = (high + flat) / 2, tall = (high - flat) / 2, crease = 0.0025 * noise(s * 95, 4 + side, 583) * bell((s - 0.105) / 0.035) * Math.max(0, c);
      p.x = X + inside(s) + q * w * (c < 0 ? 1 : 1 - 0.18 * c * c); p.y = Math.max(flat - 0.001, mid + Math.sign(c) * Math.abs(c) ** (c < 0 ? 0.45 : 0.9) * tall + crease); p.z = 0.004 - s;
      p.a = FOOT; p.b = TOES; p.w = ease(BALL - 0.030, BALL + 0.022, s + 0.008); p.u = q * w; p.v = s + 0.3; p.shade = clamp(0.95 + 50 * crease, 0.5, 1) * (c < -0.7 ? 0.6 : 1); p.wear = 0.7 * ease(0.150, 0.198, s) + 0.15;
    }, { closed: true });
    t.net([[12, 2], [6, 1]], LEATHER, SASH, (u, v, p) => {
      const a = u * TAU, along = Math.cos(a), q = Math.sin(a), s = 0.0625 + 0.1425 * round(along, 0.62), w = table(LAST, clamp(s, LAST[0][0] + 0.006, LAST[n][0] - 0.004), foot)[0] + 0.004, k = Math.round(v * 2);
      p.x = X + inside(s) + (k === 2 ? 0 : Math.sign(q) * Math.min(w, Math.abs(q) * 0.25)); p.z = 0.004 - s; p.y = k === 0 ? 0.021 : 0.001 + 0.010 * ease(0.160, 0.204, s) * (k === 2 ? 1 : 0.6); p.a = FOOT; p.b = TOES; p.w = ease(BALL - 0.030, BALL + 0.022, s + 0.008); p.u = s; p.v = q * 0.04; p.shade = k === 2 ? 0.5 : 1; p.wear = k === 1 ? 0.75 : 0.4;
    }, { closed: true, flip: true });
  });
}
const inside = (s: number): number => 0.004 * ease(-0.02, 0.10, s) - 0.012 * ease(0.10, 0.20, s);

// --- What is laid over the robe ---

/** A long cloth wound twice round the waist, one end tucked in; or a broad belt of leather. */
export function sash(t: Table, wide: number): void {
  t.net([[24, 5], [10, 2]], THIN, SASH, (u, v, p) => {
    const a = u * TAU, q = v * 2 - 1, k = (v * 2.4 + 0.12 * Math.sin(a + 1)) % 1, y = 1.052 + 0.010 * Math.sin(a - 0.6) + 0.006 * Math.sin(2 * a) - q * wide; onRobe(clamp(y, 1.0, 1.10), a, 0.004 + 0.014 * (1 - q ** 6) + 0.006 * Math.sin(PI * k) + (Math.abs(q) > 0.99 ? -0.010 : 0), p); p.y = y;
    p.a = PELVIS; p.b = BELLY; p.w = ease(0.96, 1.11, y); p.u = a * 0.18; p.v = q * wide; p.fu = u * 1.0; p.fv = 0.13 + v * wide * 2 / WOUND_OF[1]; p.deep = 0.010; p.shade = mix(0.55, 1, ease(0, 0.4, Math.sin(PI * k))) * mix(0.6, 1, 1 - q ** 8); p.edge = 0.2;
  }, { closed: true, folds: "wound" });
}
/** Its knot at the left hip, and both ends. */
export function ends(t: Table): void {
  t.net([[8, 5], [5, 2]], THIN, SASH, (u, v, p) => { const a = u * TAU, b = v * PI; p.a = SKIRT; p.x = (SKIRT_COLS - 2.6) * 0.079 + Math.cos(b) * 0.040; p.y = 0.028 + Math.sin(b) * Math.cos(a) * 0.026; p.z = 0.030 + Math.sin(b) * Math.sin(a) * 0.022; p.u = a * 0.03; p.v = v * 0.08; p.fu = v * 0.2; p.fv = u; p.deep = 0; p.shade = 0.9; }, { thing: true, closed: true, flip: true, folds: "wound" });
  for (const [col, long, out, k] of [[SKIRT_COLS - 2.75, 3.3, 0.018, 0], [SKIRT_COLS - 2.25, 2.55, 0.012, 1]] as const) t.net([[3, 8], [1, 3]], THIN, SASH, (u, v, p) => {
    p.a = SKIRT; const w = mix(0.34, 0.86, v ** 0.6); p.x = col + (u - 0.5) * w + 0.12 * Math.sin(v * 3 + k); p.y = 0.12 + v * long; p.z = out + 0.007 * Math.sin(u * 7 + k * 2); p.u = u * 0.10; p.v = v * long * 0.15; p.fu = p.x / SKIRT_COLS; p.fv = p.y / (SKIRT_ROWS - 1); p.deep = 0.55 * 0.064; p.edge = (1 - v) * long * 0.15; p.shade = mix(0.7, 1, ease(0, 0.2, v)); p.wear = ease(0.9, 1, v);
  }, { folds: "skirt" });
}
export function belt(t: Table): void {
  t.net([[24, 3], [10, 1]], LEATHER, SASH, (u, v, p) => {
    const a = u * TAU, k = t.form ? 1 : Math.round(v * 3), y = 1.055 + 0.008 * Math.sin(a - 0.6) - (t.form ? v * 2 - 1 : [-1, -0.97, 0.97, 1][k]) * 0.031; onRobe(clamp(y, 1.0, 1.09), a, t.form ? 0.016 : k % 3 ? 0.016 : 0.007, p); p.y = y; p.a = PELVIS; p.b = BELLY; p.w = ease(1.0, 1.13, y); p.u = a * 0.16; p.v = y; p.wear = k % 3 ? 0.35 : 0.1; p.shade = k % 3 ? 1 : 0.6;
  }, { closed: true });
  // A round clasp of brass.
  t.net([[10, 4], [6, 2]], BRASS, SASH, (u, v, p) => { const a = u * TAU, r = [0.030, 0.029, 0.022, 0.019, 0][t.form ? Math.round(v * 2) * 2 : Math.round(v * 4)], h = [0, 0.006, 0.008, 0.005, 0.007][t.form ? Math.round(v * 2) * 2 : Math.round(v * 4)]; onRobe(1.055, 0, 0.017 + h, p); p.x += Math.cos(a) * r; p.y = 1.055 + Math.sin(a) * r * 1.1; p.a = PELVIS; p.b = BELLY; p.w = 0.4; p.wear = v > 0.1 && v < 0.6 ? 1 : 0.2; p.u = a * 0.03; p.v = r; p.shade = v > 0.6 ? 0.8 : 1; }, { closed: true, flip: true });
}
/** A cook's or a smith's apron: over the front of the skirt, held by the belt. */
export function apron(t: Table, stuff: number): void {
  t.net([[8, 9], [3, 3]], stuff, stuff === LEATHER ? SASH : OVER, (u, v, p) => {
    const c = u * 2 - 1, edge = Math.min(u, 1 - u) * 0.36, round_ = 0.14 * Math.abs(c) ** 5; p.a = SKIRT; p.x = c * mix(1.45, 2.0, v) + SKIRT_COLS; if (p.x >= SKIRT_COLS) p.x -= SKIRT_COLS; p.y = 0.08 + v * (4.25 - round_ * 4); p.z = 0.012 + 0.004 * (1 - Math.abs(c) ** 4);
    p.u = c * 0.2; p.v = v * 0.65; p.fu = c * mix(1.45, 2.0, v) / SKIRT_COLS; p.fv = p.y / (SKIRT_ROWS - 1); p.deep = (stuff === LEATHER ? 0.25 : 0.45) * 0.064; p.edge = Math.min(edge, (1 - v) * 0.65); p.wear = 0.5 * bell((v - 0.45) / 0.4) * (1 - Math.abs(c)) + 0.5 * ease(0.03, 0, p.edge); p.shade = mix(0.6, 1, ease(0, 0.1, v));
  }, { folds: "skirt" });
}
/** Two long panels, before and behind, with a hole for the head: over the shoulders they are skinned, below the sash they hang on the skirt. */
export function panels(t: Table): void {
  for (const back of [0, 1]) {
    t.net([[8, 6], [4, 3]], WOOL, OVER, (u, v, p) => {
      const c = u * 2 - 1, y = mix(1.075, 1.478, v), a = back * PI + c * mix(0.92, 1.10, ease(1.1, 1.35, y)) * mix(1, 0.86, ease(1.40, 1.48, y)), rim = Math.abs(c) > 0.99; onRobe(y, back ? a : a, rim ? 0.003 : 0.011, p); hang(p);
      p.u = c * 0.2; p.v = -y; p.fu = back * 0.5 + c * 0.17; p.fv = (1.52 - y) / 0.5; p.deep = 0.017; p.edge = Math.min(u, 1 - u) * 0.40; p.shade = rim ? 0.65 : 1; p.wear = rim ? 0.6 : 0.15;
    }, { folds: "trunk", flip: true });
    t.net([[8, 7], [4, 3]], WOOL, OVER, (u, v, p) => {
      const c = u * 2 - 1, rim = Math.abs(c) > 0.99; p.a = SKIRT; p.x = back * SKIRT_COLS / 2 + c * mix(1.75, 1.85, v); if (p.x < 0) p.x += SKIRT_COLS; p.y = v * 5.35; p.z = rim ? 0.004 : 0.015; p.u = c * 0.2; p.v = 0.1 + v * 0.8; p.fu = back / 2 + c * mix(1.75, 1.85, v) / SKIRT_COLS; p.fv = p.y / (SKIRT_ROWS - 1); p.deep = 0.45 * 0.064; p.edge = Math.min(Math.min(u, 1 - u) * 0.40, (1 - v) * 0.8); p.shade = (rim ? 0.65 : 1) * mix(0.6, 1, ease(0, 0.1, v));
    }, { folds: "skirt" });
  }
}
const at = { x: 0, y: 0, z: 0 };
/** A cloth laid round the shoulders: its lower edge hangs to a point in front, a little to one side, and lies over the upper arms. */
export function shawl(t: Table, dye = OVER): void {
  t.net([[28, 8], [12, 3]], WOOL, dye, (u, v, p) => {
    const a = u * TAU, c = Math.cos(a + 0.22), w = Math.min(1, v * (t.form ? 1 : 8 / 7)), in_ = !t.form && v === 1, long = 0.265 + 0.125 * Math.max(0, c) ** 4 + 0.07 * Math.max(0, -c) ** 3 + 0.012 * Math.sin(3 * a), d = w ** 0.9 * long;
    onShoulders(d - (in_ ? 0.012 : 0), a, in_ ? 0.006 : 0.014 + 0.012 * Math.sin(PI * w) + 0.012 * w, p); carried(p);
    p.u = a * 0.21; p.v = d; p.fu = u * 1.0 + 0.2; p.fv = 0.05 + w * 0.9 + 0.10 * Math.sin(a + 0.4); p.deep = in_ ? 0 : 0.020 * mix(0.6, 1, ease(0, 0.4, w)); p.edge = in_ ? 0 : (1 - w) * long; p.shade = (in_ ? 0.45 : 1) * mix(0.55, 1, ease(0, 0.2, w)); p.wear = 0.3 * bell((w - 0.3) / 0.3) + 0.4 * ease(0.93, 1, w);
  }, { closed: true, folds: "wound" });
}
/** The cloak: on the net that swings, from the left breast round the back to the right one. */
export function cloak(t: Table): void {
  t.net([[26, 10], [10, 4]], WOOL, OVER, (u, v, p) => {
    const fine = t.form === 0, w = fine ? Math.min(1, v * 10 / 9) : v, in_ = fine && v === 1; p.a = CLOAK; p.x = u * (CLOAK_COLS - 1); p.y = w * (CLOAK_ROWS - 1) - (in_ ? 0.05 : 0); p.z = in_ ? -0.011 : 0; p.u = u * CLOAK_OF[0]; p.v = w * CLOAK_OF[1]; p.fu = u; p.fv = w; p.deep = 0.064 * mix(1, 0.25, ease(0.06, 0, Math.min(u, 1 - u))); p.edge = in_ ? 0 : Math.min((1 - w) * 1.1, Math.min(u, 1 - u) * 1.4);
    p.shade = in_ ? 0.5 : mix(0.75, 1, ease(0, 0.12, w)); p.wear = 0.5 * ease(0.94, 1, w) + 0.45 * bell((w - 0.17) / 0.14);
  }, { folds: "cloak" });
}
/** The loose end of a head cloth or a scarf, down over the breast or the back. */
export function tail(t: Table, dye = HEADCLOTH): void {
  t.net([[5, 12], [2, 5]], THIN, dye, (u, v, p) => { p.a = TAIL; p.x = u * (TAIL_COLS - 1); p.y = v * (TAIL_ROWS - 1); p.z = mix(0.016, 0.010, v) * Math.sin(u * 9 + v * 3.2); p.u = u * 0.17; p.v = v * 0.62; p.fu = u * 0.075 + 0.4; p.fv = v * 0.9; p.deep = 0.30 * 0.064; p.edge = (1 - v) * 0.62; p.shade = mix(0.6, 1, ease(0, 0.1, v)); p.wear = ease(0.92, 1, v); }, { folds: "skirt" });
}

// --- Small things ---

/** Something with round edges at the hip: `x` metres round from the front, `y` below the waist, so wide, high and deep. */
function bag(t: Table, x: number, y: number, w: number, h: number, d: number, stuff: number, dye: number): void {
  t.net([[9, 4], [5, 2]], stuff, dye, (u, v, p) => { const b = u * TAU, q = v * 2 - 1, lid = Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 5)); p.a = SKIRT; p.x = x + round(Math.cos(b), 0.5) * w / 2 * lid; p.y = y + q * h / 2; p.z = 0.004 + d / 2 + round(Math.sin(b), 0.5) * d / 2 * lid; p.u = u * (w + d) * 2; p.v = v * h; p.shade = mix(1, 0.7, v) * (Math.sin(b) < -0.3 ? 0.4 : 1); p.wear = 0.5 * ease(0.5, 0.8, Math.abs(Math.cos(b))) + 0.3 * ease(0.7, 1, Math.abs(q)); }, { closed: true, flip: true, thing: true });
}
const strap = (t: Table, x: number, y0: number, y1: number, w: number, stuff: number, dye: number, out = 0.008): void => t.net([[2, 2]], stuff, dye, (u, v, p) => { p.a = SKIRT; p.x = x + (u - 0.5) * w; p.y = mix(y0, y1, v); p.z = out + (u === 0.5 ? 0.003 : 0); p.u = u * w; p.v = v * (y1 - y0); p.wear = 0.4; }, { thing: true });
export function pouches(t: Table): void {
  bag(t, 0.215, 0.115, 0.095, 0.115, 0.048, LEATHER, SASH); strap(t, 0.215, 0.0, 0.10, 0.022, LEATHER, SASH, 0.050);
  t.net([[5, 3]], LEATHER, SASH, (u, v, p) => { const c = u * 2 - 1; p.a = SKIRT; p.x = 0.215 + c * 0.050; p.y = 0.055 + v * (0.070 - 0.020 * c * c); p.z = 0.054 - 0.008 * Math.abs(c) ** 4 + 0.002 * v; p.u = u * 0.1; p.v = v * 0.07; p.wear = v === 1 || Math.abs(c) === 1 ? 0.9 : 0.2; }, { thing: true });
  bag(t, 0.335, 0.095, 0.070, 0.080, 0.040, LEATHER, SASH); strap(t, 0.335, 0.0, 0.07, 0.018, LEATHER, SASH, 0.034);
}
/** A gourd for water on a cord, and a bunch of keys. */
export function gourd(t: Table): void {
  const S = [[0, 0.010], [0.020, 0.014], [0.045, 0.013], [0.060, 0.030], [0.095, 0.050], [0.135, 0.052], [0.165, 0.034], [0.176, 0]] as const; strap(t, 0.24, 0.0, 0.075, 0.012, CORD, UNDER, 0.045);
  t.net([[9, 7], [6, 4]], CLAY, SASH, (u, v, p) => { const b = u * TAU, j = t.form ? [0, 2, 4, 5, 7][Math.round(v * 4)] : Math.round(v * 7), [y, r] = S[j]; p.a = SKIRT; p.x = 0.24 + Math.cos(b) * r; p.y = 0.05 + y; p.z = 0.036 + Math.sin(b) * r * 0.8; p.u = b * 0.05; p.v = y; p.shade = Math.sin(b) < -0.3 ? 0.5 : 1; p.wear = 0.4; }, { closed: true, flip: true, thing: true });
}
export function keys(t: Table): void {
  t.net([[8, 3]], BRASS, SASH, (u, v, p) => { const a = u * TAU, b = v * TAU, r = 0.024 + 0.0030 * Math.cos(b); p.a = SKIRT; p.x = 0.15 + Math.cos(a) * r; p.y = 0.075 + Math.sin(a) * r; p.z = 0.014 + 0.003 * Math.sin(b); p.wear = 0.8; p.u = u * 0.1; }, { closed: true, thing: true });
  for (let k = 0; k < 4; k++) t.net([[2, 4]], k % 2 ? IRON : BRASS, SASH, (u, v, p) => { const lean = (k - 1.5) * 0.24, y = v * (0.085 + 0.012 * (k % 3)), w = v > 0.74 ? 0.018 : 0.0045; p.a = SKIRT; p.x = 0.15 + Math.sin(lean) * (0.022 + y) + (u - 0.5) * w * 1.4 + (v > 0.74 ? 0.007 : 0); p.y = 0.075 + Math.cos(lean) * (0.022 + y); p.z = 0.013 + k * 0.004 + (u === 0.5 ? 0.003 : 0); p.u = u * w; p.v = y; p.wear = 0.7; }, { thing: true });
}
/** A curved knife in its sheath, stuck through the sash before the belly. */
export function knife(t: Table): void {
  t.net([[6, 7], [4, 3]], LEATHER, UNDER, (u, v, p) => { const a = u * TAU, s = v * 0.24, bend = 1.1 * s * s, r = mix(0.021, 0.008, v) * (v === 1 ? 0.1 : 1); onRobe(1.05, 0.55, 0.030, at); p.x = at.x - 0.10 + 0.72 * s + Math.cos(a) * r * 0.6; p.y = 1.098 - 0.62 * s - bend * 0.2 + Math.cos(a) * r * 0.8 + bend; p.z = at.z - 0.010 + 0.10 * s + Math.sin(a) * r * 0.55; p.a = PELVIS; p.b = BELLY; p.w = 0.4; p.u = a * 0.015; p.v = s; p.wear = 0.5; }, { closed: true });
  t.net([[6, 5], [4, 2]], BRASS, UNDER, (u, v, p) => { const a = u * TAU, j = t.form ? Math.round(v * 2) * 2 + (v === 1 ? 1 : 0) : Math.round(v * 5), [s, r] = [[0, 0.019], [0.010, 0.019], [0.014, 0.011], [0.070, 0.012], [0.082, 0.019], [0.092, 0]][j]; onRobe(1.05, 0.55, 0.030, at); p.x = at.x - 0.10 - 0.72 * s + Math.cos(a) * r * 0.6; p.y = 1.098 + 0.62 * s + Math.cos(a) * r * 0.8; p.z = at.z - 0.010 - 0.02 * s + Math.sin(a) * r * 0.6; p.a = PELVIS; p.b = BELLY; p.w = 0.4; p.wear = 0.7; p.u = a * 0.01; p.v = s; }, { closed: true });
}
/** A strap over the right shoulder and a flat bag behind the left hip. (Under a cloak only the strap is seen.) */
const LEFT_HIP = SKIRT_COLS * AT_HIPS - 0.33; // (Counted from the front to the right, all the way round: what is less than 0 lies nowhere.)
export function satchel(t: Table, whole = true): void {
  if (whole) bag(t, LEFT_HIP, 0.20, 0.24, 0.19, 0.055, LEATHER, SASH);
  if (whole) t.net([[6, 4]], LEATHER, SASH, (u, v, p) => { const c = u * 2 - 1; p.a = SKIRT; p.x = LEFT_HIP + c * 0.124; p.y = 0.098 + v * (0.125 - 0.03 * Math.abs(c) ** 3); p.z = 0.064 - 0.010 * Math.abs(c) ** 5 + 0.002 * v - (v === 0 ? 0.02 : 0); p.u = u * 0.24; p.v = v * 0.12; p.wear = v === 1 || Math.abs(c) === 1 ? 0.9 : 0.2; }, { thing: true });
  for (const front of [true, false]) t.net([[2, 9], [1, 4]], LEATHER, SASH, (u, v, p) => {
    const w = (u - 0.5) * 0.036, a = front ? mix(0.92, -1.30, v ** 1.05) : mix(PI - 0.85, 2 * PI - 2.0, v), y = front ? mix(1.470, 1.07, v ** 0.92) : mix(1.476, 1.07, v ** 1.05); onRobe(y + (front ? -1 : 1) * w * 0.75, a + w * 4.0, u === 0.5 || t.form ? 0.020 : 0.015, p); hang(p); p.u = v * 0.55; p.v = w; p.wear = u === 0.5 ? 0.1 : 0.8; p.shade = 0.95;
  }, { flip: !front });
}
/** Cords with beads and small plates round the neck, over everything. */
export function beads(t: Table): void {
  for (const [low, n] of [[1.262, 0], [1.222, 1]] as const) t.net([[20, 2], [8, 1]], n ? CORD : BRASS, SASH, (u, v, p) => {
    const a = mix(-1.02, 1.02, u), q = v * 2 - 1, y = mix(1.455, low, bell(a / 1.12) ** 0.8), bead = n ? 0.0035 : 0.0030 + 0.0040 * Math.abs(Math.sin(u * PI * 10)); onRobe(y, a, 0.012 + (Math.abs(q) < 0.5 ? bead : 0), p); p.y += q * bead; hang(p); p.u = u * 0.7; p.v = q * 0.004; p.wear = 0.8;
  });
}
