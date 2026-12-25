// What of a village on stilts one can run into: its houses and roofs, floors, ways, posts, the salt that has been heaped
// up, boats, and the tall thing. Simple shapes, from the same numbers from which it is drawn. Cloth, ropes and nets give way.
import { rimAt, TABLE_POSTS, UNDER, type Village } from "./stilts";

export interface Hit { d: number; nx: number; ny: number; nz: number }
/** The nearest surface to a place in the village's own space, if it is nearer than `most`; `d` is less than 0 inside. The answer is overwritten by the next question. */
export type Solid = (x: number, y: number, z: number, most: number) => Hit | null;

/** A box: its middle, half its sides, turned, and leaning over its own x and z. `ridge`: a roof instead, so much higher in the middle than at its eaves. */
interface Block { x: number; y: number; z: number; hx: number; hy: number; hz: number; c: number; s: number; sx: number; sz: number; ridge: number; far: number }
/** A round beam from one place to another, thinner towards its end, if at all. */
interface Beam { ax: number; ay: number; az: number; ux: number; uy: number; uz: number; l: number; r0: number; r1: number; x: number; y: number; z: number; far: number }
interface Heap { x: number; z: number; r: number; high: number; /** Its foot; none: the salt. */ y?: number }
/** Something that stands upright and is round. */
interface Drum { x: number; z: number; low: number; top: number; r: number }

const hit: Hit = { d: 0, nx: 0, ny: 1, nz: 0 };

/** Shapes to be put together: a box, a beam, and lists for heaps and drums. */
export function shapes() {
  const blocks: Block[] = [], beams: Beam[] = [], heaps: Heap[] = [], drums: Drum[] = [];
  const block = (x: number, y: number, z: number, hx: number, hy: number, hz: number, turn: number, sx = 0, sz = 0, ridge = 0): void => { blocks.push({ x, y, z, hx, hy, hz, c: Math.cos(turn), s: Math.sin(turn), sx, sz, ridge, far: Math.hypot(hx, hy + ridge + Math.abs(sx) * hx + Math.abs(sz) * hz, hz) }); };
  const beam = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1 = r0): void => { const l = Math.hypot(bx - ax, by - ay, bz - az) || 1e-3; beams.push({ ax, ay, az, ux: (bx - ax) / l, uy: (by - ay) / l, uz: (bz - az) / l, l, r0, r1, x: (ax + bx) / 2, y: (ay + by) / 2, z: (az + bz) / 2, far: l / 2 + Math.max(r0, r1) }); };
  return { blocks, beams, heaps, drums, block, beam };
}

