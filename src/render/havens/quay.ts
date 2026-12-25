// The landing table of a lighthouse: a round quay of stone slabs on a ring of arches. Where the edge of the rock runs under it
// the piers go down along its wall, with a second row of arches between them, and a third. And the bridge to the village.
import { BAYS, PIER, RING, rowsIn, rowTop, SLAB, SPAN, springOf, TAU, THICK, WIDE, type Lighthouse } from "../../world/lighthouse";
import { HIGH, PARAPET } from "../../world/lighthouse-solid";
import { BOARD, IRON, type Kit, mix, PAVED, TABLE_STONE } from "./kit";
import { arch, block, face, ring, type Look } from "./masonry";
import { lantern, type P3 } from "./pieces";

export function* quay(k: Kit, v: Lighthouse): Generator<void> {
  const { far } = v, l: Look = { lime: v.strict ? 0 : v.left ? 0.12 : 0.3, strict: v.strict, top: 0.7 };
  k.use(BOARD, TABLE_STONE);
  k.sheet(48, 11, (u, w, p) => { const a = -u * TAU, r = (WIDE - 0.5) * (1 - w) + 0.02; p.x = Math.cos(a) * r; p.z = far + Math.sin(a) * r; p.y = 0; p.a = u * TAU * 21; p.b = r; p.c = p.x; p.d = Math.sin(a) * r; p.open = 1; }, true);
  yield;
  // Its rim: a broad step of single stones, and under it a ledge.
  ring(k, 0, far, 0, [[WIDE - 0.5, 0], [WIDE - 0.5, 0.06], [WIDE, 0.02], [WIDE, -0.62], [WIDE - 0.5, -0.8], [WIDE - 0.55, -SLAB]], 0, 0, { ...l, lime: v.left || v.strict ? l.lime : 0.8, foot: 0, top: 0 });
  k.use(BOARD, PAVED); k.sheet(24, 4, (u, w, p) => { const a = u * TAU, r = (RING - THICK / 2 + 0.1) * (1 - w) + 0.02; p.x = Math.cos(a) * r; p.z = far + Math.sin(a) * r; p.y = -SLAB; p.a = u * 90; p.b = r; p.c = 60; p.open = 0.3; }, true);
  yield;
  for (let n = 0; n < BAYS; n++) {
    const p = v.piers[n], q = v.piers[(n + 1) % BAYS], mid = p.angle + TAU / BAYS / 2, rows = rowsIn(p, q), half = SPAN + PIER;
    const at = (u: number, y: number, side: number): P3 => { const a = mid + u / RING, r = RING + (0.5 - side) * THICK; return [Math.sin(a) * r, y, far + Math.cos(a) * r]; };
    for (let m = 0; m < rows; m++) {
      arch(k, at, SPAN, half, springOf(m), rowTop(m), l, n * half * 2, k.fine > 0 ? 12 : 8);
      if (m) { const c = (u: number, side: number): P3 => at(u, rowTop(m), side); for (let i = 0; i < 3; i++) { const a = mix(-half, half, i / 3), b = mix(-half, half, (i + 1) / 3); face(k, c(a, 0), c(b, 0), c(b, 1), c(a, 1), { ...l, foot: 0, top: 0 }); } }
    }
    yield;
    // Each pier: thicker towards its foot, and where it is tall with a ledge at every row of arches.
    const top = springOf(0), rests: number[] = [top]; for (let m = 1; m < 4 && p.foot < springOf(m) - 1.5; m++) rests.push(rowTop(m), springOf(m)); rests.push(p.foot);
    for (let m = 0; m + 1 < rests.length; m++) { const high = rests[m], low = rests[m + 1], more = m * 0.10; if (high - low < 0.1) continue; block(k, p.x, p.z, low, high, PIER + more, THICK / 2 + more, p.angle, { ...l, foot: m + 2 === rests.length ? 1 : 0, top: 0.5 }, false); }
    const deep = rests.length - 2; for (let m = 0; m < deep; m += 2) block(k, p.x, p.z, rests[m] - 0.5, rests[m], PIER + 0.28 + m * 0.1, THICK / 2 + 0.28 + m * 0.1, p.angle, { ...l, foot: 0, top: 0 });
    if (!deep) block(k, p.x, p.z, top - 0.5, top, PIER + 0.25, THICK / 2 + 0.25, p.angle, { ...l, foot: 0, top: 0 });
    if (n % 2) yield;
  }
  for (const p of v.inner) { block(k, p.x, p.z, p.foot, -SLAB - 1, 1.3, 1.3, p.angle, { ...l, open: 0.6 }, false); block(k, p.x, p.z, -SLAB - 1.1, -SLAB, 1.9, 1.9, p.angle, { ...l, open: 0.4, foot: 0 }, false); }
  yield;
}

