// Somebody who is no pilot: a robe down to the knees, a mantle over the shoulders with a deep hood, a wrapped face of which only the eyes are seen, a satchel, and a long stick. Made of the same body as the
// pilots, with the same joints and the same stuff, so that one shader draws them all.
import { noise } from "../../world/noise";
import { hang, laySkirts, laySleeves, onTrunk, sides } from "./coat";
import { CAP, FLEECE, GLASS, GLOVE, LEATHER, SCARF, WOOL, WRAP, type Cut, type Point } from "./cut";
import { ALONG, ARM, bell, CHEST, clamp, COLLAR, EACH, ease, ELBOW, FLARE, HEAD, mix, NECK, SHOULDER, SHOULDERS, UPPER } from "./form";
import { pouch } from "./gear";
import { layScarf, onHead } from "./head";
import { layHands, layLegs } from "./limbs";

const PI = Math.PI, TAU = 2 * PI;
/** The stick, from the fist that holds it: so far down to its tip and up to its head (m). */
export const DOWN = 1.12, UP = 0.50;

export function layWanderer(cut: Cut): void {
  // The robe: undyed wool, girt with a sash.
  cut.net([[24, 9], [10, 5], [5, 2]], WOOL, (u, v, p) => {
    const a = u * TAU, y = mix(1.0, 1.51, v), fold = 0.0045 * noise(a * 5 + 3, y * 7, 701); onTrunk(y, a, 0.003 + fold, p); hang(p); sides(p, EACH); p.u = a * 0.17; p.v = y; p.shade = clamp(0.9 + 40 * fold, 0.5, 1); p.dust = 0.25 + 0.4 * ease(1.1, 1.0, y); p.wear = 0.2;
  }, { closed: true, flip: true });
  laySleeves(cut, WOOL); laySkirts(cut, WOOL, false);
  cut.net([[24, 5], [10, 2]], WRAP, (u, v, p) => { const a = u * TAU, y = mix(1.035, 1.122, v) + 0.010 * Math.sin(a + 0.6), roll = Math.abs(Math.sin(v * PI * 2.5)); onTrunk(1.075, a, v === 0 || v === 1 ? 0.004 : 0.012 + 0.008 * roll, p); p.y = y; hang(p); p.u = a * 0.4; p.v = y * 1.6; p.shade = 0.6 + 0.4 * roll; p.dust = 0.25; p.wear = 0.3 * roll; }, { closed: true, flip: true });
  layMantle(cut); layHood(cut); layScarf(cut); layHands(cut); layLegs(cut);
  pouch(cut, -2.05, 0.955, 0.235, 0.185, 0.055, 0.022, true); if (!cut.form) pouch(cut, 1.25, 1.02, 0.080, 0.100, 0.040, 0.014);
  // The strap of the satchel over the right shoulder, over the mantle.
  for (const front of [true, false]) cut.net([[2, 9], [1, 4]], LEATHER, (u, v, p) => {
    const w = (u - 0.5) * 0.040, a = front ? mix(0.95, -1.32, v ** 1.05) : mix(PI - 0.85, 2 * PI - 2.1, v), y = front ? mix(1.470, 1.075, v ** 0.92) : mix(1.478, 1.075, v ** 1.05);
    onTrunk(y + (front ? -1 : 1) * w * 0.75, a + w * 4.0, mix(0.044, 0.020, ease(0.45, 0.8, v)) + (u === 0.5 ? 0.003 : 0), p); hang(p); p.u = v * 0.55; p.v = w; p.wear = u === 0.5 ? 0.1 : 0.85; p.shade = 0.95; p.dust = 0.2;
  }, { steps: true });
  layStick(cut);
}