export function solidOf(v: Village): Solid {
  const all = shapes(), { heaps, drums, block, beam } = all;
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
  for (const c of v.cones) heaps.push({ x: c.x, z: c.z, r: c.r, high: c.high });
  for (const o of v.boats) { const dx = Math.sin(o.turn) * o.long * 0.4, dz = Math.cos(o.turn) * o.long * 0.4; beam(o.x - dx, o.y + 0.3, o.z - dz, o.x + dx, o.y + 0.3, o.z + dz, 0.55); }
  for (const m of v.marks) {
    if (m.kind === "mill") {
      const { low, high } = millAt(m.top);
      beam(m.x, m.y, m.z, m.x, m.top, m.z, 0.45, 0.2); drums.push({ x: m.x, z: m.z, low, top: high, r: m.r });
      for (let k = 0; k < 4; k++) { const a = (k + 0.5) * Math.PI / 2; beam(m.x + Math.cos(a) * MILL_FOOT, m.y, m.z + Math.sin(a) * MILL_FOOT, m.x + Math.cos(a) * 0.9, low - 0.6, m.z + Math.sin(a) * 0.9, 0.2); }
    } else if (m.kind === "lookout") {
      const house = m.top - LAMP_HOUSE;
      for (let k = 0; k < 4; k++) { const a = m.turn + (k + 0.5) * Math.PI / 2; beam(m.x + Math.cos(a) * m.r, m.y, m.z + Math.sin(a) * m.r, m.x + Math.cos(a) * NECK, house, m.z + Math.sin(a) * NECK, 0.28, 0.2); }
      drums.push({ x: m.x, z: m.z, low: house - 0.3, top: house + 4, r: 2.9 }); beam(m.x, house, m.z, m.x, m.top, m.z, 1.4, 0.05);
    } else if (m.kind === "crane") {
      const c = craneAt(m);
      beam(m.x, m.y, m.z, m.x, c.mast, m.z, 0.5, 0.35); beam(c.butt[0], c.butt[1], c.butt[2], c.tip[0], c.tip[1], c.tip[2], 0.5, 0.25);
      beam(c.butt[0], c.butt[1] - 1.4, c.butt[2], c.butt[0], c.butt[1], c.butt[2], 1.2);
      block(c.hub[0], c.hub[1], c.hub[2], 0.65, WHEEL * 0.9, WHEEL * 0.9, m.turn);
    } else beam(m.x, m.y, m.z, m.x, m.top, m.z, m.r, m.r * 0.5);
  }

  return ask(all, v.far, 0.7, [64, 56, 50]);
}
/** What answers for such shapes and the round table before them, whose top is twice `thick` thick. `room`: nothing of it lies farther to both sides, farther back or higher. */
export function ask({ blocks, beams, heaps, drums }: ReturnType<typeof shapes>, far: number, thick: number, room: readonly [number, number, number]): Solid {
  return (x, y, z, most) => {
    if (Math.max(Math.abs(x) - room[0], z - far - 38, -room[1] - z, y - room[2]) >= most) return null;
    hit.d = most;
    let found = false;
    const set = (d: number, nx: number, ny: number, nz: number): void => { const l = Math.hypot(nx, ny, nz) || 1; hit.d = d; hit.nx = nx / l; hit.ny = ny / l; hit.nz = nz / l; found = true; };
    // The table: a round floor.
    const tz = z - far, off = Math.hypot(x, tz);
    if (off - WIDEST < hit.d) {
      const out = off - rimAt(Math.atan2(tz, x)), over = Math.abs(y + thick) - thick, d = Math.max(out, over) < 0 ? Math.max(out, over) : Math.hypot(Math.max(out, 0), Math.max(over, 0));
      if (d < hit.d) { const up = y > -thick ? 1 : -1, h = off || 1; if (d < 0) out > over ? set(d, x / h, 0, tz / h) : set(d, 0, up, 0); else set(d, x / h * Math.max(out, 0), up * Math.max(over, 0) + (d === 0 ? up : 0), tz / h * Math.max(out, 0)); }
    }
    for (const o of blocks) {
      const dx = x - o.x, dz = z - o.z, dy = y - o.y, near = o.far + hit.d;
      if (hit.d > 0 && dx * dx + dy * dy + dz * dz > near * near) continue;
      const a = o.c * dx - o.s * dz, b = o.s * dx + o.c * dz, u = dy - o.sx * a - o.sz * b;
      if (o.ridge > 0) {
        // A roof: under both its slopes, over its eaves, between its gables. (The distance to the farthest of these planes.)
        const l = Math.hypot(o.ridge, o.hz), slope = ((u - o.hy) * o.hz - (o.hz - Math.abs(b)) * o.ridge) / l, side = Math.abs(a) - o.hx, low = -o.hy - u, d = Math.max(slope, side, low);
        if (d >= hit.d) continue;
        const sb = b < 0 ? -1 : 1, sa = a < 0 ? -1 : 1;
        if (d === slope) set(d, o.s * sb * o.ridge / l, o.hz / l, o.c * sb * o.ridge / l); else if (d === side) set(d, o.c * sa, 0, -o.s * sa); else set(d, 0, -1, 0);
        continue;
      }
      const qa = Math.abs(a) - o.hx, qu = Math.abs(u) - o.hy, qb = Math.abs(b) - o.hz, in_ = Math.max(qa, qu, qb), d = in_ < 0 ? in_ : Math.hypot(Math.max(qa, 0), Math.max(qu, 0), Math.max(qb, 0));
      if (d >= hit.d) continue;
      let na = Math.max(qa, 0), nu = Math.max(qu, 0), nb = Math.max(qb, 0);
      if (d <= 1e-6) { na = in_ === qa ? 1 : 0; nu = in_ === qu ? 1 : 0; nb = in_ === qb ? 1 : 0; }
      if (a < 0) na = -na; if (u < 0) nu = -nu; if (b < 0) nb = -nb;
      na -= nu * o.sx; nb -= nu * o.sz;
      set(d, o.c * na + o.s * nb, nu, -o.s * na + o.c * nb);
    }
    for (const o of beams) {
      const mx = x - o.x, my = y - o.y, mz = z - o.z, near = o.far + hit.d;
      if (mx * mx + my * my + mz * mz > near * near) continue;
      const t = Math.min(o.l, Math.max(0, (x - o.ax) * o.ux + (y - o.ay) * o.uy + (z - o.az) * o.uz)), dx = x - o.ax - o.ux * t, dy = y - o.ay - o.uy * t, dz = z - o.az - o.uz * t, l = Math.hypot(dx, dy, dz), d = l - o.r0 - (o.r1 - o.r0) * t / o.l;
      if (d < hit.d) l > 1e-6 ? set(d, dx, dy, dz) : set(d, 1, 0, 0);
    }
    for (const o of drums) {
      const dx = x - o.x, dz = z - o.z, h = Math.hypot(dx, dz) || 1e-6, out = h - o.r, mid = (o.low + o.top) / 2, over = Math.abs(y - mid) - (o.top - o.low) / 2, up = y > mid ? 1 : -1, in_ = Math.max(out, over), d = in_ < 0 ? in_ : Math.hypot(Math.max(out, 0), Math.max(over, 0));
      if (d >= hit.d) continue;
      if (d <= 0) out > over ? set(d, dx / h, 0, dz / h) : set(d, 0, up, 0); else set(d, dx / h * Math.max(out, 0), up * Math.max(over, 0), dz / h * Math.max(out, 0));
    }
    for (const o of heaps) {
      const dx = x - o.x, dz = z - o.z, h = Math.hypot(dx, dz), l = Math.hypot(o.r, o.high), d = (h * o.high + (y - (o.y ?? UNDER)) * o.r - o.r * o.high) / l;
      if (d < hit.d && h - o.r < hit.d) h > 1e-6 ? set(Math.max(d, h - o.r), dx / h * o.high, o.r, dz / h * o.high) : set(d, 0, 1, 0);
    }
    return found ? hit : null;
  };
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
