// What of a village on the walls of a gorge one can run into: the table and what carries it, decks, houses and their roofs, beams, ways,
// terraces, channels, and the long bridge. Simple shapes, from the same numbers from which it is drawn. Cloth, ropes and leaves give way.
// (The hollow lies behind the wall, which stops everybody anyway.)
import { spanAt, WIDE, wallOf, type Hanging } from "./hanging";
import { Shapes, type Solid } from "./shapes";
import { rimAt } from "./stilts";

/** The long bridge is as stiff as this many pieces. */
const PIECES = 14;
export function hangingSolid(v: Hanging): Solid {
  const all = new Shapes(), block = all.block.bind(all), beam = all.beam.bind(all);
  all.plate({ x: 0, z: v.far, top: 0, deep: 1.2, widest: WIDE, rim: rimAt });
  for (const p of v.decks) { const deep = p.kind === "beams" ? 0.3 : (p.y - p.low) / 2; block(p.x, p.y - deep, p.z, p.hx, deep, p.hz, p.turn, p.sx, p.sz); }
  for (const h of v.homes) {
    // (A ruin still has its walls, up to where they have come down.)
    const wall = wallOf(h) - (h.ruin > 0.6 ? h.high * 0.4 : 0), out = h.jut * (h.floors - 1) / 2, x = h.x + Math.sin(h.turn) * out / 2, z = h.z + Math.cos(h.turn) * out / 2;
    block(x + h.lx * wall / 2, h.y + wall / 2, z + h.lz * wall / 2, h.hx, wall / 2, h.hz + out / 2, h.turn);
    if (h.ruin >= 0.5 || h.cover === "none" || h.cover === "flat") continue;
    const y = h.y + wallOf(h), hz = h.hz + h.jut * (h.floors - 1) / 2 + 0.4;
    // (A ridge that points out over the gorge is one that is turned by a quarter.)
    if (h.cover === "gable") block(x + h.lx * wall, y, z + h.lz * wall, hz, 0.1, h.hx + 0.4, h.turn + Math.PI / 2, 0, 0, h.peak); else block(x + h.lx * wall, y + h.peak * 0.5, z + h.lz * wall, h.hx + 0.3, 0.15, hz, h.turn, 0, -h.peak / (hz * 2));
  }
  for (const p of v.piers) block(p.x, (p.low + p.high) / 2, p.z, p.hx, (p.high - p.low) / 2, p.hz, 0);
  for (const r of v.boulders) block(r.x, r.y, r.z, r.hx, r.hy, r.hz, r.turn);
  for (const t of v.towers) all.drum(t.x, t.z, t.y, t.y + t.high, t.r);
  for (const s of v.struts) beam(...s.a, ...s.b, s.r, s.r);
  const way = (a: readonly number[], b: readonly number[], wide: number, sag = 0): void => {
    const dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz) || 0.1; block((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.15 - sag / 2, (a[2] + b[2]) / 2, wide / 2, 0.15 + sag / 2, run / 2, Math.atan2(dx, dz), 0, (b[1] - a[1]) / run);
  };
  for (const w of v.ways) {
    if (w.lost) continue;
    const run = Math.hypot(w.b[0] - w.a[0], w.b[2] - w.a[2]);
    if (w.kind === "ladder" || run < 0.4) beam(...w.a, ...w.b, 0.3); else way(w.a, w.b, w.wide, w.kind === "hung" ? 0.018 * run + run * run * 0.00055 : 0);
  }
  way(v.gangway.a, v.gangway.b, 3);
  const s = v.span; for (let k = 0; k < PIECES; k++) { const t0 = k / PIECES, t1 = (k + 1) / PIECES; if (s.lost && t1 > s.lost[0] && t0 < s.lost[1]) continue; const a = spanAt(s, t0), b = spanAt(s, t1), dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz); block((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.45, (a[2] + b[2]) / 2, s.wide, 0.6, run / 2 + 0.2, Math.atan2(dx, dz), 0, (b[1] - a[1]) / run); }
  for (const l of v.lifts) beam(l.x, l.foot, v.lie.face(1, l.x, l.foot) + 1.4, l.x, l.beam + 1.4, v.lie.face(1, l.x, l.beam) + 1.4, 0.9);
  for (const c of v.channels) for (let k = 1; k < c.path.length; k++) beam(...c.path[k - 1], ...c.path[k], 0.3);
  return all.solid();
}
