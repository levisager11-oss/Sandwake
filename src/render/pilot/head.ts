// The head: a leather flying cap with flaps over the ears, goggles in brass, and the scarf, wound round the neck and pulled up
// over the nose. Nothing of a face is seen. The scarf's long end is only laid out here; it hangs on the net that swings.
import { noise } from "../../world/noise";
import { bell, CHEST, clamp, ease, HEAD, mix, NECK, TAIL, TAIL_COLS, TAIL_ROWS } from "./form";
import { BRASS, CAP, FLEECE, GLASS, LEATHER, SCARF, type Cut, type Point } from "./cut";

const PI = Math.PI, TAU = 2 * PI;
/** The middle of the skull, half as wide, how high its crown is over that, and how far it reaches forward and back. */
const MID = 1.668, WIDE = 0.081, HIGH = 0.106, LOW = 0.118, FRONT = 0.094, BACK = 0.104, Z = 0.004;
/** A place on the head, `off` away from it: seen from its middle at the angle `a` (0 in front, a quarter turn to the right) at height y. */
export function onHead(y: number, a: number, off: number, p: Point): void {
  const h = y - MID, t = clamp(h > 0 ? h / HIGH : h / LOW, -1, 1), q = h > 0 ? Math.sqrt(Math.max(0, 1 - t ** 2.25)) : 1 - 0.30 * t * t, s = Math.sin(a), c = Math.cos(a);
  const dx = s * WIDE * q, dz = -c * (c > 0 ? FRONT : BACK) * q, l = Math.hypot(s, c), up = h > 0 ? t : 0;
  p.x = dx + s / l * off * (1 - up * 0.6); p.y = y + off * up; p.z = Z + dz - c / l * off * (1 - up * 0.6); p.a = HEAD;
}
/** Where the cap ends below: over the goggles, under the ears, at the nape. */
const brim = (a: number): number => { const c = Math.cos(a); return c > 0 ? mix(1.700, 1.588, ease(0.66, 0.20, c)) : mix(1.588, 1.574, -c); };

export function layHead(cut: Cut): void {
  const crown = MID + HIGH;
  cut.net([[20, 8], [10, 4], [4, 2]], CAP, (u, v, p) => {
    const a = u * TAU, y = crown - (crown - brim(a)) * (1 - Math.cos(v * PI / 2)) ** 0.92, seam = 0.0022 * noise(a * 2.2, y * 26, 551) + 0.0012 * noise(a * 6, y * 60, 552);
    // (Sewn from six pieces: each is a little full between its seams.)
    const full = 0.0022 * Math.abs(Math.sin(a * 1.5)) * bell(v - 0.45);
    onHead(Math.min(crown, y), a, 0.004 + seam + full, p);
    p.u = a * 0.085; p.v = y; p.shade = clamp(0.95 + 34 * seam, 0.55, 1); p.wear = 0.35 * ease(0.45, 0, v); p.dust = 0.32 * ease(0.6, 0, v);
  }, { closed: true });
  // Its lining of sheepskin comes out all along the edge.
  cut.net([[18, 2], [10, 1]], FLEECE, (u, v, p) => {
    const a = u * TAU, r = v * PI * 1.25 - 0.3, thick = 0.0062 + 0.0015 * noise(a * 9, 3, 553), y = brim(a) - 0.004 - Math.cos(r) * -thick * 0.9;
    onHead(y, a, mix(0.0115, 0.002, ease(0.30, 0.62, Math.cos(a))) + Math.sin(r) * thick, p); p.u = a * 0.085; p.v = v * 0.03; p.shade = mix(0.9, 0.5, v); p.dust = 0.35;
  }, { closed: true });
  // Its seams stand up like cords: one over the crown, one on either side of that.
  for (const e of [-0.56, 0, 0.56]) cut.net([[2, 9]], CAP, (u, v, p) => {
    const k = Math.sqrt(1 - e * e), t = mix(-1.15, e ? 1.5 : 1.95, v), over = Math.sin(t), up = Math.cos(t), y = MID + (up > 0 ? HIGH : LOW) * k * up, off = 0.0042 + (u === 0.5 ? 0.0036 : 0), side = (u - 0.5) * 0.010;
    p.x = e * WIDE * (1 + off / 0.08) + side; p.y = y + off * up * k; p.z = Z + (over < 0 ? FRONT : BACK) * k * over + off * over * k; p.a = HEAD;
    p.wear = u === 0.5 ? 1 : 0.1; p.shade = u === 0.5 ? 1 : 0.5; p.u = v * 0.4; p.v = side; p.dust = 0.1;
  }, { steps: true });
  // A pad over each ear, under the strap of the goggles.
  cut.both(() => cut.net([[12, 3]], CAP, (u, v, p) => {
    const a = u * TAU, r = 0.033 * (1 - v ** 1.4), h = 0.0095 * Math.sin(PI / 2 * Math.min(1, v * 2.2)) - 0.0045 * ease(0.45, 0.95, v);
    onHead(1.644 + Math.sin(a) * r * 1.15, PI / 2 + 0.14 + Math.cos(a) * r / 0.10, 0.003 + h, p); p.u = Math.cos(a) * r; p.v = Math.sin(a) * r; p.wear = 0.55 * bell((v - 0.35) / 0.2); p.shade = mix(0.55, 1, ease(0, 0.25, v)) * mix(1, 0.75, ease(0.6, 1, v)); p.dust = 0.1;
  }, { closed: true, flip: false }));
  layGoggles(cut);
  layScarf(cut);
}

