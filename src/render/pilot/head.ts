// The head: a leather flying cap with flaps over the ears, goggles in brass, and the scarf, wound round the neck and pulled up
// over the nose. Nothing of a face is seen. The scarf's long end is only laid out here; it hangs on the net that swings.
import { noise } from "../../world/noise";
import { bell, CHEST, clamp, ease, HEAD, mix, NECK, TAIL, TAIL_COLS, TAIL_ROWS } from "./form";
import { BRASS, GLASS, LEATHER, SCARF, type Cut, type Point } from "./cut";

const PI = Math.PI, TAU = 2 * PI;
/** The middle of the skull, half as wide, how high its crown is over that, and how far it reaches forward and back. */
const MID = 1.668, WIDE = 0.081, HIGH = 0.106, LOW = 0.118, FRONT = 0.094, BACK = 0.104, Z = 0.004;
/** A place on the head, `off` away from it: seen from its middle at the angle `a` (0 in front, a quarter turn to the right) at height y. */
function onHead(y: number, a: number, off: number, p: Point): void {
  const h = y - MID, t = clamp(h > 0 ? h / HIGH : h / LOW, -1, 1), q = h > 0 ? Math.sqrt(Math.max(0, 1 - t ** 2.25)) : 1 - 0.30 * t * t, s = Math.sin(a), c = Math.cos(a);
  const dx = s * WIDE * q, dz = -c * (c > 0 ? FRONT : BACK) * q, l = Math.hypot(s, c), up = h > 0 ? t : 0;
  p.x = dx + s / l * off * (1 - up * 0.6); p.y = y + off * up; p.z = Z + dz - c / l * off * (1 - up * 0.6); p.a = HEAD;
}
/** Where the cap ends below: over the goggles, under the ears, at the nape. */
const brim = (a: number): number => { const c = Math.cos(a); return c > 0 ? mix(1.712, 1.585, ease(0.62, 0.22, c)) : mix(1.585, 1.572, -c); };

export function layHead(cut: Cut): void {
  const crown = MID + HIGH;
  cut.net([[26, 11], [10, 4], [4, 2]], LEATHER, (u, v, p) => {
    const a = u * TAU, edge = v > 0.97 && !cut.form, t = Math.min(1, v * 1.04), y = crown - (crown - brim(a)) * (1 - Math.cos(Math.min(1, t) * PI / 2)) ** 0.92 * 1.0;
    const seam = 0.0016 * noise(a * 3, y * 30, 551);
    onHead(Math.min(crown, y), a, edge ? -0.004 : 0.004 + seam + 0.0035 * bell((v - 0.93) / 0.07), p);
    p.u = a * 0.085; p.v = y; p.shade = clamp(0.95 + 30 * seam, 0.6, 1) * (edge ? 0.5 : 1); p.wear = 0.75 * bell((v - 0.93) / 0.06) + 0.2 * ease(0.4, 0, v); p.dust = 0.30 * ease(0.55, 0, v);
  }, { closed: true });
  // Its seams stand up like cords: one over the crown, one on either side of that.
  const cord = (a0: number, y0: number, a1: number, y1: number, tilt: number): void => cut.net([[2, 12]], LEATHER, (u, v, p) => {
    const w = (v * 2 - 1), over = PI * (v * (a1 + a0) - a0), h = Math.cos(over), y = MID + (h > 0 ? HIGH : LOW) * h, s = (u - 0.5) * 0.009; void w; void y0; void y1;
    onHead(clamp(y, 1.575, crown), Math.sin(over) < 0 ? PI : 0, 0.0045 + (u === 0.5 ? 0.0032 : 0), p);
    p.x = s + tilt * Math.sqrt(Math.max(0, 1 - ((y - MID) / 0.13) ** 2)); if (tilt) { const k = 1 - 0.45 * (tilt / WIDE) ** 2; p.y = MID + (p.y - MID) * k; p.z = Z + (p.z - Z) * k; }
    p.wear = u === 0.5 ? 0.9 : 0.1; p.shade = u === 0.5 ? 1 : 0.6; p.u = v * 0.4; p.v = s;
  });
  cord(-0.0, 0, 0, 0, 0);
  // Padded rings over the ears.
  cut.both(() => cut.net([[12, 4]], LEATHER, (u, v, p) => {
    const a = u * TAU, r = 0.034 * [1, 0.92, 0.62, 0.3, 0][Math.round(v * 4)], h = [0, 0.012, 0.015, 0.009, 0.008][Math.round(v * 4)];
    p.x = 0.0815 + h; p.y = 1.648 + Math.sin(a) * r * 1.12; p.z = 0.012 + Math.cos(a) * r; p.a = HEAD; p.u = Math.cos(a) * r; p.v = Math.sin(a) * r; p.wear = v > 0.2 && v < 0.6 ? 0.8 : 0.1; p.shade = v === 0 ? 0.55 : v > 0.7 ? 0.7 : 1; p.dust = 0.1;
  }, { closed: true, flip: true }));
  layGoggles(cut);
  layScarf(cut);
}