/** The bridge of stone. In a haven that has been left one of its arches lies on the rock below. */
export function* bridge(k: Kit, v: Lighthouse): Generator<void> {
  const { a, b, wide, piers, lost } = v.bridge, dx = b[0] - a[0], dz = b[2] - a[2], long = Math.hypot(dx, dz), ux = dx / long, uz = dz / long, W = wide / 2, stops = [0, ...piers.map((p) => p.t), 1], l: Look = { lime: v.strict ? 0 : v.left ? 0.15 : 0.55, strict: v.strict, top: 0.6, foot: 0.4 };
  /** Along the bridge, to its side, up from its deck. */
  const at = (t: number, e: number, up: number): P3 => [a[0] + dx * t - uz * e, mix(a[1], b[1], t) + up, a[2] + dz * t + ux * e], gone = (t: number): boolean => !!lost && t > lost[0] && t < lost[1], turn = Math.atan2(ux, uz);
  for (let n = 0; n + 1 < stops.length; n++) {
    const t0 = stops[n], t1 = stops[n + 1], half = (t1 - t0) * long / 2, span = Math.max(1, half - (n ? 1.0 : 0.3) * 0.5 - (n + 2 < stops.length ? 1.0 : 0.3) * 0.5), flat = Math.min(1, 4.6 / span), m = (t0 + t1) / 2;
    if (gone(m)) {
      // Broken ends: what is left of it stands out a little over the last pier.
      for (const [t, e] of [[lost![0], 1], [lost![1], -1]] as const) { const from = e > 0 ? t0 : t1; const [x, y, z] = at((from + t) / 2, 0, 0); block(k, x, z, y - 1.5 - k.shake(), y, W, Math.abs(t - from) * long / 2, turn, { ...l, lime: 0.05 }); for (let i = 0; i < 3; i++) { const [px, py, pz] = at(t + e * 0.012 * (i + 1), (i - 1) * W * 0.6, -0.9 - 0.5 * k.shake()); block(k, px, pz, py - 0.5, py + 0.2 + 0.5 * k.shake(), 0.5, 0.4 + 0.4 * k.shake(), turn + 0.4 * (k.shake() - 0.5), { ...l, lime: 0 }); } }
      const [x, , z] = at(m, 0, 0), low = v.lie.ground(x, z); for (let i = 0; i < 9; i++) { const r = 4.4 * Math.sqrt(k.shake()), q = k.shake() * TAU, s = 0.4 + 0.8 * k.shake(), px = x + Math.cos(q) * r, pz = z + Math.sin(q) * r, g = v.terraces.reduce((h, t) => Math.hypot(px - t.x, pz - t.z) < t.r - 0.5 ? Math.max(h, t.y) : h, low); block(k, px, pz, g - 0.4, g + s * 0.8, s, s * 0.7, k.shake() * 3, { ...l, lime: 0.05 }); }
      continue;
    }
    // (The arch is flatter than a half circle where it is wide.)
    const put = (u: number, y: number, side: number): P3 => { const t = m + u / long, deck = at(t, side ? -W : W, 0); return [deck[0], deck[1] - 0.9 - (span - y) * flat, deck[2]]; };
    arch(k, (u, y, side) => y >= span + 0.89 ? at(m + u / long, side ? -W : W, 0) : put(u, y, side), span, half, 0, span + 0.9, l, n * 20, 10);
    yield;
  }
  for (const [n, p] of piers.entries()) { const [x, y, z] = at(p.t, 0, 0), h0 = (stops[n + 1] - stops[n]) * long / 2, flat = Math.min(4.6, h0 - 1) + 0.9; block(k, x, z, p.foot, y - flat + 0.05, W + 0.02, 1.0, turn, { ...l, foot: 1 }, false); block(k, x, z, p.foot, y - flat - 0.3, W + 0.45, 1.0 + 0.35, turn, { ...l, foot: 1 }); }
  yield;
  // The deck, and its parapets.
  for (const [t0, t1] of lost ? [[0, lost[0]], [lost[1], 1]] : [[0, 1]]) {
    const n = Math.max(1, Math.round((t1 - t0) * long / 5)); k.use(BOARD, PAVED);
    k.sheet(1, n, (u, w, p) => { const t = mix(t0, t1, w), q = at(t, (0.5 - u) * 2 * W, 0.0); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = u * wide; p.b = t * long; p.c = 60; p.open = 0.92; });
    for (const e of [-1, 1]) { const o = e * W, i = e * (W - PARAPET), q = (t: number, s: number, up: number): P3 => at(t, s, up), c: Look = { ...l, lime: Math.min(1, l.lime + 0.25), foot: 0.2, top: 0 }, [s0, s1] = e < 0 ? [t0, t1] : [t1, t0]; face(k, q(s0, o, 0), q(s1, o, 0), q(s1, o, HIGH), q(s0, o, HIGH), c, n); face(k, q(s0, o, HIGH), q(s1, o, HIGH), q(s1, i, HIGH), q(s0, i, HIGH), c, n); face(k, q(s1, i, 0), q(s0, i, 0), q(s0, i, HIGH), q(s1, i, HIGH), c, n, 1, 0.75); for (const t of [t0, t1]) face(k, q(t, o, 0), q(t, i, 0), q(t, i, HIGH), q(t, o, HIGH), c); }
  }
  // Lamps on it, on arms of iron.
  if (!v.left) for (let i = 1, n = Math.round(long / 8); i < n; i++) for (const e of v.strict ? [-1, 1] : [i % 2 ? 1 : -1]) { const p = at(i / n, e * (W - PARAPET / 2), HIGH), y = p[1] + 1.7; k.use(IRON, 0); k.pole([[p[0], p[1] - 0.1, p[2]], [p[0], y, p[2]]], 0.045, 4); lantern(k, p[0], y + 0.1, p[2], 1.1, 7, 1.3); }
  yield;
}