const LENS = 0.0345, EYE = 1.658;
function layGoggles(cut: Cut): void {
  // A leather pad round the eyes, and the strap round the cap.
  cut.net([[10, 4], [6, 1]], LEATHER, (u, v, p) => {
    const a = mix(-1.28, 1.28, u), rim = v === 0 || v === 1, h = 0.034 - 0.011 * Math.abs(u * 2 - 1) ** 2, y = EYE + 0.003 + (v - 0.5) * 2 * h - 0.012 * bell(a / 0.35) * (v < 0.3 ? -1 : 0);
    onHead(y, a, rim ? 0.0045 : 0.011, p); p.u = a * 0.09 + 0.3; p.v = y; p.wear = rim ? 0 : 0.3; p.shade = rim ? 0.6 : 0.85; p.dust = 0.05;
  }, { flip: true });
  cut.net([[14, 3], [6, 1]], LEATHER, (u, v, p) => {
    const a = mix(1.12, TAU - 1.12, u), k = Math.round(v * 3), w = cut.form ? v * 2 - 1 : [-1, -0.92, 0.92, 1][k], y = EYE + 0.004 + 0.020 * bell((a - PI) / 1.8) + w * 0.0125;
    onHead(y, a, cut.form || k % 3 ? 0.0125 : 0.006, p); p.u = a * 0.09 + 0.7; p.v = y; p.wear = k % 3 ? 0.55 : 0; p.shade = 0.95; p.dust = 0.12;
  }, { flip: true, steps: true });
  cut.both(() => {
    // Each eye looks a little outwards.
    const turn = 0.24, cx = LENS, cz = Z - FRONT - 0.002, c = Math.cos(turn), s = Math.sin(turn);
    const ring = (size: readonly (readonly [number, number])[], part: number, line: readonly (readonly [number, number, number, number])[]): void => cut.net(size, part, (u, v, p) => {
      const a = u * TAU, [r, h, shade, wear] = line[Math.round(v * (line.length - 1))], x = Math.cos(a) * r, y = Math.sin(a) * r;
      p.x = cx + x * c + s * h; p.y = EYE + y * 0.96; p.z = cz + x * s - c * h; p.a = HEAD; p.shade = shade; p.wear = wear; p.u = a * r; p.v = h;
    }, { closed: true, flip: true, steps: true });
    if (cut.form === 0) {
      ring([[12, 2]], LEATHER, [[0.0365, -0.012, 0.6, 0], [0.0345, 0.006, 0.9, 0.4], [0.030, 0.010, 0.7, 0.2]]);
      ring([[12, 5]], BRASS, [[0.0295, 0.006, 0.6, 0], [0.0318, 0.0130, 1, 0.8], [0.0322, 0.0165, 1, 1], [0.0300, 0.0220, 1, 0.9], [0.0268, 0.0215, 1, 0.8], [0.0265, 0.016, 0.4, 0]]);
      cut.net([[12, 2]], GLASS, (u, v, p) => { const a = u * TAU, r = 0.0268 * (1 - v), h = 0.0227 - 0.0052 * (1 - v) ** 2, x = Math.cos(a) * r, y = Math.sin(a) * r; p.x = cx + x * c + s * h; p.y = EYE + y * 0.96; p.z = cz + x * s - c * h; p.a = HEAD; p.shade = mix(0.75, 1, ease(0, 0.4, v)); }, { closed: true, flip: true });
    } else if (cut.form === 1) { ring([[], [7, 2]] as never, BRASS, [[0.033, -0.01, 0.8, 0.3], [0.0315, 0.018, 1, 0.8], [0.026, 0.021, 1, 0.8]]); ring([[], [7, 1]] as never, GLASS, [[0.026, 0.021, 1, 0], [0, 0.024, 1, 0]]); }
  });
}

