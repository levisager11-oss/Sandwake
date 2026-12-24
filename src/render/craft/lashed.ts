// What the smaller aircraft carry is lashed under the waist, between the legs: small, but one sees that it is there.
import type { CargoKind } from "../../run/journey";
import type { Cells } from "./cells";
import { place, frame } from "./frame";
import { LOAD } from "./joints";
import { bar } from "./parts";
import type { Solid } from "./solid";

const g = frame();

/** `k` is its size against the Heron's. */
export function lash(s: Solid, cells: Cells, kind: CargoKind | "none", k = 1): void {
  if (kind === "none") return;
  s.bone = LOAD; s.shade = 0.85; s.bend = null; s.mirror = false;
  const roll = (y0: number, z0: number, r0: number, half0: number): void => {
    const y = y0 * k, z = z0 * k, r = r0 * k, half = half0 * k;
    s.place(place(g, -half, y, z)).turned([{ x: 0, r: r * 0.6 }, { x: 0.05, r: r * 0.94 }, { x: half * 0.5, r }, { x: half * 0.55, r: r * 0.92 }, { x: half * 1.45, r: r * 0.92 }, { x: half * 1.5, r }, { x: half * 2 - 0.05, r: r * 0.94 }, { x: half * 2, r: r * 0.6 }], 12);
  };
  const strap = (z0: number, low0: number, half0: number): void => {
    const z = z0 * k, low = low0 * k, half = half0 * k;
    s.cell = cells.leather;
    bar(s, [-half, low, z], [half, low, z], 0.07 * k, 0.02); bar(s, [-half, low, z], [-0.2 * k, 0.08 * k, z], 0.07 * k, 0.02, [1, 0, 0]); bar(s, [half, low, z], [0.2 * k, 0.08 * k, z], 0.07 * k, 0.02, [1, 0, 0]);
  };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, soft: number): void => { s.place(place(g, x * k, y * k, z * k)).block(w * k, h * k, d * k, soft * k); };
  if (kind === "light") { // two rolls of letters in canvas
    s.cell = cells.canvas; roll(-0.12, -0.22, 0.17, 0.46); roll(-0.12, 0.16, 0.17, 0.42);
    strap(-0.22, -0.3, 0.2); strap(0.16, -0.3, 0.2);
  } else if (kind === "heavy") { // a water cask in hoops
    s.cell = cells.steel; roll(-0.2, 0, 0.32, 0.52);
    strap(-0.12, -0.52, 0.24); strap(0.12, -0.52, 0.24);
  } else if (kind === "fragile") { // a crate, padded
    s.cell = cells.canvas; box(0, -0.2, 0, 0.74, 0.42, 0.78, 0.06);
    s.cell = cells.bronze; for (const x of [-0.36, 0.36]) for (const z of [-0.38, 0.38]) box(x, -0.2, z, 0.07, 0.46, 0.07, 0.012);
    strap(-0.18, -0.42, 0.3); strap(0.18, -0.42, 0.3);
  } else { // a sealed enamel case
    s.cell = cells.enamel; box(0, -0.17, 0, 0.52, 0.3, 0.86, 0.05);
    s.cell = cells.bronze; for (const z of [-0.3, 0.3]) box(0, -0.17, z, 0.55, 0.33, 0.06, 0.012);
    strap(0, -0.34, 0.24);
  }
  s.shade = 1;
}
