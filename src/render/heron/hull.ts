// The body: a deep-chested hull of lapped plates that narrows to a waist and a slim boom.
import { BLADE, BODY, HEAD, sideOf } from "./joints";
import type { Cell, Solid } from "./solid";

/** One cross-section: half width, height of the widest place, top, bottom, and how square each half is. */
interface Section { w: number; belt: number; top: number; bot: number; nt: number; nb: number }

// z, half width, belt, top, bottom, squareness above and below. The beak hangs a little, the chest
// is deepest under the shoulders, the back is flat enough to work on.
const LINES: readonly (readonly number[])[] = [
  [-4.15, 0.012, -0.46, -0.448, -0.472, 2, 2],
  [-3.7, 0.052, -0.43, -0.372, -0.495, 2, 2],
  [-3.25, 0.098, -0.39, -0.295, -0.535, 2.1, 2],
  [-2.92, 0.165, -0.35, -0.19, -0.605, 2.2, 2],
  [-2.6, 0.29, -0.28, -0.03, -0.74, 2.3, 2],
  [-2.15, 0.415, -0.24, 0.07, -0.88, 2.4, 1.95],
  [-1.65, 0.46, -0.22, 0.15, -0.98, 2.4, 1.9],
  [-1.2, 0.47, -0.22, 0.22, -1.08, 2.4, 1.85],
  [-0.75, 0.545, -0.24, 0.32, -1.27, 2.4, 1.8],
  [-0.2, 0.665, -0.26, 0.43, -1.47, 2.4, 1.75],
  [0.35, 0.67, -0.26, 0.45, -1.48, 2.4, 1.75],
  [0.95, 0.565, -0.22, 0.38, -1.25, 2.3, 1.8],
  [1.5, 0.42, -0.17, 0.28, -0.90, 2.2, 1.9],
  [2.05, 0.31, -0.13, 0.195, -0.62, 2.1, 2],
  [2.6, 0.235, -0.10, 0.13, -0.43, 2, 2],
  [3.1, 0.19, -0.075, 0.095, -0.30, 2, 2],
  [3.55, 0.165, -0.06, 0.08, -0.23, 2, 2],
];

/** Smooth line through the table, column `c`, at `z`. */
function line(z: number, c: number): number {
  const n = LINES.length;
  let i = 0;
  while (i < n - 2 && z > LINES[i + 1][0]) i++;
  const a = LINES[i], b = LINES[i + 1], p = LINES[Math.max(0, i - 1)], q = LINES[Math.min(n - 1, i + 2)];
  const h = b[0] - a[0], t = Math.min(1, Math.max(0, (z - a[0]) / h));
  const slope = (l: readonly number[], r: readonly number[]): number => (r[c] - l[c]) / (r[0] - l[0] || 1);
  const ma = (i > 0 ? slope(p, b) : slope(a, b)) * h, mb = (i < n - 2 ? slope(a, q) : slope(a, b)) * h;
  const t2 = t * t, t3 = t2 * t;
  return a[c] * (2 * t3 - 3 * t2 + 1) + ma * (t3 - 2 * t2 + t) + b[c] * (3 * t2 - 2 * t3) + mb * (t3 - t2);
}

export function section(z: number): Section {
  return { w: line(z, 1), belt: line(z, 2), top: line(z, 3), bot: line(z, 4), nt: line(z, 5), nb: line(z, 6) };
}

/**
 * A place on the hull. `angle` goes round from the top (0) over the right side (a quarter turn) to
 * the keel (half a turn); negative is left. `off` stands it off the surface.
 */
export function onHull(z: number, angle: number, off: number, out: number[], s = section(z)): number[] {
  const sin = Math.sin(angle), cos = Math.cos(angle), up = cos > 0;
  const n = up ? s.nt : s.nb, h = up ? s.top - s.belt : s.belt - s.bot;
  const px = Math.sign(sin) * Math.abs(sin) ** (2 / n), py = Math.sign(cos) * Math.abs(cos) ** (2 / n);
  // Good enough as the outward direction for standing things off by a few centimetres.
  const nx = sin / s.w, ny = cos / h, l = Math.hypot(nx, ny);
  out[0] = px * s.w + (nx / l) * off;
  out[1] = s.belt + py * h + (ny / l) * off;
  out[2] = z;
  return out;
}

/** Where the skin of the wing is laced to the body, from the shoulder to the waist (t 0 to 1). */
export function lacing(t: number, out: number[]): number[] {
  const z = 0.05 + t * 2.3;
  onHull(z, (80 + 8 * t) * Math.PI / 180, 0.015, out);
  return out;
}

/** The vents of the drive, high on the flank behind the shoulder: where gill plate `g` is hinged. */
export const gillAt = (g: number): { z: number; angle: number; half: number } => ({ z: 0.6 + g * 0.18, angle: 1.24 - 0.03 * g, half: 0.25 + 0.015 * g });

