// Lava round an iron works: the old flow it stands on, with a brow of black columns where nobody has built a wall, young lava
// that has run over it and hung down from its edge, and heaps of slag, ore, coal and scrap.
import { BREAK, browOf, flowAt, SHEER, slopeOf, type Flow, type Heap, type Tongue, type Works } from "../../world/forge";
import { inX, inZ } from "../../world/stilts";
import { BOARD, HOT, IRON, type Kit, LAVA, mix, OLD, ORE, COAL, RUNNING, SHEET, SLAG, smooth, TAU, YOUNG } from "./kit";
import type { P3 } from "./pieces";

/** An uneven round with a flat back; its sides bulge in toes, each a little lower than the one before. */
export function* flow(k: Kit, f: Flow, w: Works): Generator<void> {
  const nu = f.rx > 30 ? 72 : 48, tops = [0.02, 0.4, 0.72, 0.9, 0.985], sides = f.young ? [0.05, 0.16, 0.30, 0.46, 0.63, 0.8, 0.93, 1.06] : [0.03, 0.10, 0.135, 0.27, 0.45, 0.64, 0.84, 1.06], n = tops.length + sides.length, W = nu + 1, at = new Float32Array(W * n * 3);
  // (It ends at the back of the great walls, or it would lie in their hearths.)
  const dug = w.banks.filter((b) => b.arches.length > 0), short = (x: number, z: number): number => { for (const b of dug) if (Math.abs(x - b.x) < b.hx - 0.3 && z > b.z - b.hz + 0.4) z = Math.max(f.z, b.z - b.hz + 0.4); return z; };
  for (let i = 0; i <= nu; i++) {
    const a = -(i % nu) / nu * TAU, c = Math.cos(a), s = Math.sin(a), { r, out } = browOf(f, a);
    for (let j = 0; j < n; j++) {
      const t = j < tops.length ? 0 : sides[j - tops.length], toe = t ? out * (f.young ? 0.42 : 0.13) * k.uneven(c * 6 + f.seed, s * 6 + t * 5, 1, 41) * Math.sin(Math.PI * Math.min(1, t)) : 0, d = t ? r + out * t + toe : r * tops[j], x = f.x + c * d, z = short(x, f.z + s * d), low = w.lie(x, z);
      const y = t ? mix(low, f.top, slopeOf(t, f.young)) + (t < 1 ? (f.young ? 2.2 : 0.7) * k.uneven(c * 9 + f.seed, s * 9 + t * 7, 1, 42) : -0.8) : f.top - (f.young ? 0.9 : 0.16) * (0.5 + 0.5 * k.uneven(x, z, f.young ? 3.4 : 4.2, 43)) - (f.young && j > 2 ? 0.5 * (j - 2) : 0);
      at.set([x, y, z], (j * W + i) * 3);
    }
    if (i % 8 === 7) yield;
  }
  k.use(LAVA, f.young ? YOUNG : OLD, 0.3 + 0.4 * k.shake());
  // (v runs up: from the foot to the middle.)
  k.sheet(nu, n - 1, (u, v, p) => { const o = ((n - 1 - Math.round(v * (n - 1))) * W + Math.round(u * nu)) * 3; p.x = at[o]; p.y = at[o + 1]; p.z = at[o + 2]; p.a = 9; p.b = p.y; p.open = v > 0.5 ? 1 : 0.55 + 0.45 * v * 2; }, true);
  yield;
  if (!f.young && f.top - w.lie(f.x, f.z + f.rz) > 5) yield* columns(k, f, w);
}