const LENS = 0.0345, EYE = 1.658;
function layGoggles(cut: Cut): void {
  // A leather pad round the eyes, and the strap round the cap.
  cut.net([[14, 4], [6, 1]], LEATHER, (u, v, p) => {
    const a = mix(-1.28, 1.28, u), rim = v === 0 || v === 1, h = 0.034 - 0.011 * Math.abs(u * 2 - 1) ** 2, y = EYE + 0.003 + (v - 0.5) * 2 * h - 0.012 * bell(a / 0.35) * (v < 0.3 ? -1 : 0);
    onHead(y, a, rim ? 0.0045 : 0.011, p); p.u = a * 0.09 + 0.3; p.v = y; p.wear = rim ? 0 : 0.3; p.shade = rim ? 0.6 : 0.85; p.dust = 0.05;
  }, { flip: true });
  cut.net([[22, 3], [8, 1]], LEATHER, (u, v, p) => {
    const a = mix(1.12, TAU - 1.12, u), k = Math.round(v * 3), w = cut.form ? v * 2 - 1 : [-1, -0.92, 0.92, 1][k], y = EYE + 0.004 + 0.020 * bell((a - PI) / 1.8) + w * 0.0125;
    onHead(y, a, cut.form || k % 3 ? 0.0125 : 0.006, p); p.u = a * 0.09 + 0.7; p.v = y; p.wear = k % 3 ? 0.55 : 0; p.shade = 0.95; p.dust = 0.12;
  }, { flip: true });
  cut.both(() => {
    // Each eye looks a little outwards.
    const turn = 0.24, cx = LENS, cz = Z - FRONT - 0.002, c = Math.cos(turn), s = Math.sin(turn);
    const ring = (size: readonly (readonly [number, number])[], part: number, line: readonly (readonly [number, number, number, number])[]): void => cut.net(size, part, (u, v, p) => {
      const a = u * TAU, [r, h, shade, wear] = line[Math.round(v * (line.length - 1))], x = Math.cos(a) * r, y = Math.sin(a) * r;
      p.x = cx + x * c + s * h; p.y = EYE + y * 0.96; p.z = cz + x * s - c * h; p.a = HEAD; p.shade = shade; p.wear = wear; p.u = a * r; p.v = h;
    }, { closed: true, flip: true });
    if (cut.form === 0) {
      ring([[18, 3]], LEATHER, [[0.036, -0.012, 0.6, 0], [0.0345, 0.004, 0.9, 0.3], [0.0315, 0.009, 1, 0.8], [0.030, 0.010, 0.6, 0]]);
      ring([[18, 7]], BRASS, [[0.0295, 0.006, 0.6, 0], [0.0295, 0.013, 0.9, 0.2], [0.0318, 0.0135, 1, 0.9], [0.0322, 0.0165, 1, 1], [0.0305, 0.0215, 1, 0.9], [0.0275, 0.0225, 1, 1], [0.0265, 0.0205, 0.7, 0.3], [0.0265, 0.017, 0.4, 0]]);
      ring([[18, 3]], GLASS, [[0.0268, 0.0175, 0.7, 0], [0.020, 0.0205, 1, 0], [0.010, 0.0222, 1, 0], [0, 0.0227, 1, 0]]);
    } else if (cut.form === 1) { ring([[], [7, 2]] as never, BRASS, [[0.033, -0.01, 0.8, 0.3], [0.0315, 0.018, 1, 0.8], [0.026, 0.021, 1, 0.8]]); ring([[], [7, 1]] as never, GLASS, [[0.026, 0.021, 1, 0], [0, 0.024, 1, 0]]); }
  });
}

