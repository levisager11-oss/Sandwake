// What one can take along: a courier's crate, a bundle to mend with, and seldom a rare part in its oiled cloth. Each is
// one mesh round its middle, in the desert the same as in the hands.
import { BufferAttribute, BufferGeometry, Mesh, type Material } from "three";
import type { FindKind } from "../../world/places";
import { CELLS } from "../craft/cells";
import { aim, frame } from "../craft/frame";
import { bar } from "../craft/parts";
import { CLOTH, Mould, type Point } from "./mould";
import { at, coil, crate, hard, heart, roll, strapped } from "./things";

/** Half its height as it lies: so far its middle is over the sand (m). */
export const HALF: Record<FindKind, number> = { cargo: 0.21, part: 0.13, rare: 0.075 };

/** What is only looked at and never taken: the fire of somebody who is stranded, and what they have with them. Its zero is on the sand under the flames. */
export type Thing = FindKind | "camp";
function build(kind: Thing, m: Mould): void {
  m.age = 0.12; m.sheet = 0;
  if (kind === "camp") {
    // Ribs and slats of a wreck, broken over the knee: they stand against each other, black at the top, and some lie ready beside them.
    m.age = 0.9; hard(m, at(0, 0, 0), "horn", (s) => { for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.26 + 0.09 * Math.sin(k * 3.1), lean = 0.05 + 0.03 * Math.sin(k * 5); bar(s, [Math.cos(a) * r, 0.0, Math.sin(a) * r], [Math.cos(a + 2.6) * lean, 0.20 + 0.07 * Math.sin(k * 1.7), Math.sin(a + 2.6) * lean], 0.011 + 0.004 * Math.sin(k * 2.3)); } }, 0.9);
    m.age = 0.45; hard(m, at(0, 0, 0), "horn", (s) => { for (let k = 0; k < 5; k++) bar(s, [0.62 + 0.05 * k, 0.018 + 0.022 * (k % 2), 0.42 - 0.02 * k], [0.98 + 0.03 * k, 0.020 + 0.018 * ((k + 1) % 2), -0.02 + 0.04 * k], 0.013); }, 0.7);
    // A blanket in its straps, and a coil of rope on it.
    m.age = 0.3; roll(m, at(-0.75, 0.115, 0.72, 0.5), 0.72, 0.115, 0.31, 0.6); for (const x of [-0.18, 0.18]) strapped(m, at(-0.75, 0.115, 0.72, 0.5), x, 0.125, 0.125, 0); coil(m, at(-0.70, 0.245, 0.70, 0.3, 0.05, 0.04), 0.115, 0.0085, 5, "canvas", 0); return;
  }
  if (kind === "cargo") { m.age = 0.2; for (const _ of crate(m, at(0, -0.01, 0), 0.31)) { /* all in one */ } return; }
  if (kind === "part") {
    // Rolled cloth, two ribs beside it, a coil of cable on top, and straps round all of it.
    roll(m, at(0, -0.015, 0.0), 0.62, 0.105, 0.29, 0.5);
    for (const [z, y, turn, long] of [[0.125, -0.045, 0.05, 0.86], [-0.128, -0.05, -0.035, 0.78]] as const) hard(m, at(0.02, y, z, turn), "horn", (s) => {
      const g = frame(); aim(g, -long / 2, 0, 0, long / 2, 0.02, 0, 0, 1, 0);
      s.place(g).turned([{ x: 0, r: 0.020, q: 0.024 }, { x: long * 0.3, r: 0.021, q: 0.024 }, { x: long * 0.62, r: 0.018, q: 0.020 }, { x: long, r: 0.011 }], 9);
      s.cell = CELLS.bronze; for (const x of [0.02, long * 0.52]) { s.place(g).turned([{ x, r: 0.022, q: 0.026 }, { x: x + 0.006, r: 0.029, q: 0.033 }, { x: x + 0.05, r: 0.028, q: 0.031 }, { x: x + 0.056, r: 0.021, q: 0.024 }], 10, false); }
    }, 0.6);
    coil(m, at(-0.02, 0.092, 0.0, 0.3, 0.05, 0.04), 0.115, 0.0075, 6, "steel", 0);
    for (const x of [-0.17, 0.17]) strapped(m, at(0, 0, 0), x, 0.128, 0.152, -0.018);
    return;
  }
  // A square of oiled cloth, thrown open: the part lies in the middle of it, its corners have fallen back.
  m.net(26, 26, CLOTH, (u, v, p: Point) => {
    const x = (u - 0.5) * 2, z = (v - 0.5) * 2, r = Math.max(Math.abs(x), Math.abs(z)), corner = Math.min(Math.abs(x), Math.abs(z)), wall = Math.exp(-(((r - 0.56) / 0.16) ** 2)), fold = Math.sin(Math.atan2(z, x) * 9 + 1) * 0.5 + Math.sin(Math.atan2(z, x) * 5) * 0.5;
    p.x = x * (0.235 + 0.02 * fold * r); p.z = z * (0.225 - 0.02 * fold * r); p.y = -0.068 + 0.062 * wall * (0.75 + 0.35 * fold) + 0.02 * corner * r * (1 + fold) + 0.006 * Math.sin(x * 9 + z * 5);
    p.u = 0.52 + 0.02 * u; p.v = 0.03 + 0.02 * v; p.shade = 0.45 + 0.5 * wall + 0.2 * r; p.worn = 0.9; p.left = Math.min(1 - Math.abs(x), 1 - Math.abs(z)) * 0.2 + 0.012;
  });
  heart(m, at(0, -0.05, 0, 0.4, 0.05, 0.06));
  // The cord that held it.
  hard(m, at(0.02, -0.056, 0.0), "canvas", (s) => { const p: number[][] = [[0.17, 0.01, -0.17], [0.2, 0.005, -0.05], [0.18, 0.012, 0.08], [0.21, 0.004, 0.2], [0.13, -0.005, 0.26], [0.02, -0.01, 0.27]]; for (let k = 1; k < p.length; k++) bar(s, p[k - 1], p[k], 0.008); });
}

