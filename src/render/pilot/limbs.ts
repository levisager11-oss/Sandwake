// Hands and legs: gauntlets with wide cuffs, breeches, wraps round the calves, and boots that have walked far.
import { noise } from "../../world/noise";
import { ALONG, ANKLE, ARM, BALL, bell, clamp, CUFF, ease, FINGER, FINGERS, FOOT, FORE, FOREARM, HAND, HIP, KNEE, mix, PALM, SHIN, SHOULDERS, table, THIGH, THUMB, TIPS, TOES } from "./form";
import { BOOT, GLOVE, LEATHER, SOLE, WOOL, WRAP, type Cut, type Point } from "./cut";

const PI = Math.PI, TAU = 2 * PI, WRIST = ARM + FOREARM, [dx, dy] = ALONG;
/** A place on the right arm: `s` along it from the shoulder, `ahead` to the front (where the thumb is), `palm` towards the body. */
function onArm(s: number, ahead: number, palm: number, p: Point): void { p.x = SHOULDERS[0] + dx * s + dy * palm; p.y = SHOULDERS[1] + dy * s - dx * palm; p.z = SHOULDERS[2] - ahead; }

const GAUNTLET = [[-0.150, 0.071], [-0.140, 0.072], [-0.10, 0.064], [-0.055, 0.052], [-0.02, 0.042], [0.0, 0.037]] as const, wide = [0];
export function layHands(cut: Cut): void {
  cut.both((side) => {
    cut.net([[12, 5], [6, 2]], GLOVE, (u, v, p) => {
      const a = u * TAU, inside = v === 0 && !cut.form, s = inside ? -0.12 : mix(-0.150, 0.004, cut.form ? v : (v * 5 - 1) / 4), fold = 0.002 * noise(a * 1.5, s * 70 + side * 3, 571);
      const r = (inside ? 0.060 : table(GAUNTLET, s, wide)[0]) + fold; onArm(WRIST + s, Math.cos(a) * r * 1.04, Math.sin(a) * r * mix(0.98, 0.78, ease(-0.05, 0, s)), p);
      p.a = FORE; p.b = s > -0.03 ? HAND : CUFF; if (s > -0.03) p.a = CUFF; p.w = s > -0.03 ? ease(-0.03, 0.01, s) : ease(-0.16, -0.05, s);
      p.u = a * 0.06; p.v = s; p.shade = inside ? 0.25 : clamp(0.95 + 40 * fold, 0.6, 1); p.wear = v > 0 && v < 0.3 ? 0.9 : 0.1; p.dust = 0.2;
    }, { closed: true, flip: true });
    // The hand itself: flat, broadest at the knuckles.
    const mitten = cut.form > 0;
    cut.net([[8, 4], [5, 3], [3, 2]], GLOVE, (u, v, p) => {
      const a = u * TAU, far = mitten ? 0.165 : PALM + 0.012, s = cut.form > 1 ? mix(-0.12, far, v) : v * far, t = s / PALM, w = mitten ? 0.040 * Math.sqrt(1 - ease(0.6, 1.02, v) * 0.95) : mix(0.031, 0.044, ease(0, 0.6, t)) * (v === 1 ? 0.88 : 1), h = mitten ? 0.020 * Math.sqrt(1 - ease(0.7, 1.02, v) * 0.95) : mix(0.026, 0.0165, ease(0, 0.95, t)) * (v === 1 ? 0.6 : 1);
      onArm(WRIST + s, Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * w, Math.sin(a) * h + 0.002 * bell((t - 0.5) / 0.5), p);
      p.a = HAND; p.b = FINGERS; p.w = ease(PALM - 0.012, PALM + 0.02, s); p.u = Math.cos(a) * 0.05; p.v = s; p.shade = 0.95; p.wear = 0.45 * bell((t - 0.98) / 0.12) * Math.max(0, -Math.sin(a)); p.dust = 0.15;
    }, { closed: true, flip: true });
    if (mitten) return;
    [0.0315, 0.0108, -0.0102, -0.0305].forEach((ahead, k) => {
      const long = [0.080, 0.088, 0.083, 0.066][k], thick = [0.0118, 0.0122, 0.0116, 0.0104][k];
      cut.net([[5, 4]], GLOVE, (u, v, p) => {
        const a = u * TAU, s = -0.012 + (long + 0.012) * [0, 0.47, 0.60, 0.91, 1][Math.round(v * 4)], r = thick * [1.0, 1.0, 1.0, 0.84, 0.08][Math.round(v * 4)];
        onArm(WRIST + PALM + s - 0.004 * Math.abs(k - 1), ahead + Math.cos(a) * r, Math.sin(a) * r * 1.05, p);
        p.a = FINGERS; p.b = TIPS; p.w = ease(FINGER - 0.012, FINGER + 0.012, s); p.u = a * 0.012 + k * 0.05; p.v = s; p.shade = 0.65 + 0.35 * Math.abs(Math.sin(a)); p.wear = 0.7 * bell((s - FINGER) / 0.014) * Math.max(0, -Math.sin(a)) + (v > 0.8 ? 0.35 : 0); p.dust = 0.12;
      }, { closed: true, flip: true, steps: true });
    });
    cut.net([[6, 4]], GLOVE, (u, v, p) => {
      const a = u * TAU, t = [0, 0.32, 0.62, 0.90, 1][Math.round(v * 4)], s = t * 0.080, r = [0.020, 0.0172, 0.0142, 0.0112, 0.0008][Math.round(v * 4)];
      // Out from the root of the hand, forwards, and a little before the palm.
      const c = Math.cos(a) * r, q = Math.sin(a) * r; onArm(WRIST + 0.012 + s * 0.74 - c * 0.62, 0.018 + s * 0.62 + c * 0.74, 0.008 + s * 0.28 + q, p);
      p.a = HAND; p.b = THUMB; p.w = ease(0.0, 0.022, s); p.u = a * 0.014 + 0.3; p.v = s; p.shade = 0.9; p.wear = 0.4 * bell((t - 0.55) / 0.15); p.dust = 0.12;
    }, { closed: true, flip: true, steps: true });
  });
}