/** Where a flow has cooled slowly it stands in columns with six sides, broken off at different heights: they are its brow. */
function* columns(k: Kit, f: Flow, w: Works): Generator<void> {
  const steps = k.fine > 0 ? 1.62 : 2.3; let n = 0, m = 0;
  // From one side over the front to the other, and a little way round the back.
  for (let a = -0.62; a < Math.PI + 0.62;) {
    const c = Math.cos(a), s = Math.sin(a), { r, out } = browOf(f, a); a += steps / Math.max(18, r * 1.12); m++;
    const grown = k.uneven(a * 6 + f.seed, f.seed, 1.3, 44); if (grown < -0.62) continue;
    for (let row = 0; row < (grown > -0.05 ? 2 : 1); row++) {
      const off = r + 0.1 + out * SHEER * 0.55 + row * 1.35 + 0.45 * k.shake(), turn = a + (row ? 0.5 * steps / r : 0), x = f.x + Math.cos(turn) * off, z = f.z + Math.sin(turn) * off, size = steps * (0.55 + 0.17 * k.shake());
      // (Not before a wall, nor where something else stands or young lava lies.)
      if (w.banks.some((b) => Math.abs(inX(b, x, z)) < b.hx + 0.9 + 0.05 * (b.top - b.foot) && Math.abs(inZ(b, x, z)) < b.hz + 1.0) || w.flows.some((g) => g !== f && Math.hypot(g.x - x, g.z - z) < (g.young ? g.rx * 0.9 : 0)) || w.flows.some((g) => g !== f && !g.young && flowAt(g, x, z, w.lie) > f.top - 1)) continue;
      const low = Math.max(w.lie(x, z), mix(w.lie(x, z), f.top, BREAK) - 2.5), top = f.top - 0.12 - (row ? 0.7 + 4.5 * k.shake() ** 1.6 : 0.5 * k.shake()) - 2.4 * Math.max(0, k.uneven(a * 7, f.seed, 1, 49));
      column(k, x, low, z, Math.max(low + 1, top), size, k.shake(), 0.25 + 0.55 * k.shake(), c, s); n++;
      if (n % 6 === 5) yield;
    }
    if (m % 24 === 23) yield;
  }
}
/** One of them; the sides that look back into the flow (against ox, oz) are left out. */
function column(k: Kit, x: number, y0: number, z: number, y1: number, r: number, turn: number, dice: number, ox: number, oz: number): void {
  k.use(LAVA, OLD, dice); const pts = [0, 1, 2, 3, 4, 5].map((i): [number, number] => { const a = -(i / 6 + turn) * TAU, q = r * (0.9 + 0.05 * ((i * 7 + Math.floor(dice * 50)) % 5)); return [x + Math.cos(a) * q, z + Math.sin(a) * q]; });
  for (let i = 0; i < 6; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 6], nx = az - bz, nz = bx - ax, l = Math.hypot(nx, nz), e = nx * ((ax + bx) / 2 - x) + nz * ((az + bz) / 2 - z) > 0 ? 1 / l : -1 / l; if ((nx * ox + nz * oz) * e < -0.35) continue; const o = k.point(ax, y0, az, nx * e, 0, nz * e, 9, 0, 0, 0, 0.5); k.point(bx, y0, bz, nx * e, 0, nz * e, 9, 0, 0, 0, 0.5); k.point(bx, y1, bz, nx * e, 0.1, nz * e, 9, 5, 0, 0, 0.95); k.point(ax, y1, az, nx * e, 0.1, nz * e, 9, 5, 0, 0, 0.95); k.quad(o, o + 1, o + 2, o + 3); }
  const o = k.points; for (const [px, pz] of pts) k.point(px, y1, pz, 0, 1, 0, 9, 5, 0, 0, 1); for (let i = 1; i < 5; i++) k.corner(o, o + i, o + i + 1);
}

/** Young lava that has frozen on its way over an edge: a thick rope, wrinkled across. */
export function tongue(k: Kit, t: Tongue): void {
  const n = t.path.length - 1, sides = 9;
  k.use(LAVA, YOUNG, 0.5);
  k.sheet(sides, n * 2, (u, v, p) => {
    const q = v * n, i = Math.min(n - 1, Math.floor(q)), s = q - i, a = t.path[i], b = t.path[i + 1], c = t.path[Math.min(n, i + 2)], o = t.path[Math.max(0, i - 1)], dx = c[0] - o[0], dy = c[1] - o[1], dz = c[2] - o[2], l = Math.hypot(dx, dy, dz) || 1, end = Math.min(1, (1 - v) * n * 0.55 + 0.12), r = mix(t.r[i], t.r[i + 1], s) * end * (1 + 0.10 * Math.sin(q * 5.3) + 0.16 * k.uneven(u * 7, q * 1.3, 1, 45));
    // Across it, and away from what it lies on.
    const wide = (u - 0.5) * 2, g = wide * Math.PI * 0.62, up = Math.cos(g), side = Math.sin(g), ny = -dz / l * -1, nz = -dy / l;
    p.x = mix(a[0], b[0], s) + side * r; p.y = mix(a[1], b[1], s) + up * r * Math.max(0, ny) * 0.62 + (0.35 - 0.35 * Math.abs(wide)) * r * 0.4; p.z = mix(a[2], b[2], s) + up * r * Math.max(0, nz) * 0.62; p.a = 9; p.b = 5; p.open = 0.6 + 0.4 * up;
  });
}