/** The hull's part of the painted sheet: length across, girth down, the back in the middle. */
export const HULL_FROM = -4.2, HULL_TO = 3.8;
export const hullU = (z: number): number => (z - HULL_FROM) / (HULL_TO - HULL_FROM);
export const hullV = (angle: number): number => 0.004 + 0.492 * (0.5 + angle / (2 * Math.PI));

/** Where one row of plates ends and the next slips under it. */
export const LAPS = [-4.15, -3.42, -2.92, -1.95, -0.98, -0.36, 0.5, 1.08, 1.62] as const;
/** The boom behind the last plates: cloth over lengthwise stringers, from here to the tail. */
export const BOOM = { from: 1.62, to: 3.55, stringers: 10 } as const;

const TAU = Math.PI * 2;

/** Where the neck turns: between the plates in front of the shoulders. And where the beak sits. */
export const NECK = { x: 0, y: -0.2, z: -0.62 }, JAW = { x: 0, y: -0.36, z: -2.9 };
/** The neck bends evenly over two rows of plates, and the beak moves in its collar. */
export function neckAt(_: number, z: number): { bone: number; next: number } {
  if (z < -2.5) return { bone: HEAD, next: Math.min(1, Math.max(0, (-2.86 - z) / 0.08)) };
  const t = Math.min(1, Math.max(0, (-0.34 - z) / 0.72));
  return { bone: BODY, next: t * t * (3 - 2 * t) };
}

export function buildHull(s: Solid, cells: Record<"bronze" | "steel" | "leather" | "rod" | "canvas" | "dark", Cell>): void {
  s.home();
  s.bone = BODY;
  s.bend = neckAt;
  s.shade = 1;

  // Plates lap from nose to tail like feathers: each row widens to its rear edge and ends in a lip.
  const around = 40;
  for (let r = 0; r < LAPS.length - 1; r++) {
    const z0 = LAPS[r], z1 = LAPS[r + 1], long = Math.max(2, Math.round((z1 - z0) / 0.16));
    const raise = r < 2 ? 0.012 : 0.034;
    const under = r === 0 ? 0 : 0.06;
    const rows = long + 2;
    s.sheet(around, rows, (i, j, out) => {
      const a = (i / around - 0.5) * TAU;
      if (j <= long) {
        const t = j / long, z = z0 - under + (z1 - z0 + under) * t;
        onHull(z, a, raise * t * t, out);
      } else {
        // The lip: a rounded edge that turns under.
        onHull(z1 + (j === long + 1 ? 0.012 : 0.004), a, j === long + 1 ? raise * 0.55 : -0.02, out);
      }
    }, (i, j) => [hullU(Math.min(z1, z0 + (z1 - z0) * Math.min(1, j / long))), hullV((i / around - 0.5) * TAU)],
    true, (i, j) => (j < 1 && r > 0 ? 0.45 : j > long ? 0.6 : 1) * shadeAt((i / around - 0.5) * TAU, z0 + (z1 - z0) * j / long),
    (_, j) => (j > long ? 1 : j === long ? 0.8 : 0));
  }

  // The boom: cloth drawn over stringers, hollow between them. Lines run lengthwise only, so that
  // it stays the back of a bird and never becomes the ringed body of an insect.
  const span = BOOM.to - BOOM.from, ribbed = BOOM.stringers * 6;
  s.sheet(ribbed, 14, (i, j, out) => {
    const a = (i / ribbed - 0.5) * TAU, t = j / 14;
    const taut = Math.abs(Math.cos(a * BOOM.stringers / 2)) ** 2.4;
    onHull(BOOM.from - 0.08 + (span + 0.08) * t, a, -0.012 + 0.03 * taut * Math.min(1, 0.3 + 3 * t), out);
  }, (i, j) => [hullU(BOOM.from + span * (j / 14)), hullV((i / ribbed - 0.5) * TAU)], true, (i, j) => {
    const a = (i / ribbed - 0.5) * TAU;
    return (j < 1 ? 0.4 : 1) * (0.72 + 0.28 * Math.abs(Math.cos(a * BOOM.stringers / 2))) * shadeAt(a, BOOM.from + span * (j / 14));
  });

  // The backbone: scutes riding on each other down to the waist.
  const bones = 7;
  for (let k = 0; k < bones; k++) {
    const t = k / bones, z0 = -0.36 + 2.1 * t, half = 0.19 - 0.075 * t;
    patch(s, z0, z0 + 0.43 - 0.06 * t, () => 0, (u) => half * (1 - 0.62 * u ** 3.2) / section(z0).w, 0.026 + 0.05 * (1 - t), 0.035, 8, 8, 0.035);
  }

  // Shoulder blades: two long plates over the bearings, the strongest shape seen from behind.
  s.bend = null;
  for (const way of [1, -1]) {
    s.bone = sideOf(way > 0 ? 0 : 1) + BLADE;
    patch(s, -0.62, 1.62, (u) => way * (0.74 - 0.12 * u + 0.1 * u * u), (u) => 0.36 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * u) ** 0.8) ** 0.7 + 0.012,
      0.075, 0.03, 10, 18);
  }
  // The keel: a breastbone that takes the pull of the rams.
  s.bone = BODY; s.bend = neckAt;
  for (const [z0, z1] of [[-1.5, -0.55], [-0.62, 0.5], [0.42, 1.35]] as const) {
    patch(s, z0, z1, () => Math.PI, () => 0.13, 0.05, 0.03, 6, 8);
  }

  s.bend = null;
  // The yoke: two cast hoops round the chest that carry the shoulder bearings.
  s.cell = cells.bronze;
  for (const [z, w] of [[-0.36, 0.11], [0.36, 0.11]] as const) hoop(s, z, w, 0.075, 40);
  s.cell = cells.steel;
  hoop(s, 3.5, 0.1, 0.035, 28);
  s.bone = HEAD;
  hoop(s, -2.92, 0.07, 0.03, 28);
  s.bone = BODY;

}