/** Over breast and back a yoke, and over each arm a wide short sleeve of the same cloth: together they lie like one round mantle that goes along with the arms. */
function layMantle(cut: Cut): void {
  const folds = (a: number, y: number): number => 0.011 * noise(a * 2.1 + 4, y * 2.6, 711) + 0.005 * noise(a * 5.5, y * 5, 712);
  cut.net([[26, 8], [12, 3], [6, 1]], SCARF, (u, v, p) => {
    // Longer before the breast and between the shoulders, short where the arms come out.
    const a = u * TAU, side = Math.abs(Math.sin(a)), hem = mix(mix(1.205, 1.120, (1 - Math.cos(a)) / 2), 1.335, ease(0.62, 0.97, side)) + 0.012 * noise(a * 3, 1.7, 713), rim = v === 1 && !cut.form, y = mix(1.512, hem, v), fold = folds(a, y) * ease(0, 0.4, v);
    onTrunk(y, a, (rim ? 0.010 : mix(0.014, 0.034, ease(0, 0.6, v))) + fold, p); hang(p); sides(p, EACH); if (p.b === NECK) p.w *= 0.6;
    p.u = a * 0.17; p.v = 1.6 - y; p.shade = clamp(0.9 + 16 * fold, 0.45, 1) * mix(0.6, 1, ease(0, 0.12, v)); p.wear = v > 0.9 ? 0.9 : 0.1; p.dust = 0.30 * ease(0.5, 0, v) + 0.35 * ease(0.8, 1, v);
  }, { closed: true, flip: true });
  cut.both((side) => cut.net([[14, 7], [7, 3], [4, 1]], SCARF, (u, v, p) => {
    const s = mix(-0.115, 0.262, v), a = u * TAU, ahead = Math.cos(a), over = Math.sin(a), fold = 0.012 * noise(a * 1.5 + side * 4, s * 7, 714) * ease(-0.05, 0.12, s) + 0.004 * noise(a * 4, s * 15, 715), rim = v === 1 && !cut.form;
    const lie = mix(PI / 2, 24 * PI / 180, ease(-0.055, 0.045, s)), r = mix(0.052, 0.098, ease(-0.11, 0.20, s)) + 0.010 * Math.max(0, over) + fold - (rim ? 0.022 : 0), x = s < 0 ? s * 0.97 : ALONG[0] * s, y = (s < 0 ? s * -0.10 : ALONG[1] * s) - 0.008 * ease(0.06, -0.02, s);
    // (Below, towards the body, it hangs down off the arm.)
    const slack = 0.060 * Math.max(0, -over) ** 1.5 * ease(0.02, 0.22, s);
    p.x = SHOULDERS[0] + x + Math.cos(lie) * over * r; p.y = SHOULDERS[1] + y + Math.sin(lie) * over * r + 0.016 * ease(-0.115, 0.0, s) - slack; p.z = SHOULDERS[2] - ahead * r * 1.10;
    if (s < -0.02) { p.a = COLLAR; p.b = SHOULDER; p.w = ease(-0.07, 0.02, s); } else if (s < 0.12) { p.a = SHOULDER; p.b = UPPER; p.w = ease(-0.02, 0.10, s); } else { p.a = UPPER; p.b = ELBOW; p.w = 0.3 * ease(ARM - 0.12, ARM, s); }
    p.u = a * 0.09 + 2; p.v = s + side; p.shade = clamp(0.92 + 18 * fold, 0.45, 1) * mix(0.55, 1, ease(-0.115, -0.05, s)) * (1 - 0.4 * Math.max(0, -over)); p.wear = v > 0.85 ? 0.85 : 0; p.dust = 0.35 * Math.max(0, over) * ease(0.15, 0, s) + 0.1;
  }, { closed: true }));
}