/** Height; how thick; how far back its middle lies. */
const BREECH = [[0.46, 0.055, 0.004], [0.49, 0.062, 0.000], [0.525, 0.071, -0.004], [0.58, 0.077, -0.002], [0.70, 0.084, 0.000], [0.82, 0.088, 0.003], [0.96, 0.092, 0.006]] as const;
const CALF = [[0.20, 0.047, 0.012], [0.27, 0.051, 0.014], [0.34, 0.058, 0.016], [0.41, 0.062, 0.013], [0.465, 0.059, 0.004], [0.49, 0.054, 0.000]] as const;
/** Along the foot from the heel to the toes: half as wide, how high; how high over the ground its middle is. */
const LAST = [[-0.076, 0.012, 0.030], [-0.068, 0.026, 0.066], [-0.045, 0.034, 0.095], [-0.005, 0.0355, 0.102], [0.035, 0.0360, 0.097], [0.075, 0.0420, 0.079], [0.118, 0.0475, 0.063], [0.158, 0.0460, 0.056], [0.186, 0.0370, 0.047], [0.201, 0.021, 0.032]] as const;
const out2 = [0, 0];
export function layLegs(cut: Cut): void {
  const X = 0.094;
  cut.both((side) => {
    cut.net([[9, 6], [6, 3], [3, 2]], WOOL, (u, v, p) => {
      const a = u * TAU, y = mix(0.955, cut.form > 1 ? 0.06 : 0.465, v), [r0, back] = table(BREECH, y, out2), fold = 0.007 * noise(a * 1.2 + side * 3, y * 26, 581) * (0.4 + bell((y - 0.55) / 0.12)), r = r0 + fold;
      p.x = X - 0.002 + Math.sin(a) * r * 1.02; p.y = y; p.z = back - Math.cos(a) * r;
      if (y > 0.80) { p.a = THIGH; p.b = HIP; p.w = ease(0.84, 0.97, y); } else if (y > 0.507) { p.a = THIGH; p.b = KNEE; p.w = ease(0.62, 0.50, y); } else { p.a = KNEE; p.b = SHIN; p.w = ease(0.52, 0.42, y); }
      // (From very far off it is one piece down to the boot.)
      p.u = a * 0.085; p.v = y; p.shade = clamp(0.88 + 13 * fold, 0.4, 1) * mix(1, 0.55, ease(0.6, 0.9, y)); p.dust = 0.25 + 0.3 * ease(0.65, 0.48, y); p.wear = 0.4 * bell((y - 0.51) / 0.06) * Math.max(0, Math.cos(a));
    }, { closed: true });
    cut.net([[10, 5], [6, 2]], WRAP, (u, v, p) => {
      const a = u * TAU, y = mix(0.478, 0.215, v), [r, back] = table(CALF, y, out2);
      p.x = X + Math.sin(a) * r; p.y = y; p.z = back - Math.cos(a) * r; p.a = KNEE; p.b = SHIN; p.w = ease(0.52, 0.44, y); p.u = u; p.v = y; p.shade = mix(1, 0.6, ease(0.44, 0.48, y)); p.dust = mix(0.60, 0.30, ease(0.2, 0.45, y));
    }, { closed: true });
    // The shaft of the boot, open at the top, with the tongue and laces in front.
    cut.net([[10, 6], [6, 2]], BOOT, (u, v, p) => {
      const a = u * TAU, inside = v === 0 && !cut.form, y = inside ? 0.235 : mix(0.262, 0.085, cut.form ? v : (v * 6 - 1) / 5), t = ease(0.27, 0.09, y), front = Math.max(0, Math.cos(a)), crease = 0.0030 * noise(a * 1.1 + 2, y * 62, 582) * bell((y - 0.135) / 0.07);
      const r = (inside ? 0.050 : mix(0.0585, 0.0440, ease(0.27, 0.15, y))) + crease + (y > 0.245 ? 0.002 : 0);
      p.x = X + Math.sin(a) * r * mix(1, 0.86, t); p.y = y + 0.006 * Math.cos(a) * (1 - t); p.z = mix(0.013, 0.006, t) - Math.cos(a) * (r * mix(1, 1.18, t) + 0.018 * front * t);
      p.a = SHIN; p.b = FOOT; p.w = ease(0.165, 0.095, y); p.u = a * 0.05; p.v = y; p.shade = inside ? 0.3 : clamp(0.95 + 40 * crease, 0.5, 1); p.wear = v > 0 && v < 0.2 ? 0.9 : 0.25 * front; p.dust = mix(0.26, 0.16, ease(0.05, 0.26, y));
    }, { closed: true });
    if (cut.form === 0) for (let k = 0; k < 4; k++) cut.net([[3, 1]], LEATHER, (u, v, p) => {
      const a = mix(-0.55, 0.55, u), y = 0.228 - k * 0.030 + (v - 0.5) * 0.008 + 0.006 * (k % 2 ? 1 : -1) * (u - 0.5), r = mix(0.0585, 0.0440, ease(0.27, 0.15, y)), t = ease(0.27, 0.09, y);
      p.x = X + Math.sin(a) * r * mix(1, 0.86, t); p.y = y; p.z = mix(0.013, 0.006, t) - Math.cos(a) * (r * mix(1, 1.18, t) + 0.018 * Math.max(0, Math.cos(a)) * t) - 0.0035; p.a = SHIN; p.b = FOOT; p.w = ease(0.165, 0.095, y); p.u = u * 0.1; p.v = v * 0.01; p.wear = 0.5; p.dust = 0.6; p.shade = 0.8;
    });
    // The foot: from the heel over the instep to a round cap.
    const n = LAST.length - 1, z = (s: number): number => 0.004 - s;
    const foot = (s: number): number[] => table(LAST, s, out2);
    cut.net([[10, 9], [5, 4], [3, 2]], BOOT, (u, v, p) => {
      const s = mix(LAST[0][0], LAST[n][0], cut.form ? v : 0.5 - 0.5 * Math.cos(v * PI * 0.94 + 0.1)), [w, high] = foot(s), a = u * TAU, c = Math.cos(a), q = Math.sin(a), cap = 0.0022 * ease(0.128, 0.134, s), crease = 0.0028 * noise(s * 95, 4 + side, 583) * bell((s - 0.105) / 0.035) * Math.max(0, c);
      const flat = SOLE_UP + 0.004, mid = (high + flat) / 2, tall = (high - flat) / 2;
      p.x = X + side0(s) + q * (w + cap) * (c < 0 ? 1 : (1 - 0.18 * c * c)); p.y = Math.max(flat - 0.001, mid + Math.sign(c) * Math.abs(c) ** (c < 0 ? 0.45 : 0.9) * tall + (c > 0 ? cap + crease : 0)); p.z = z(s);
      p.a = FOOT; p.b = TOES; p.w = ease(BALL - 0.030, BALL + 0.022, s + 0.008); p.u = q * w; p.v = s + 0.3; p.shade = clamp(0.95 + 50 * crease, 0.5, 1) * (c < -0.5 ? 0.6 : 1); p.wear = 0.75 * ease(0.150, 0.198, s) + 0.5 * Math.max(0, crease * 300); p.dust = 0.24 + 0.45 * Math.max(0, -c) ** 1.5;
    }, { closed: true });
    // Its sole stands out a little all round; under the heel it is thicker.
    if (cut.form < 2) cut.net([[16, 3], [6, 2]], SOLE, (u, v, p) => {
      const a = u * TAU, along = Math.cos(a), q = Math.sin(a), s = 0.0625 + 0.1415 * Math.sign(along) * Math.abs(along) ** 0.62, w = foot(clamp(s, LAST[0][0] + 0.006, LAST[n][0] - 0.004))[0] + 0.004, k = Math.round(v * (cut.form ? 2 : 3)) + 1;
      const middle = k === 4 || (cut.form && k === 3) ? 1 : 0, low = mix(0.0, mix(0.0125, 0.012 * ease(0.160, 0.204, s), ease(0.045, 0.085, s)), ease(-0.022, -0.014, s)), x = Math.sign(q) * Math.min(w, Math.abs(q) * 0.25);
      p.x = X + side0(s) + (middle ? 0 : x) - (k === 1 ? Math.sign(q) * 0.004 : 0); p.z = z(s); p.y = k === 1 ? SOLE_UP + 0.005 : k === 2 ? SOLE_UP - 0.002 : low;
      p.a = FOOT; p.b = TOES; p.w = ease(BALL - 0.030, BALL + 0.022, s + 0.008); p.u = s; p.v = q * 0.04; p.shade = k > 2 ? 0.55 : 0.9; p.wear = k === 2 ? 0.5 : 0; p.dust = k > 2 ? 0.8 : 0.45;
    }, { closed: true, steps: true });
  });
}
/** The top of the sole over the ground, and how a foot curves inwards. */
const SOLE_UP = 0.022, side0 = (s: number): number => 0.004 * ease(-0.02, 0.10, s) - 0.012 * ease(0.10, 0.20, s);
void ANKLE; void THIGH;
