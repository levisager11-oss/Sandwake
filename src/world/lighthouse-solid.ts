// What of a village at a lighthouse one can run into: terraces, houses, stairs, the tower, the quay and its arches, the
// bridge, boats, cranes, walls. Simple shapes, from the same numbers from which it is drawn. Cloth, ropes and nets give way.
import { BAYS, eyeIn, eyeOut, PIER, RING, rimOf, rowsIn, rowTop, SLAB, SPAN, springOf, TAU, THICK, WIDE, type Lighthouse } from "./lighthouse";
import { Shapes, type Solid } from "./shapes";

/** How thick a parapet is and how high (m). */
export const PARAPET = 0.4, HIGH = 0.95;

export function lightSolid(v: Lighthouse): Solid {
  const all = new Shapes(), block = all.block.bind(all), beam = all.beam.bind(all), { far } = v;
  // --- The quay, its piers, and the arches between them.
  all.plate({ x: 0, z: far, top: 0, deep: SLAB, widest: WIDE, rim: () => WIDE });
  for (const p of v.piers) { const top = springOf(0) + 2.5; block(p.x, (p.foot + top) / 2, p.z, PIER, (top - p.foot) / 2, THICK / 2, p.angle); }
  for (const p of v.inner) block(p.x, (p.foot - SLAB) / 2, p.z, 1.3, (-SLAB - p.foot) / 2, 1.3, p.angle);
  const rows = v.piers.map((p, k) => rowsIn(p, v.piers[(k + 1) % BAYS]));
  all.others.push((x, y, z, hit, set) => {
    if (y > 0) return;
    const dz = z - far, r = Math.hypot(x, dz) || 1e-6, across = Math.abs(r - RING) - THICK / 2;
    if (across >= hit.d) return;
    // Which bay, and how far from its middle along the ring. (Its piers stand half a bay to both sides.)
    const turn = Math.atan2(x, dz) / TAU * BAYS + BAYS, bay = Math.round(turn) % BAYS, u = (turn - Math.round(turn)) / BAYS * TAU * RING;
    for (let n = 0; n < rows[(bay + BAYS - 1) % BAYS]; n++) {
      const top = rowTop(n), spring = springOf(n), arch = y < spring ? Math.abs(u) - SPAN : Math.hypot(u, y - spring) - SPAN, over = y - top, low = spring - y, d = Math.max(across, over, low, -arch);
      if (d >= hit.d) continue;
      if (d === across) set(d, Math.sign(r - RING) * x / r, 0, Math.sign(r - RING) * dz / r);
      else if (d === over) set(d, 0, 1, 0); else if (d === low) set(d, 0, -1, 0);
      else { const l = Math.hypot(u, y - spring) || 1, a = Math.atan2(x, dz); set(d, -u / l * Math.cos(a), -(y - spring) / l, u / l * Math.sin(a)); }
    }
  });
  // --- Terraces. (A round one is as uneven as it is drawn.)
  for (const t of v.terraces) {
    if (t.r > 0) all.plate({ x: t.x, z: t.z, top: t.y, deep: t.y - t.low, widest: t.r * 1.07, rim: (a) => rimOf(t, Math.PI / 2 - a) });
    else block(t.x, (t.y + t.low) / 2, t.z, t.hx, (t.y - t.low) / 2, t.hz, t.turn);
  }
  for (const s of v.stairs) {
    const [a, b] = s.a[1] < s.b[1] ? [s.a, s.b] : [s.b, s.a], n = s.round ? 6 : 1;
    for (let k = 0; k < n; k++) {
      const at = (t: number): [number, number, number] => { if (!s.round) return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; const q = s.round.from + (s.round.to - s.round.from) * t; return [s.round.x + Math.sin(q) * s.round.r, a[1] + (b[1] - a[1]) * t, s.round.z + Math.cos(q) * s.round.r]; };
      const p = at(k / n), q = at((k + 1) / n), dx = q[0] - p[0], dz = q[2] - p[2], run = Math.hypot(dx, dz) || 0.1, mid = (p[1] + q[1]) / 2, deep = Math.min(mid - s.low, 9) / 2;
      block((p[0] + q[0]) / 2, mid - deep, (p[2] + q[2]) / 2, s.wide / 2, deep, run / 2, Math.atan2(dx, dz), 0, (q[1] - p[1]) / run);
    }
  }
  // --- Houses. (A ruin still has its walls.)
  for (const h of v.houses) {
    block(h.x, h.y + h.wall / 2 - 0.4, h.z, h.hx, h.wall / 2 + 0.4, h.hz, h.turn);
    if (h.peak > 0 && h.cover !== "flat" && h.ruin < 0.45) block(h.x, h.y + h.wall, h.z, h.hx + 0.2, 0.1, h.hz + 0.25, h.turn, 0, 0, h.peak);
  }
  // --- The tower and its lamp.
  for (const s of v.stages) {
    if (s.sides === 4) { /* (Its pieces reach into each other, or one would find a surface between them.) */ const n = Math.max(1, Math.round((s.high - s.low) / 18)); for (let k = 0; k < n; k++) { const y0 = s.low + (s.high - s.low) * k / n, y1 = s.low + (s.high - s.low) * (k + 1) / n, r = s.r0 + (s.r1 - s.r0) * (k + 0.5) / n, low = k ? y0 - 2.5 : y0; block(s.x, (low + y1) / 2, s.z, r, (y1 - low) / 2, r, s.turn); } }
    else all.drum(s.x, s.z, s.low, s.high, s.r0 * (s.sides ? 1.04 : 1), s.r1 * (s.sides ? 1.04 : 1));
  }
  const { light: l } = v;
  if (l.kind === "house") { all.drum(l.x, l.z, l.y - 3.7, l.y - 3.1, l.r + 1.9); all.drum(l.x, l.z, l.y - 3.1, l.y + 2.6, l.r); all.drum(l.x, l.z, l.y + 2.6, l.y + 5.2, l.r + 0.3, 0.3); beam(l.x, l.y + 5, l.z, l.x, l.top, l.z, 0.12); }
  else if (l.kind === "crown") all.drum(l.x, l.z, l.y - 3.4, l.y + 4.1, l.r + 0.9);
  else { all.drum(l.x, l.z, l.y - 2.4, l.y + 2.4, l.r); beam(l.x, l.y, l.z, l.x, l.y + 8, l.z, 0.2); }
  if (v.eye) {
    const e = v.eye, n = 14; for (let k = 0; k < n; k++) { const y0 = e.low + (e.top - e.low) * k / n - (k ? 1.5 : 0), y1 = e.low + (e.top - e.low) * (k + 1) / n, m = (y0 + y1) / 2, i = eyeIn(e, m), o = eyeOut(e, m); if (i < 0.4) { block(e.x, m, e.z, o, (y1 - y0) / 2, e.hz, 0); continue; } for (const w of [-1, 1]) block(e.x + w * (i + o) / 2, m, e.z, (o - i) / 2, (y1 - y0) / 2, e.hz, 0); }
  }
  // --- The bridge: its deck with both parapets, and what it stands on.
  const { a, b, wide, lost } = v.bridge, dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz), turn = Math.atan2(dx, dz), rise = (b[1] - a[1]) / run;
  for (const [t0, t1] of lost ? [[0, lost[0]], [lost[1], 1]] : [[0, 1]]) { const m = (t0 + t1) / 2, x = a[0] + dx * m, y = a[1] + (b[1] - a[1]) * m, z = a[2] + dz * m, half = run * (t1 - t0) / 2; block(x, y - 0.8, z, wide / 2, 0.8, half, turn, 0, rise); for (const e of [-1, 1]) block(x + Math.cos(turn) * e * (wide / 2 - PARAPET / 2), y + HIGH / 2, z - Math.sin(turn) * e * (wide / 2 - PARAPET / 2), PARAPET / 2, HIGH / 2, half, turn, 0, rise); }
  for (const p of v.bridge.piers) { const y = a[1] + (b[1] - a[1]) * p.t - 1; block(a[0] + dx * p.t, (p.foot + y) / 2, a[2] + dz * p.t, wide / 2 - 0.1, (y - p.foot) / 2, 1.3, turn); }
  // --- Outside.
  for (const o of v.boats) { const px = Math.sin(o.turn) * o.long * 0.4, pz = Math.cos(o.turn) * o.long * 0.4; beam(o.x - px, o.y + 0.3, o.z - pz, o.x + px, o.y + 0.3, o.z + pz, 0.55); }
  for (const w of v.winches) { const s = Math.sin(w.turn), c = Math.cos(w.turn); beam(w.x, w.y, w.z, w.x, w.tip + 0.6, w.z, 0.4, 0.25); beam(w.x - s * 2, w.y + 2, w.z - c * 2, w.x + s * w.long, w.tip, w.z + c * w.long, 0.35, 0.2); }
  for (const w of v.walls) block(w.x, w.y + w.high / 2, w.z, w.half, w.high / 2, 0.3, w.turn);
  if (v.descent) {
    for (const f of v.descent.flights) { const fx = f.b[0] - f.a[0], fz = f.b[2] - f.a[2], l_ = Math.hypot(fx, fz) || 0.1; block((f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2 - 0.2, (f.a[2] + f.b[2]) / 2, 0.8, 0.2, l_ / 2, Math.atan2(fx, fz), 0, (f.b[1] - f.a[1]) / l_); }
    const p = v.descent.stage; block(p.x, p.y - 0.3, p.z, p.hx, 0.3, p.hz, p.turn);
  }
  return all.solid();
}