/** How the hood lies, from its rim before the face to its point behind: how far back; half as wide; how high its top is and how low its bottom. */
const LINE = [[0, -0.122, 0.100, 1.786, 1.500], [0.14, -0.100, 0.110, 1.800, 1.490], [0.38, -0.030, 0.118, 1.812, 1.480], [0.62, 0.062, 0.108, 1.782, 1.480], [0.82, 0.128, 0.066, 1.706, 1.490], [1, 0.186, 0.001, 1.566, 1.562]] as const;
function layHood(cut: Cut): void {
  const line = (v: number, k: number): number => { let i = 0; while (i < LINE.length - 2 && v > LINE[i + 1][0]) i++; const a = LINE[i], b = LINE[i + 1], t = clamp((v - a[0]) / (b[0] - a[0]), 0, 1), p = LINE[Math.max(0, i - 1)], q = LINE[Math.min(LINE.length - 1, i + 2)], m0 = (b[k] - p[k]) / 2, m1 = (q[k] - a[k]) / 2; return a[k] * (2 * t ** 3 - 3 * t * t + 1) + m0 * (t ** 3 - 2 * t * t + t) + b[k] * (3 * t * t - 2 * t ** 3) + m1 * (t ** 3 - t * t); };
  /** A place on it: `u` round the rim from below the left cheek over the crown to below the right one. */
  const on = (u: number, v: number, off: number, p: Point): void => {
    const a = (u * 2 - 1) * PI * 0.80, wide = line(v, 2), top = line(v, 3), low = line(v, 4), mid = (top + low) / 2, tall = (top - low) / 2, s = Math.sin(a), c = Math.cos(a);
    // (Folds run from the crown down to the shoulders; its peak hangs a little to one side.)
    const fold = 0.0120 * noise(s * 2.4 + 5, v * 6.5 + 0.6 * c, 721) * ease(0.03, 0.3, v) + 0.0045 * noise(s * 6, v * 13, 722), more = off + fold, over = 0.046 * c * bell(v / 0.35);
    p.x = s * (wide + more) + 0.016 * ease(0.6, 1, v); p.y = mid + c * (tall + more); p.z = line(v, 1) - over + 0.075 * ease(0.7, -0.8, c) * (1 - v) ** 2; p.a = HEAD; p.b = p.y < 1.53 ? CHEST : NECK; p.w = p.y < 1.53 ? ease(1.56, 1.49, p.y) * 0.75 : ease(1.64, 1.53, p.y) * 0.6;
    p.u = a * 0.13; p.v = v * 0.42; p.shade = clamp(0.9 + 22 * fold, 0.4, 1); p.dust = 0.42 * Math.max(0, c) ** 2 + 0.12;
  };
  cut.net([[22, 13], [10, 5], [5, 2]], SCARF, (u, v, p) => { on(u, v, 0, p); p.wear = v < 0.03 ? 0.9 : 0.1; }, { flip: true });
  // Its rim is turned in, and farther inside it gets dark.
  cut.net([[22, 3], [10, 1]], SCARF, (u, v, p) => { on(u, v * 0.13, -0.010 * Math.sin(PI / 2 * Math.min(1, v * 3)), p); p.shade *= mix(0.8, 0.3, v); p.wear = v === 0 ? 0.8 : 0; });
  // A cap of felt under it.
  cut.net([[14, 5], [7, 2], [4, 1]], CAP, (u, v, p) => { const a = u * TAU, front = Math.cos(a), low = front > 0 ? mix(1.600, 1.722, ease(0.15, 0.7, front)) : 1.58, crown = 1.774; onHead(Math.min(crown, crown - (crown - low) * (1 - Math.cos(v * PI / 2)) ** 0.92), a, 0.005 + 0.002 * noise(a * 5, v * 8, 723), p); p.u = a * 0.085; p.v = v * 0.2; p.shade = 0.35; p.dust = 0; }, { closed: true });
  layFace(cut);
}