/** Shade from the wings above and the hull's own underside. */
function shadeAt(angle: number, z: number): number {
  const a = Math.abs(angle);
  const flank = Math.exp(-(((a - 1.75) / 0.45) ** 2)) * (z > -0.4 && z < 2.6 ? 0.35 : 0);
  return 1 - flank - 0.18 * Math.max(0, -Math.cos(a));
}

/**
 * A plate that hugs the hull: from z0 to z1, centred on the angle `mid`, `half` radians wide, both
 * following u from 0 to 1 along it. Stands `from` off the hull in front and `from + more` behind, and
 * `ridge` higher along its middle. `own` cuts it from the current plain material instead of the hull's paint.
 */
export function patch(
  s: Solid, z0: number, z1: number, mid: (u: number) => number, half: (u: number) => number,
  from: number, more: number, nu: number, nv: number, ridge = 0, own = false,
): void {
  const plain = own ? s.spread(nu + 4, nv + 4, z1 - z0, 0.4) : null;
  // An extra ring on every side turns the edge down into the hull.
  s.sheet(nu + 4, nv + 4, (i, j, out) => {
    const e = i === 0 || j === 0 || i === nu + 4 || j === nv + 4 ? 2 : i === 1 || j === 1 || i === nu + 3 || j === nv + 3 ? 1 : 0;
    const v = Math.min(1, Math.max(0, (j - 2) / nv)), u = Math.min(1, Math.max(0, (i - 2) / nu)) * 2 - 1;
    const z = z0 + (z1 - z0) * v;
    const sec = section(z), round = 0.011;
    const wide = half(v) + (e >= 1 ? round / Math.max(0.16, sec.w) : 0) * (i < 2 || i > nu + 2 ? 1 : 0);
    const off = from + more * v * v + ridge * (1 - u * u);
    onHull(z + (e >= 1 ? (j < 2 ? -round : j > nv + 2 ? round : 0) : 0), mid(v) + u * wide, e === 2 ? -0.02 : e === 1 ? off - round * 0.8 : off, out, sec);
  }, plain ?? ((i, j) => {
    const v = Math.min(1, Math.max(0, (j - 2) / nv)), u = Math.min(1, Math.max(0, (i - 2) / nu)) * 2 - 1;
    return [hullU(z0 + (z1 - z0) * v), hullV(mid(v) + u * half(v))];
  }), true, (i, j) => (i === 0 || j === 0 || i === nu + 4 || j === nv + 4 ? 0.35 : 1),
    (i, j) => (i === 0 || j === 0 || i === nu + 4 || j === nv + 4 ? 0.3 : i === 1 || j === 1 || i === nu + 3 || j === nv + 3 ? 0.95 : i === 2 || j === 2 || i === nu + 2 || j === nv + 2 ? 0.35 : 0));
}

/** A raised band round the hull. */
function hoop(s: Solid, z: number, wide: number, high: number, around: number): void {
  const shape = [[-0.5, -0.4], [-0.5, 0.75], [-0.32, 1], [0.32, 1], [0.5, 0.75], [0.5, -0.4]];
  const uv = s.spread(around, shape.length - 1, wide * 2, 3);
  s.sheet(around, shape.length - 1, (i, j, out) => {
    const [a, b] = shape[j];
    onHull(z + a * wide, (i / around - 0.5) * TAU, b * high, out, section(z));
    out[2] = z + a * wide;
  }, uv, true, (_, j) => (j === 0 || j === 5 ? 0.4 : 1), (_, j) => [0, 1, 0.75, 0.75, 1, 0][j]);
}