/** What has been tipped or piled up. */
export function* heap(k: Kit, h: Heap, seed: number): Generator<void> {
  const scrap = h.stuff === "scrap", big = h.r > 6, nu = big ? 26 : 14, nv = big ? 8 : 4, dye = h.stuff === "ore" ? ORE : h.stuff === "coal" ? COAL : SLAG;
  k.use(LAVA, dye, 0.5);
  k.sheet(nu, nv, (u, v, p) => {
    const a = -u * TAU, gully = big ? 0.10 * k.uneven(Math.cos(a) * 5 + seed, Math.sin(a) * 5, 1, 46) : 0.05 * k.uneven(Math.cos(a) * 3 + h.x, Math.sin(a) * 3, 1, 46), out = h.r * (v < 0.01 ? 1.14 : 1 - v * 0.97) * (1 + gully * (1 - v) + 0.05 * k.uneven(u * 40, v * 9 + seed, 1.2, 47));
    p.x = h.x + Math.cos(a) * out; p.z = h.z + Math.sin(a) * out; p.y = h.y + (v < 0.01 ? -1.4 : h.high * (scrap ? Math.sqrt(v) : v * (1.06 - 0.06 * v))) + 0.25 * k.uneven(p.x, p.z, 1.9, 48) * (1 - v); p.a = 9; p.b = 2; p.open = 0.75 + 0.25 * v;
  }, true);
  yield;
  if (h.hot) {
    // The last load still glows on its way down, brightest where it has come to rest.
    for (const [a0, w0, heat, far] of [[1.9, 0.75, 1.0, 0.94], [1.35, 0.45, 0.75, 0.7], [2.5, 0.4, 0.5, 0.55]] as const) {
      k.use(HOT, RUNNING); const n = 9, first = k.points;
      for (let i = 0; i <= n; i++) { const t = i / n, v = 0.97 - t * far, a = a0 + 0.10 * Math.sin(t * 7 + a0 * 5), out = h.r * (1 - v * 0.97) * 1.03 + 0.12, y = h.y + h.high * v * (1.06 - 0.06 * v) + 0.22, x = h.x + Math.cos(a) * out, z = h.z + Math.sin(a) * out, wide = w0 * (0.5 + 0.9 * t) * (i === n ? 0.3 : 1); for (const e of [-1, 1]) k.point(x - Math.sin(a) * e * wide * -1, y, z + Math.cos(a) * e * wide * -1, Math.cos(a) * 0.5, 0.85, Math.sin(a) * 0.5, e * wide, t * h.r * 1.2, heat * (0.55 + 0.45 * smooth(0, 0.8, t)), 1); if (i) { const o = first + i * 2; k.quad(o - 2, o - 1, o + 1, o); } }
    }
    const x = h.x + Math.cos(1.9) * h.r * 0.75, z = h.z + Math.sin(1.9) * h.r * 0.75; k.lamp(x, h.y + h.high * 0.35 + 1.2, z, 2.2, 9, 1.5); k.smokes.push({ x: h.x, y: h.y + h.high * 0.6, z: h.z + 2, strong: 0.4, great: 0.75 });
  }
  if (!scrap) return;
  // What nobody could use any more: sheets, ribs and struts of aircraft, a wheel.
  for (let i = 0; i < 26; i++) {
    const a = k.shake() * TAU, q = Math.sqrt(k.shake()) * 0.95, x = h.x + Math.cos(a) * h.r * q, z = h.z + Math.sin(a) * h.r * q, y = h.y + h.high * Math.sqrt(Math.max(0, 1 - q)) + 0.25, what = k.shake();
    if (what < 0.42) { k.use(BOARD, SHEET); k.box(x, y, z, 0.5 + 0.9 * k.shake(), 0.025, 0.4 + 0.6 * k.shake(), k.shake() * 3, (k.shake() - 0.5) * 1.6, (k.shake() - 0.5) * 1.2, true); }
    else if (what < 0.75) { const l = 1.5 + 2.5 * k.shake(), t = k.shake() * TAU, up = 0.3 + 1.4 * k.shake(), bow = 0.5 * k.shake(), at = (s: number): P3 => [x + Math.cos(t) * l * (s - 0.3), y + up * s + bow * Math.sin(s * 3), z + Math.sin(t) * l * (s - 0.3)]; k.use(IRON, 0); k.pole([at(0), at(0.33), at(0.66), at(1)], 0.06 + 0.05 * k.shake(), 4); }
    else { k.use(IRON, 0); k.box(x, y, z, 0.3 + 0.3 * k.shake(), 0.2, 0.25 + 0.5 * k.shake(), k.shake() * 3, k.shake() - 0.5, k.shake() - 0.5, true); }
    if (i % 8 === 7) yield;
  }
}
