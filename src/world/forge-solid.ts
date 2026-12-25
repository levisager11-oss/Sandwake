// What of an iron works one can run into: the flow it stands on, its walls, houses, chimneys and furnaces, the piers and arches
// under the table, iron ways and what they stand on, heaps, the tall thing. Simple shapes, from the same numbers from which
// it is drawn. Chains, cloth and ropes give way.
import { BREAK, browOf, CROWN, craneAt, flowAt, PIERS, SHEER, SLAB, SPAN, TOWER, wheelAt, type Bank, type P3, type Way, type Works } from "./forge";
import { inX, inZ, outX, outZ } from "./stilts";
import { ask, shapes, type Hit, type Solid } from "./stilts-solid";

const hit: Hit = { d: 0, nx: 0, ny: 1, nz: 0 };

export function solidOf(w: Works): Solid {
  const all = shapes(), { heaps, block, beam } = all, line = (a: P3, b: P3, r0: number, r1 = r0): void => beam(a[0], a[1], a[2], b[0], b[1], b[2], r0, r1);
  /** Something square that gets narrower towards its top, in a few steps, each of them from the ground up: whoever is in it is led out at its side. */
  const tapered = (x: number, z: number, turn: number, y0: number, y1: number, a: readonly [number, number], b: readonly [number, number], n: number): void => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, h = (y1 - y0) * (i + 1) / n / 2; block(x, y0 + h, z, a[0] + (b[0] - a[0]) * t, h, a[1] + (b[1] - a[1]) * t, turn); } };

  // --- Under the table: piers, and what is left of the wall over a round arch.
  for (const p of piersOf(w)) tapered(p.x, p.z, p.turn, p.foot, -SLAB, [PIERS.across + PIERS.more, PIERS.deep + PIERS.more], [PIERS.across, PIERS.deep], 2);
  { const low = w.lie(0, w.far) - 1, m = PIERS.r * Math.cos(Math.PI / PIERS.many); beam(0, low, w.far, 0, -SLAB - PIERS.heart, w.far, PIERS.heart + 0.7, PIERS.heart);
    for (let k = 0; k < PIERS.many; k++) {
      const a = (k + 1) / PIERS.many * Math.PI * 2, o = { x: Math.cos(a) * m, z: w.far + Math.sin(a) * m, turn: Math.PI / 2 - a };
      block(o.x, -(SLAB + CROWN) / 2, o.z, SPAN, (CROWN - SLAB) / 2, 1.1, o.turn);
      for (const e of [-1, 1]) block(outX(o, e * SPAN * 0.87, 0), -CROWN - SPAN * 0.25, outZ(o, e * SPAN * 0.87, 0), SPAN * 0.13, SPAN * 0.25, 1.1, o.turn);
    } }
  // --- What is built of stone.
  for (const b of w.banks) {
    const more = (y: number): number => b.lean * (b.top - y), n = b.top - b.foot > 6 ? 3 : 1;
    tapered(b.x, b.z, b.turn, b.foot, b.top, [b.hx + more(b.foot), b.hz + more(b.foot)], [b.hx, b.hz], n);
    for (const [p, q] of parapetsOf(b, w)) block((p[0] + q[0]) / 2, p[1] + 0.5, (p[2] + q[2]) / 2, 0.1, 0.5, Math.hypot(q[0] - p[0], q[2] - p[2]) / 2, Math.atan2(q[0] - p[0], q[2] - p[2]));
  }
  // (Houses reach far down into the flow, or one would be pushed out of them through the floor.)
  for (const h of w.houses) {
    const wall = h.ruin > 0.5 ? h.wall * 0.75 : h.wall; block(h.x, h.y + wall / 2 - 2.5, h.z, h.hx, wall / 2 + 2.5, h.hz, h.turn);
    if (h.peak > 0 && h.ruin < 0.5) block(h.x, h.y + h.wall / 2, h.z, h.hx + 0.2, h.wall / 2 + 0.15, h.hz + 0.25, h.turn, 0, 0, h.peak);
  }
  for (const s of w.stacks) beam(s.x, s.y - 0.5, s.z, s.x, s.top - s.r1 * 0.8, s.z, s.r0, s.r1);
  for (const f of w.furnaces) beam(f.x, f.y - 0.5, f.z, f.x, f.top - f.r1 * 0.8, f.z, f.r0, f.r1);
  for (const b of w.bellows) block(b.x, b.y + b.high / 2, b.z, b.r, b.high / 2, b.r * 0.8, b.turn);
  for (const h of w.heaps) heaps.push({ x: h.x, z: h.z, r: h.r, high: h.high, y: h.y });
  for (const s of w.stores) { const high = s.kind === "ribs" ? 1.5 : 0.6; block(s.x, s.y + high, s.z, s.hx, high, s.hz, s.turn); }
  for (const p of w.pipes) for (let i = 1; i < p.path.length; i++) line(p.path[i - 1], p.path[i], p.r);
  for (const t of w.tongues) for (let i = 2; i < t.path.length; i += 2) line(t.path[i - 2], t.path[i], t.r[i - 2] * 0.9, t.r[i] * 0.9);
  // --- Ways. (Of one that has fallen nothing is left that would stop anybody.)
  const slab = (a: P3, b: P3, wide: number, thick: number): void => { const dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz) || 0.1; block((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - thick / 2, (a[2] + b[2]) / 2, wide / 2, thick / 2, run / 2, Math.atan2(dx, dz), 0, (b[1] - a[1]) / run); };
  for (const v of w.ways) { if (v.lost) continue; if (v.kind === "steps") slab(v.a, v.b, v.wide, 2.4); else { slab(v.a, v.b, v.wide, 0.5); for (const l of legsOf(v, w)) for (const [p, q] of l) line(p, q, 0.16); } }
  if (!w.bridge.lost) { const { a, b } = w.bridge; slab(a, b, 2.9, 0.7); }
  for (const l of propsOf(w)) for (const [p, q] of l) line(p, q, 0.24);
  // --- The tall thing. (A chimney and a row of them are among the chimneys.)
  const m = w.mark;
  if (m.kind === "wheel") {
    const { neck, hub } = wheelAt(m); tapered(m.x, m.z, m.turn, m.y - 0.5, m.y + 11, [4.4, 4.4], [3.3, 3.3], 3); beam(m.x, m.y + 11, m.z, m.x, neck, m.z, 2.2, 1.2);
    line(hub, [m.x - Math.sin(m.turn) * 8.5, hub[1], m.z - Math.cos(m.turn) * 8.5], 0.6, 0.3); if (!w.left) block(hub[0], hub[1], hub[2], m.r * 0.92, m.r * 0.92, 0.35, m.turn);
  } else if (m.kind === "crane") {
    const { head, heel, tip, back } = craneAt(m); beam(m.x, m.y, m.z, head[0], head[1], head[2], 0.8, 0.5); if (!w.left) line(heel, tip, 0.7, 0.35); block(back[0], back[1], back[2], 1.7, 1.5, 1.7, m.turn); line(back, [m.x, m.y + 3.4, m.z], 0.5);
  } else if (m.kind === "bell") { tapered(m.x, m.z, m.turn, m.y - 0.5, m.top - TOWER.roof - TOWER.open, [TOWER.low, TOWER.low], [TOWER.high, TOWER.high], 3); block(m.x, m.top - TOWER.roof - TOWER.open / 2, m.z, TOWER.high, TOWER.open / 2, TOWER.high, m.turn); block(m.x, m.top - TOWER.roof, m.z, TOWER.high + 0.6, 0.15, TOWER.high + 0.6, m.turn, 0, 0, TOWER.roof); }

  const rest = ask(all, w.far, SLAB / 2, [80, 80, Math.max(46, m.top + 3)]);
  return (x, y, z, most) => {
    let found = rest(x, y, z, most), d = found ? found.d : most;
    // Flows: over their backs, and beside their slopes.
    for (const f of w.flows) {
      const dx = x - f.x, dz = z - f.z, off = Math.hypot(dx, dz) || 1e-3; if (off - Math.max(f.rx, f.rz) * 1.3 - 34 > d || y - f.top > d) continue;
      const { r, out } = browOf(f, Math.atan2(dz, dx)), low = Math.min(f.top - 1, w.lie(x, z)), over = y - f.top;
      // What has fallen, a cone; and over that the rock that still stands, as steep as a wall. (Young ones are only the first.)
      const top = f.young ? f.top : low + (f.top - low) * BREAK, from = f.young ? r : r + out * SHEER, run = r + out - from, tall = top - low, l = Math.hypot(tall, run), beside = off - r - out * SHEER * 0.6, slope = Math.max(((off - from) * tall - (top - y) * run) / l, y - top), wall = f.young ? 1e9 : Math.max(beside, over), far = Math.min(slope, wall);
      if (far >= d) continue;
      const rock = wall < slope, flat = rock ? over > beside : y - top >= slope, k = flat ? 0 : rock ? 1 : tall / l;
      d = hit.d = far; hit.nx = dx / off * k; hit.nz = dz / off * k; hit.ny = flat ? 1 : rock ? 0 : run / l; found = hit;
    }
    return found;
  };
}