/** Where the eyes are: so far to the side, so high; and half as wide and as high as one of them is open. */
const EYE = { x: 0.0315, y: 1.6655, wide: 0.0150, high: 0.0064 } as const;
/** What is seen of a face between the cloth over the forehead and the one over the nose: a brow, the bridge of a nose, and in its shadow two eyes that catch a little of the light. */
function layFace(cut: Cut): void {
  // A band of undyed wool, wound over the forehead: the last turn lies slanting over the one before.
  cut.net([[18, 5], [8, 1], [4, 1]], WRAP, (u, v, p) => {
    const a = mix(-1.55, 1.55, u), low = 1.6865 + 0.006 * Math.sin(a * 1.3 + 0.5) + 0.004 * Math.abs(a), y = mix(1.750, low, v), roll = Math.sin(PI * ((v * 2.0 + a * 0.16 + 1) % 1)) ** 0.6, rim = v === 1 && !cut.form;
    onHead(y, a, rim ? 0.004 : 0.0085 + 0.0055 * roll + 0.0015 * noise(a * 5, v * 6, 731), p); p.u = a * 0.36; p.v = y; p.shade = mix(0.55, 0.95, v) * (0.75 + 0.25 * roll) * (rim ? 0.6 : 1); p.wear = 0.4 * roll; p.dust = 0.12;
  }, { flip: true });
  // The skin round the eyes: how far it stands out over the head at a place.
  const skin = (a: number, y: number): number => { const s = Math.abs(a); return 0.0050 + 0.0060 * bell((y - 1.6860) / 0.016) * bell((s - 0.36) / 0.45) + 0.0165 * bell(s / 0.24) * mix(1, 0.62, ease(1.640, 1.690, y)) - 0.0060 * bell((s - 0.37) / 0.26) * bell((y - EYE.y) / 0.019) + 0.0040 * bell((s - 0.58) / 0.35) * bell((y - 1.640) / 0.020); };
  cut.net([[24, 7], [8, 2], [4, 1]], GLOVE, (u, v, p) => {
    const a = mix(-1.18, 1.18, u), y = mix(1.7000, 1.6240, v), s = Math.abs(a); onHead(y, a, skin(a, y), p); p.u = a * 0.09 + 0.4; p.v = y;
    p.shade = mix(0.60, 0.95, ease(1.690, 1.640, y)) * (1 - 0.45 * bell((s - 0.37) / 0.24) * bell((y - EYE.y - 0.004) / 0.016)); p.wear = 0.55 * bell(s / 0.13) * ease(1.690, 1.655, y); p.dust = 0.10;
  }, { flip: true });
  if (cut.form < 2) cut.both(() => {
    // An almond of white, not white at all out here; the dark of the eye before it, wet; and a lid that hangs over both.
    const at = (x: number, y: number, off: number, p: Point): void => { const a = Math.asin(clamp((EYE.x + x) / 0.0815, -1, 1)); onHead(EYE.y + y, a, 0.0015 + off, p); };
    if (!cut.form) cut.net([[10, 1]], FLEECE, (u, v, p) => { const b = u * TAU, x = Math.cos(b) * (1 - v), y = Math.sin(b) * (1 - v); at(x * EYE.wide, y * EYE.high * (1 - 0.35 * x * x), 0.0030 * (1 - x * x) + 0.0012 * v, p); p.u = x * 0.01; p.v = y * 0.01; p.shade = 0.50 - 0.20 * Math.max(0, y); }, { closed: true, flip: true, steps: true });
    cut.net([[8, 2], [5, 1]], GLASS, (u, v, p) => { const b = u * TAU, k = cut.form ? 1.25 : 1, x = Math.cos(b) * (1 - v) * 0.0068 * k, y = Math.sin(b) * (1 - v) * 0.0060 * k; at(x, y - 0.0002, 0.0044 + 0.0016 * (1 - (1 - v) ** 2), p); p.shade = 0.8; }, { closed: true, flip: true });
    if (!cut.form) for (const up of [1, -1]) cut.net([[7, 2]], GLOVE, (u, v, p) => { const x = mix(-1.15, 1.15, u), y = up * EYE.high * (1 - 0.35 * x * x) * mix(up > 0 ? 0.62 : 0.86, 2.0, v) * (Math.abs(x) > 1 ? 0.4 : 1); at(x * EYE.wide, y, v === 0 ? 0.0036 : v < 1 ? 0.0058 : 0.0020, p); p.u = x * 0.015; p.v = y; p.shade = up > 0 ? mix(0.25, 0.5, v) : mix(0.35, 0.6, v); }, { flip: up < 0, steps: true });
  });
}

/** A stick from the root of some thorn: not quite straight, with knots, smooth where hands have held it, bound with a cord, and worn round at its foot. */
function layStick(cut: Cut): void {
  cut.net([[7, 22], [5, 9], [3, 2]], GLOVE, (u, v, p) => {
    const a = u * TAU, y = mix(-DOWN, UP, v), end = Math.min(1, v * 26, (1 - v) * 16) ** 0.5, knot = 0.0045 * bell((((y * 4.3 + 0.2) % 1 + 1) % 1 - 0.5) / 0.16) * (0.5 + 0.5 * Math.sin(a + y * 9)), head = 0.010 * bell((y - UP + 0.03) / 0.05), r = end * (mix(0.0125, 0.0165, v) + knot + head);
    p.x = Math.cos(a) * r + 0.012 * Math.sin(y * 3.1 + 0.4) - 0.012 * Math.sin(0.4) + 0.006 * Math.sin(y * 7.7); p.y = y; p.z = Math.sin(a) * r + 0.010 * Math.sin(y * 2.6 + 2) - 0.010 * Math.sin(2); p.a = FLARE; p.u = a * 0.016; p.v = y; p.wear = 0.35 * bell(y / 0.25) + 0.4 * ease(0.92, 1, v) + (knot > 0.003 ? 0.5 : 0); p.shade = 0.9 - 60 * Math.max(0, 0.002 - knot); p.dust = 0.75 * ease(-0.75, -DOWN, y);
  }, { closed: true, flip: true });
  if (!cut.form) cut.net([[7, 12]], WRAP, (u, v, p) => { const a = u * TAU, y = mix(0.075, 0.185, v), r = 0.0185 + 0.0025 * Math.abs(Math.sin(v * PI * 11 + a / 2)); p.x = Math.cos(a) * r + 0.012 * Math.sin(y * 3.1 + 0.4) - 0.012 * Math.sin(0.4) + 0.006 * Math.sin(y * 7.7); p.y = y; p.z = Math.sin(a) * r; p.a = FLARE; p.u = a * 0.05; p.v = y * 3; p.shade = 0.8; p.dust = 0.3; }, { closed: true, flip: true });
}
