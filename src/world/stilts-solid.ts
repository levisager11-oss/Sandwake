// What of a village on stilts one can run into: its houses and roofs, floors, ways, posts, the salt that has been heaped
// up, boats, and the tall thing. Simple shapes, from the same numbers from which it is drawn. Cloth, ropes and nets give way.
import { Shapes, type Solid } from "./shapes";
import { rimAt, TABLE_POSTS, UNDER, type Village } from "./stilts";

export function solidOf(v: Village): Solid {
  const all = new Shapes(), block = all.block.bind(all), beam = all.beam.bind(all);
  // The table: a round floor.
  all.plate({ x: 0, z: v.far, top: 0, deep: 1.4, widest: WIDEST, rim: rimAt });

  // (Under a low stage nobody can pass: that is one block down to the salt.)
  for (const p of v.pads) { const deep = p.y < UNDER + 3 ? (p.y - UNDER) / 2 : 0.3; block(p.x, p.y - deep, p.z, p.hx, deep, p.hz, p.turn, p.sx, p.sz); }
  for (const h of v.huts) {
    // (A ruin still has its walls, up to where they have come down.)
    const wall = h.ruin > 0.6 ? h.wall * 0.7 : h.wall;
    block(h.x + h.lx * wall / 2, h.y + wall / 2, h.z + h.lz * wall / 2, h.hx, wall / 2, h.hz, h.turn);
    if (h.peak > 0 && h.ruin < 0.5) block(h.x + h.lx * h.wall, h.y + h.wall, h.z + h.lz * h.wall, h.hx + 0.35, 0.1, h.hz + 0.45, h.turn, 0, 0, h.peak);
  }
  for (const w of v.ways) {
    if (w.lost) continue;
    const dx = w.b[0] - w.a[0], dz = w.b[2] - w.a[2], run = Math.hypot(dx, dz), rise = w.b[1] - w.a[1];
    if (w.kind === "ladder" || run < 0.4) { beam(w.a[0], w.a[1], w.a[2], w.b[0], w.b[1], w.b[2], 0.35); continue; }
    // (What hangs sags in the middle: see `hung` in render/havens/ways.ts.)
    const sag = w.kind === "hung" ? 0.02 * run : 0;
    block((w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2 - 0.15 - sag / 2, (w.a[2] + w.b[2]) / 2, w.wide / 2, 0.15 + sag / 2, run / 2, Math.atan2(dx, dz), 0, rise / run);
  }
  if (!v.bridge.lost) { const { a, b } = v.bridge, dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz); block((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.5, (a[2] + b[2]) / 2, 1.1, 0.5, run / 2, Math.atan2(dx, dz), 0, (b[1] - a[1]) / run); }
  for (const p of v.posts) beam(p.x, p.y, p.z, p.hx, p.top, p.hz, p.r, p.r * 0.8);
  for (const p of TABLE_POSTS) beam(p.x, p.y, v.far + p.z, p.hx, p.top, v.far + p.hz, p.r, p.r * 0.85);
  for (const c of v.cones) all.heap(c.x, c.z, UNDER, c.r, c.high);
  for (const o of v.boats) { const dx = Math.sin(o.turn) * o.long * 0.4, dz = Math.cos(o.turn) * o.long * 0.4; beam(o.x - dx, o.y + 0.3, o.z - dz, o.x + dx, o.y + 0.3, o.z + dz, 0.55); }
  for (const m of v.marks) {
    if (m.kind === "mill") {
      const { low, high } = millAt(m.top);
      beam(m.x, m.y, m.z, m.x, m.top, m.z, 0.45, 0.2); all.drum(m.x, m.z, low, high, m.r);
      for (let k = 0; k < 4; k++) { const a = (k + 0.5) * Math.PI / 2; beam(m.x + Math.cos(a) * MILL_FOOT, m.y, m.z + Math.sin(a) * MILL_FOOT, m.x + Math.cos(a) * 0.9, low - 0.6, m.z + Math.sin(a) * 0.9, 0.2); }
    } else if (m.kind === "lookout") {
      const house = m.top - LAMP_HOUSE;
      for (let k = 0; k < 4; k++) { const a = m.turn + (k + 0.5) * Math.PI / 2; beam(m.x + Math.cos(a) * m.r, m.y, m.z + Math.sin(a) * m.r, m.x + Math.cos(a) * NECK, house, m.z + Math.sin(a) * NECK, 0.28, 0.2); }
      all.drum(m.x, m.z, house - 0.3, house + 4, 2.9); beam(m.x, house, m.z, m.x, m.top, m.z, 1.4, 0.05);
    } else if (m.kind === "crane") {
      const c = craneAt(m);
      beam(m.x, m.y, m.z, m.x, c.mast, m.z, 0.5, 0.35); beam(c.butt[0], c.butt[1], c.butt[2], c.tip[0], c.tip[1], c.tip[2], 0.5, 0.25);
      beam(c.butt[0], c.butt[1] - 1.4, c.butt[2], c.butt[0], c.butt[1], c.butt[2], 1.2);
      block(c.hub[0], c.hub[1], c.hub[2], 0.65, WHEEL * 0.9, WHEEL * 0.9, m.turn);
    } else beam(m.x, m.y, m.z, m.x, m.top, m.z, m.r, m.r * 0.5);
  }

  const far = v.far;
  return all.solid((x, y, z) => Math.max(Math.abs(x) - 64, z - far - 38, -56 - z, y - 50));
}
/** The table's corners lie so far out (m). */
const WIDEST = 34;

// --- Measures of the tall things that the picture needs as well -------------------------------------------------------
/** Where the sails of a mill begin and end, for one whose axle ends at `top`; and how wide the feet of its stand are. */
export const millAt = (top: number): { low: number; high: number } => ({ low: top - 19.5, high: top - 2.8 });
export const MILL_FOOT = 4.0;
/** How far apart the legs of a lookout are up there, from their middle (m). */
export const NECK = 1.9;
/** How far below its top the lamp house of a lookout begins (m). */
export const LAMP_HOUSE = 8.2;
/** The mast of a crane, both ends of its beam, and the middle of the wheel in which two people walk, WHEEL m from its rim. */
export const WHEEL = 2.1;
export function craneAt(m: { x: number; z: number; y: number; top: number; r: number; turn: number }): Record<"butt" | "tip" | "hub", [number, number, number]> & { mast: number } {
  const mast = m.y + (m.top - m.y) * 0.62, rise = (m.top - mast) / m.r, s = Math.sin(m.turn), c = Math.cos(m.turn), back = 7;
  return { mast, butt: [m.x - s * back, mast - rise * back, m.z - c * back], tip: [m.x + s * m.r, m.top, m.z + c * m.r], hub: [m.x + s * 1.2 + c * 2.2, m.y + WHEEL + 0.25, m.z + c * 1.2 - s * 2.2] };
}