export interface Finds { mesh(kind: Thing): Mesh; /** The same as numbers, for the shadow. */ shape(kind: Thing): BufferGeometry; dispose(): void }
export function createFinds(material: Material): Finds {
  const made = new Map<Thing, BufferGeometry>();
  const shape = (kind: Thing): BufferGeometry => {
    let g = made.get(kind);
    if (!g) {
      const m = new Mould(9000, 40000);
      m.clear(0, false); m.ground = () => -4; build(kind, m);
      g = new BufferGeometry();
      g.setAttribute("aAt", new BufferAttribute(m.at.slice(0, m.points * 3), 3)); g.setAttribute("aNormal", new BufferAttribute(m.normal.slice(0, m.points * 4), 4, true)); g.setAttribute("aOn", new BufferAttribute(m.on.slice(0, m.points * 4), 4)); g.setAttribute("aHow", new BufferAttribute(m.how.slice(0, m.points * 4), 4, true));
      g.setIndex(new BufferAttribute(m.index.slice(0, m.corners), 1));
      // (Three.js looks for "position" when it measures.)
      g.setAttribute("position", g.getAttribute("aAt")); g.computeBoundingSphere(); g.deleteAttribute("position");
      if (m.lost) throw new Error("a find is too large: " + kind);
      made.set(kind, g);
    }
    return g;
  };
  // (All of them at once, behind the loading screen; the camp only when somebody waits out there.)
  for (const kind of ["cargo", "part", "rare"] as const) shape(kind);
  return { shape, mesh: (kind) => new Mesh(shape(kind), material), dispose() { for (const g of made.values()) g.dispose(); } };
}