/** Down over the breast, up behind the head: how high the scarf lies round the neck, its upper edge and its lower one. */
const upper = (a: number): number => mix(1.592, 1.576, (1 - Math.cos(a)) / 2) + 0.004 * Math.sin(a * 2 + 1), lower = (a: number): number => mix(1.452, 1.492, (1 - Math.cos(a)) / 2) + 0.006 * Math.sin(a * 3 + 2);
function layScarf(cut: Cut): void {
  // Over the nose: it hangs from the bridge of it, tucked in below.
  cut.net([[16, 8], [6, 3], [2, 1]], SCARF, (u, v, p) => {
    const a = mix(-1.5, 1.5, u), top = mix(1.646, 1.628, Math.abs(u * 2 - 1) ** 1.5), edge = v === 0 && !cut.form, t = cut.form ? v : Math.max(0, (v * 8 - 1) / 7), y = mix(top, 1.535, t) - 0.004 * Math.sin(a * 2.3) * t;
    const nose = 0.021 * bell(a / 0.34) * bell((y - 1.632) / 0.040) + 0.010 * bell(a / 0.7) * bell((y - 1.590) / 0.035), fold = 0.0045 * noise(a * 1.4 + 3, y * 58 - 2.2 * Math.cos(a), 561) + 0.002 * noise(a * 5, y * 90, 562);
    onHead(y, a, edge ? 0.003 : 0.010 + nose + fold, p);
    p.u = a * 0.11; p.v = y * 1.0; p.shade = clamp(0.86 + 40 * fold, 0.45, 1) * mix(1, 0.7, ease(1.57, 1.54, y)); p.wear = v < 0.2 ? 0.6 : 0; p.dust = 0.25;
  });
  // Wound two and a half times round the neck.
  cut.net([[26, 11], [9, 3], [4, 1]], SCARF, (u, v, p) => {
    const a = u * TAU, c = Math.cos(a), hi = upper(a), lo = lower(a), t = clamp(v, 0, 1), coil = Math.abs(Math.sin(PI * 2.5 * t + a * 0.5)) ** 0.55;
    const fold = 0.0055 * noise(a * 2.1 + 5, t * 13 + a * 0.5, 563) + 0.003 * noise(a * 6, t * 21, 564), body = Math.sin(PI * clamp(t * 0.93 + 0.055, 0, 1)) ** 0.6;
    const r = (0.074 + (c > 0 ? 0.018 * c : 0.010 * -c)) + 0.034 * body + 0.012 * coil * body + fold + 0.012 * t;
    p.x = Math.sin(a) * r * 1.02; p.y = mix(hi, lo, t); p.z = 0.014 - c * r;
    if (t < 0.5) { p.a = NECK; p.b = HEAD; p.w = 0.75 * (1 - 2 * t) + 0.1; } else { p.a = NECK; p.b = CHEST; p.w = clamp((t - 0.5) * 2.2, 0, 1); }
    p.u = a * 0.13; p.v = t * 0.24 + a * 0.012; p.shade = clamp((0.55 + 0.45 * coil) * (0.9 + 30 * fold), 0.3, 1) * mix(0.75, 1, ease(0, 0.2, t)) * mix(1, 0.7, ease(0.85, 1, t)); p.dust = 0.22 * (1 - Math.abs(t * 2 - 1)) + 0.1;
  }, { closed: true });
  // The long end: thick where it comes out from under the rest, then one cloth in long folds, and a fringe.
  const cols = TAIL_COLS - 1, rows = TAIL_ROWS - 1;
  cut.net([[6, 22], [2, 8], [1, 3]], SCARF, (u, v, p) => {
    p.a = TAIL; p.x = u * cols; p.y = v * rows * 0.985; p.z = mix(0.016, 0.011, v) * Math.sin(u * 9.5 + v * 3.1) * (1 - 0.5 * v) + 0.005 * noise(u * 3, v * 9, 565);
    p.u = u * 0.15; p.v = v * 0.95; p.shade = clamp(0.85 + 9 * p.z, 0.5, 1) * mix(0.6, 1, ease(0, 0.08, v)); p.wear = Math.max(ease(0.92, 1, v), 0.4 * ease(0.1, 0, Math.min(u, 1 - u))); p.dust = 0.18 + 0.2 * v;
  });
  if (cut.form === 0) for (let k = 0; k < 9; k++) cut.net([[1, 1]], SCARF, (u, v, p) => { p.a = TAIL; p.x = (k + 0.18 + 0.64 * u * (1 - 0.5 * v)) / 9 * cols; p.y = rows * 0.98 + v * (0.30 + 0.12 * noise(k * 1.7, 2, 566)); p.z = 0.004 * Math.sin(k * 2.4); p.u = u * 0.01 + k * 0.016; p.v = 0.95 + v * 0.03; p.wear = 0.7; p.dust = 0.4; });
}