/** How high the scarf lies round the neck: its upper edge, and its lower one, which hangs down over the breast in front. */
const upper = (a: number): number => mix(1.590, 1.578, (1 - Math.cos(a)) / 2) + 0.005 * Math.sin(a * 2 + 1), lower = (a: number): number => mix(1.418, 1.486, ((1 - Math.cos(a)) / 2) ** 0.6) + 0.006 * Math.sin(a * 3 + 2);
export function layScarf(cut: Cut): void {
  // Over the nose: drawn tight over the bridge of it, in slanting folds over the cheeks, tucked in below.
  cut.net([[12, 6], [6, 3], [2, 1]], SCARF, (u, v, p) => {
    const a = mix(-1.55, 1.55, u), top = mix(1.647, 1.626, Math.abs(u * 2 - 1) ** 1.5), edge = v === 0 && !cut.form, t = cut.form ? v : Math.max(0, (v * 6 - 1) / 5), y = mix(top, 1.530, t);
    const nose = 0.022 * bell(a / 0.36) * bell((y - 1.630) / 0.042) + 0.011 * bell(a / 0.75) * bell((y - 1.588) / 0.036), slant = y * 46 + 2.6 * Math.abs(a) - 0.8 * a;
    const fold = 0.0060 * noise(slant, 3.3 + a * 0.5, 561) * ease(0, 0.25, t) * ease(0.1, 0.6, Math.abs(a) + t * 0.5) + 0.0022 * noise(slant * 2.3, a * 1.7, 562);
    onHead(y, a, edge ? 0.003 : 0.011 + nose + fold + 0.010 * t * t, p);
    p.u = a * 0.11; p.v = y + 0.03 * Math.abs(a); p.shade = clamp(0.88 + 40 * fold, 0.4, 1) * mix(1, 0.6, ease(1.565, 1.535, y)); p.wear = v < 0.2 ? 0.5 : 0; p.dust = 0.2;
  });
  // Wound two and a half times round the neck, loosely: each turn is a thick roll of cloth and lies on the next.
  cut.net([[20, 9], [8, 3], [4, 1]], SCARF, (u, v, p) => {
    const a = u * TAU, c = Math.cos(a), hi = upper(a), lo = lower(a), t = clamp(v, 0, 1), way = 2.5 * t + a / TAU + 0.10 * noise(a * 1.0 + 3, 1.5, 563), k = way - Math.floor(way), roll = Math.sin(PI * k ** 0.8) ** 0.6;
    const fold = 0.0060 * noise(a * 1.3 + 5, way * 5.5, 564) + 0.003 * noise(a * 4, way * 11, 565), body = Math.sin(PI * clamp(t * 0.90 + 0.06, 0, 1)) ** 0.55;
    const r = 0.066 + (c > 0 ? 0.024 * c : 0.012 * -c) + 0.044 * body + 0.017 * roll * body + fold + 0.026 * t * (0.5 + 0.5 * c);
    p.x = Math.sin(a) * r * 1.06; p.y = mix(hi, lo, t); p.z = 0.016 - c * r;
    if (t < 0.5) { p.a = NECK; p.b = HEAD; p.w = 0.75 * (1 - 2 * t) + 0.1; } else { p.a = NECK; p.b = CHEST; p.w = clamp((t - 0.5) * 2.2, 0, 1); }
    p.u = a * 0.14; p.v = way * 0.10; p.shade = clamp((0.42 + 0.58 * roll) * (0.92 + 30 * fold), 0.25, 1) * mix(0.75, 1, ease(0, 0.2, t)) * mix(1, 0.7, ease(0.85, 1, t)); p.dust = 0.16 + 0.12 * (1 - roll);
  }, { closed: true });
  // The long end: thick where it comes out from under the rest, then one cloth in long folds, and a fringe.
  const cols = TAIL_COLS - 1, rows = TAIL_ROWS - 1;
  cut.net([[4, 14], [2, 7], [1, 3]], SCARF, (u, v, p) => {
    p.a = TAIL; p.x = u * cols; p.y = v * rows * 0.985; p.z = mix(0.016, 0.011, v) * Math.sin(u * 9.5 + v * 3.1) * (1 - 0.5 * v) + 0.005 * noise(u * 3, v * 9, 565);
    p.u = u * 0.15; p.v = v * 0.95; p.shade = clamp(0.85 + 9 * p.z, 0.5, 1) * mix(0.6, 1, ease(0, 0.08, v)); p.wear = Math.max(ease(0.92, 1, v), 0.4 * ease(0.1, 0, Math.min(u, 1 - u))); p.dust = 0.18 + 0.2 * v;
  });
  if (cut.form === 0) for (let k = 0; k < 13; k++) cut.net([[1, 1]], SCARF, (u, v, p) => { p.a = TAIL; p.x = (k + 0.5 + (u - 0.5) * 0.55 * (1 - 0.6 * v) + 0.5 * v * noise(k * 1.3, 4, 567)) / 13 * cols; p.y = rows * 0.975 + v * (0.26 + 0.14 * noise(k * 1.7, 2, 566)); p.z = 0.006 * Math.sin(k * 2.4); p.u = u * 0.01 + k * 0.011; p.v = 0.95 + v * 0.03; p.wear = 0.7; p.dust = 0.4; });
}
