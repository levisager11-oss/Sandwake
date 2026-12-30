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

/** Strakes of a boat from z0 to z1: long planks whose lower edges stand proud of the next, `high` metres. `edges` go down one flank from the ridge to the keel. */
export function strakes(s: Solid, body: Body, z0: number, z1: number, edges: readonly number[], rows: number, shade: Shade, high = 0.016): void {
  const { onHull, hullU, hullV, section } = body, n = edges.length - 1, across = 4;
  const at = (j: number): number => z0 + (z1 - z0) * j / rows;
  for (const way of [1, -1]) for (let k = 0; k < n; k++) {
    const a0 = edges[k], a1 = edges[k + 1], last = k === n - 1;
    // Across a plank: its upper edge under the one above, its flat, its lower edge, and the way back in.
    const angle = (i: number, z: number): number => i < across - 1 ? a0 + (a1 - a0) * i / (across - 2) + (i === 0 && k ? -0.012 / Math.max(0.12, section(z).w) : 0) : a1;
    const off = (i: number): number => i === across ? -0.012 : i === across - 1 ? (last ? 0 : high * 0.45) : last ? high * (1 - i / (across - 2)) * 0.4 : (k ? 0 : high * 0.8) + high * (i / (across - 2)) * (k ? 1 : 0.2);
    s.sheet(across, rows, (i, j, out) => { const z = at(j); onHull(z, way * angle(i, z), off(i) * Math.min(1, 0.35 + section(z).w * 1.6), out); },
      (i, j) => { const z = at(j); return [hullU(z), hullV(way * Math.min(a1, Math.max(0, angle(i, z))))]; }, way > 0,
      (i, j) => { const z = at(j); return (i === 0 && k ? 0.62 : i === across ? 0.45 : 1) * shade(way * angle(i, z), z); }, (i) => i === across - 1 && !last ? 0.9 : i === across - 2 && !last ? 0.55 : 0);
  }
}

/** Shingles: rows of tongues with a round end, each lying over the gap between two of the row behind it. `across` go round in a row. */
export function shingles(s: Solid, body: Body, { from, to, rows, across }: { readonly from: number; readonly to: number; readonly rows: number; readonly across: number }, shade: Shade, raise = 0.017): void {
  const { onHull, hullU, hullV } = body, step = (to - from) / rows, round = across * 4, deep = 0.42 * step;
  for (let r = 0; r < rows; r++) {
    const z1 = from + step * (r + 1), z0 = r ? z1 - step - deep - 0.015 : from, shift = r % 2 / 2;
    // How far a tongue has drawn back at this place of its end: nothing in its middle, all of it in the gap.
    const back = (i: number): number => { const u = (i / round * across + shift) % 1 * 2 - 1; return Math.abs(u) ** 2.6; };
    const at = (i: number, j: number): number => z0 + (z1 - deep * back(i) - z0) * Math.min(1, j / 2);
    s.sheet(round, 4, (i, j, out) => {
      const a = (i / round - 0.5) * TAU, z = at(i, j);
      if (j < 3) onHull(z, a, (r ? 0.001 : 0) + raise * (j / 2) ** 1.4 * (1 - 0.35 * back(i)), out);
      else onHull(z + (j === 3 ? 0.007 : 0.002), a, j === 3 ? raise * 0.5 : -0.02, out);
    }, (i, j) => [hullU(Math.min(to, at(i, j))), hullV((i / round - 0.5) * TAU)], true,
    (i, j) => { const a = (i / round - 0.5) * TAU; return (r && !j ? 0.4 : j > 2 ? 0.5 : 1 - 0.2 * back(i) * (j ? 1 : 0)) * shade(a, z1); }, (_, j) => j > 2 ? 0.8 : j === 2 ? 0.55 : 0);
  }
}