// --- What the picture asks for as well -------------------------------------------------------------------------------
/** The piers of the table: where each stands, how it is turned (its own z the way out), and its foot under the ground. */
export function piersOf(w: Works): { x: number; z: number; turn: number; foot: number }[] {
  return Array.from({ length: PIERS.many }, (_, k) => { const a = (k + 0.5) / PIERS.many * Math.PI * 2, x = Math.cos(a) * PIERS.r, z = w.far + Math.sin(a) * PIERS.r; return { x, z, turn: Math.PI / 2 - a, foot: Math.min(w.lie(x, z), w.lie(x + 3, z), w.lie(x - 3, z), w.lie(x, z + 3), w.lie(x, z - 3)) - 0.8 }; });
}
/** Pairs of legs that carry an iron way, each with the ends of its beams. Where it lies on something it needs none. */
export function legsOf(v: Way, w: Works): [P3, P3][][] {
  const dx = v.b[0] - v.a[0], dz = v.b[2] - v.a[2], run = Math.hypot(dx, dz), n = Math.max(1, Math.round(run / 7.5)), out: [P3, P3][][] = [];
  for (let i = 0; i <= n; i++) {
    const t = Math.min(0.97, Math.max(0.03, i / n)), x = v.a[0] + dx * t, z = v.a[2] + dz * t, y = v.a[1] + (v.b[1] - v.a[1]) * t - 0.3, pair: [P3, P3][] = [];
    for (const e of [-1, 1]) { const sx = -dz / run * e, sz = dx / run * e, half = v.wide / 2 - 0.15, px = x + sx * half, pz = z + sz * half, low = Math.min(ground(w, px, pz, y), ground(w, px + 1.6, pz, y), ground(w, px - 1.6, pz, y), ground(w, px, pz + 1.6, y), ground(w, px, pz - 1.6, y)); if (y - low < 0.6) continue; const spread = half + (y - low) * 0.05; pair.push([[x + sx * spread, low - 0.4, z + sz * spread], [x + sx * half, y, z + sz * half]]); }
    if (pair.length === 2) out.push(pair);
  }
  return out;
}
/** What carries the bridge: two pairs of legs, close together, about in the middle between the works and the table. */
export function propsOf(w: Works): [P3, P3][][] {
  const { a, b } = w.bridge, dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz), out: [P3, P3][][] = [];
  for (const t of run > 38 ? [0.34, 0.68] : [0.52]) for (const f of [-1, 1]) {
    const at = t + f * 1.1 / run, x = a[0] + dx * at, z = a[2] + dz * at, y = a[1] + (b[1] - a[1]) * at - 0.8, pair: [P3, P3][] = [];
    for (const e of [-1, 1]) { const sx = -dz / run * e, sz = dx / run * e, ux = dx / run * f, uz = dz / run * f, low = ground(w, x + sx * 2.6, z + sz * 2.6, y), more = (y - low) * 0.055; pair.push([[x + sx * (1.3 + more) + ux * more, low - 0.6, z + sz * (1.3 + more) + uz * more], [x + sx * 1.3, y, z + sz * 1.3]]); }
    out.push(pair);
  }
  return out;
}
/** What lies under a place: lava, a flow, a floor, or a roof one had to build on. */
function ground(w: Works, x: number, z: number, y: number): number {
  let on = w.lie(x, z);
  for (const f of w.flows) if (f.top < y + 0.3) on = Math.max(on, flowAt(f, x, z, w.lie));
  for (const b of w.banks) if (b.top < y + 0.3 && Math.abs(inX(b, x, z)) < b.hx && Math.abs(inZ(b, x, z)) < b.hz) on = Math.max(on, b.top);
  return on;
}
/** The rails round the top of a great wall: along its front and its sides, but not where a way arrives. */
export function parapetsOf(b: Bank, w: Works): [P3, P3][] {
  if (!b.rail) return [];
  const out: [P3, P3][] = [], X = b.hx - 0.3, Z = b.hz - 0.3, gates: [number, number, number][] = [[w.bridge.a[0], w.bridge.a[2], 1.9]];
  for (const v of w.ways) for (const p of [v.a, v.b]) if (Math.abs(p[1] - b.top) < 1.4) gates.push([p[0], p[2], v.wide / 2 + 0.5]);
  for (const [a0, b0, a1, b1] of [[-X, Z, X, Z], [-X, -Z * 0.2, -X, Z], [X, -Z * 0.2, X, Z]] as const) {
    const long = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.round(long / 1.2)), at = (i: number): P3 => { const a = a0 + (a1 - a0) * i / n, c = b0 + (b1 - b0) * i / n; return [outX(b, a, c), b.top, outZ(b, a, c)]; };
    let from = -1;
    for (let i = 0; i <= n; i++) {
      const p = at(i), shut = gates.some(([x, z, r]) => Math.hypot(x - p[0], z - p[2]) < r + 0.8) || w.houses.some((h) => Math.abs(inX(h, p[0], p[2])) < h.hx + 0.2 && Math.abs(inZ(h, p[0], p[2])) < h.hz + 0.2) || w.banks.some((o) => o !== b && o.top > b.top + 1 && Math.abs(inX(o, p[0], p[2])) < o.hx + 0.3 && Math.abs(inZ(o, p[0], p[2])) < o.hz + 0.3);
      if (!shut && from < 0) from = i; if ((shut || i === n) && from >= 0) { const to = shut ? i - 1 : i; if (to > from) out.push([at(from), at(to)]); from = -1; }
    }
  }
  return out;
}
