// How a hull is clad: rows of plates that lap like feathers, and cloth or silk drawn over lengthwise stringers.
import type { Body } from "./body";
import type { Solid } from "./solid";

const TAU = Math.PI * 2;
/** Shade from what lies above a place on the hull, 0 to 1. */
export type Shade = (angle: number, z: number) => number;

/** Rows of plates between the places in `laps`: each widens to its rear edge by `raise` and ends in a lip under which the next one slips. */
export function plates(s: Solid, body: Body, laps: readonly number[], around: number, raise: (r: number) => number, shade: Shade, coarse = 0.2): void {
  const { onHull, hullU, hullV } = body;
  for (let r = 0; r < laps.length - 1; r++) {
    const z0 = laps[r], z1 = laps[r + 1], long = Math.max(2, Math.round((z1 - z0) / coarse)), up = raise(r), under = r === 0 ? 0 : 0.06, rows = long + 2;
    s.sheet(around, rows, (i, j, out) => {
      const a = (i / around - 0.5) * TAU;
      if (j <= long) {
        const t = j / long, z = z0 - under + (z1 - z0 + under) * t;
        onHull(z, a, up * t * t, out);
      } else {
        // The lip: a rounded edge that turns under.
        onHull(z1 + (j === long + 1 ? 0.012 : 0.004), a, j === long + 1 ? up * 0.55 : -0.02, out);
      }
    }, (i, j) => [hullU(Math.min(z1, z0 + (z1 - z0) * Math.min(1, j / long))), hullV((i / around - 0.5) * TAU)],
    true, (i, j) => (j < 1 && r > 0 ? 0.45 : j > long ? 0.6 : 1) * shade((i / around - 0.5) * TAU, z0 + (z1 - z0) * j / long),
    (_, j) => (j > long ? 1 : j === long ? 0.8 : 0));
  }
}

/** Cloth drawn over `count` stringers from z0 to z1, hollow between them. */
export function stringers(s: Solid, body: Body, z0: number, z1: number, count: number, rows: number, shade: Shade, deep = 0.03): void {
  const { onHull, hullU, hullV } = body, span = z1 - z0, ribbed = count * 5;
  // (Five steps from one stringer to the next, one of them right on it.)
  s.sheet(ribbed, rows, (i, j, out) => {
    const a = (i / ribbed - 0.5) * TAU, t = j / rows, taut = Math.abs(Math.cos(a * count / 2)) ** 2.4;
    onHull(z0 - 0.08 + (span + 0.08) * t, a, -0.4 * deep + deep * taut * Math.min(1, 0.3 + 3 * t), out);
  }, (i, j) => [hullU(z0 + span * (j / rows)), hullV((i / ribbed - 0.5) * TAU)], true, (i, j) => {
    const a = (i / ribbed - 0.5) * TAU;
    return (j < 1 ? 0.4 : 1) * (0.72 + 0.28 * Math.abs(Math.cos(a * count / 2))) * shade(a, z0 + span * (j / rows));
  });
}

/** Shade from the wings above the flanks between z0 and z1, and from the hull's own underside. */
export const underWings = (z0: number, z1: number): Shade => (angle, z) => {
  const a = Math.abs(angle), flank = Math.exp(-(((a - 1.75) / 0.45) ** 2)) * (z > z0 && z < z1 ? 0.35 : 0);
  return 1 - flank - 0.18 * Math.max(0, -Math.cos(a));
};
