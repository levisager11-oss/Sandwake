// Simple solid shapes, for whatever people have built that an aircraft or a walker can run into: boxes, roofs, beams, round
// towers, heaps, round floors. A haven of its own kind puts together what stands in it (stilts-solid.ts, lighthouse-solid.ts).

export interface Hit { d: number; nx: number; ny: number; nz: number }
/** The nearest surface to a place in the haven's own space, if it is nearer than `most`; `d` is less than 0 inside. The answer is overwritten by the next question. */
export type Solid = (x: number, y: number, z: number, most: number) => Hit | null;
/** Notes a surface that is nearer than all before. */
export type Set = (d: number, nx: number, ny: number, nz: number) => void;

/** A box: its middle, half its sides, turned, and leaning over its own x and z. `ridge`: a roof instead, so much higher in the middle than at its eaves. */
interface Block { x: number; y: number; z: number; hx: number; hy: number; hz: number; c: number; s: number; sx: number; sz: number; ridge: number; far: number }
/** A round beam from one place to another, thinner towards its end, if at all. */
interface Beam { ax: number; ay: number; az: number; ux: number; uy: number; uz: number; l: number; r0: number; r1: number; x: number; y: number; z: number; far: number }
interface Heap { x: number; z: number; foot: number; r: number; high: number }
/** Something that stands upright and is round; `r1`: its radius at the top. */
interface Drum { x: number; z: number; low: number; top: number; r: number; r1: number }
/** A round floor, `deep` thick; its rim need not be a circle. */
interface Plate { x: number; z: number; top: number; deep: number; widest: number; rim(angle: number): number }

const hit: Hit = { d: 0, nx: 0, ny: 1, nz: 0 };

export class Shapes {
  private readonly blocks: Block[] = []; private readonly beams: Beam[] = []; private readonly heaps: Heap[] = []; private readonly drums: Drum[] = []; private readonly plates: Plate[] = [];
  /** Shapes that are like none of these: each looks at `hit.d` for how near it has to be, and says so by `set`. */
  readonly others: ((x: number, y: number, z: number, hit: Hit, set: Set) => void)[] = [];

  block(x: number, y: number, z: number, hx: number, hy: number, hz: number, turn: number, sx = 0, sz = 0, ridge = 0): void { this.blocks.push({ x, y, z, hx, hy, hz, c: Math.cos(turn), s: Math.sin(turn), sx, sz, ridge, far: Math.hypot(hx, hy + ridge + Math.abs(sx) * hx + Math.abs(sz) * hz, hz) }); }
  beam(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1 = r0): void { const l = Math.hypot(bx - ax, by - ay, bz - az) || 1e-3; this.beams.push({ ax, ay, az, ux: (bx - ax) / l, uy: (by - ay) / l, uz: (bz - az) / l, l, r0, r1, x: (ax + bx) / 2, y: (ay + by) / 2, z: (az + bz) / 2, far: l / 2 + Math.max(r0, r1) }); }
  drum(x: number, z: number, low: number, top: number, r: number, r1 = r): void { this.drums.push({ x, z, low, top, r, r1 }); }
  heap(x: number, z: number, foot: number, r: number, high: number): void { this.heaps.push({ x, z, foot, r, high }); }
  plate(p: Plate): void { this.plates.push(p); }

  /** How far a place is from a box round everything, at least. */
  private bounds(): (x: number, y: number, z: number) => number {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], take = (x: number, y0: number, y1: number, z: number, r: number): void => { [x, z].forEach((v, k) => { lo[k * 2] = Math.min(lo[k * 2], v - r); hi[k * 2] = Math.max(hi[k * 2], v + r); }); lo[1] = Math.min(lo[1], y0); hi[1] = Math.max(hi[1], y1); };
    for (const o of this.blocks) take(o.x, o.y - o.far, o.y + o.far, o.z, Math.hypot(o.hx, o.hz));
    for (const o of this.beams) take(o.x, o.y - o.far, o.y + o.far, o.z, o.far);
    for (const o of this.drums) take(o.x, o.low, o.top, o.z, Math.max(o.r, o.r1));
    for (const o of this.heaps) take(o.x, o.foot, o.foot + o.high, o.z, o.r);
    for (const o of this.plates) take(o.x, o.top - o.deep, o.top, o.z, o.widest);
    return (x, y, z) => Math.max(lo[0] - x, x - hi[0], lo[1] - y, y - hi[1], lo[2] - z, z - hi[2]);
  }
  /** All of it as one. `off`: how far a place is from everything, at least; asked first, because nearly all places are far away. */
  solid(off = this.bounds()): Solid {
    const { blocks, beams, heaps, drums, plates, others } = this;
    let found = false;
    const set: Set = (d, nx, ny, nz) => { const l = Math.hypot(nx, ny, nz) || 1; hit.d = d; hit.nx = nx / l; hit.ny = ny / l; hit.nz = nz / l; found = true; };
    return (x, y, z, most) => {
      if (off(x, y, z) >= most) return null;
      hit.d = most; found = false;
      for (const o of plates) {
        const dx = x - o.x, dz = z - o.z, away = Math.hypot(dx, dz);
        if (away - o.widest >= hit.d) continue;
        const half = o.deep / 2, out = away - o.rim(Math.atan2(dz, dx)), over = Math.abs(y - o.top + half) - half, d = Math.max(out, over) < 0 ? Math.max(out, over) : Math.hypot(Math.max(out, 0), Math.max(over, 0));
        if (d < hit.d) { const up = y - o.top > -half ? 1 : -1, h = away || 1; if (d < 0) out > over ? set(d, dx / h, 0, dz / h) : set(d, 0, up, 0); else set(d, dx / h * Math.max(out, 0), up * Math.max(over, 0) + (d === 0 ? up : 0), dz / h * Math.max(out, 0)); }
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
        const dx = x - o.x, dz = z - o.z, h = Math.hypot(dx, dz) || 1e-6, t = o.r === o.r1 ? 0 : Math.min(1, Math.max(0, (y - o.low) / (o.top - o.low))), out = h - o.r - (o.r1 - o.r) * t, mid = (o.low + o.top) / 2, over = Math.abs(y - mid) - (o.top - o.low) / 2, up = y > mid ? 1 : -1, in_ = Math.max(out, over), d = in_ < 0 ? in_ : Math.hypot(Math.max(out, 0), Math.max(over, 0));
        if (d >= hit.d) continue;
        if (d <= 0) out > over ? set(d, dx / h, 0, dz / h) : set(d, 0, up, 0); else set(d, dx / h * Math.max(out, 0), up * Math.max(over, 0), dz / h * Math.max(out, 0));
      }
      for (const o of heaps) {
        const dx = x - o.x, dz = z - o.z, h = Math.hypot(dx, dz), l = Math.hypot(o.r, o.high), d = (h * o.high + (y - o.foot) * o.r - o.r * o.high) / l;
        if (d < hit.d && h - o.r < hit.d) h > 1e-6 ? set(Math.max(d, h - o.r), dx / h * o.high, o.r, dz / h * o.high) : set(d, 0, 1, 0);
      }
      for (const f of others) f(x, y, z, hit, set);
      return found ? hit : null;
    };
  }
}
