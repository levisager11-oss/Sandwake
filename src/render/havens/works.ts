// What people have built on and between their ledges: sails that catch the wind for the rooms below,
// curtains before the caves, a crane, bridges to the landing table, aircraft under their covers.
import { CLAY, CLOTH, type Kit, LINEN, mix, ROCK, SACK, smooth, WOOD } from "./kit";
import { banner, cloth, heap, jar, lantern, perch, type P3 } from "./pieces";

/** A wind catcher: two bowed spars like the edges of a tall leaf, sailcloth between them, turned towards
 * the wind on a short mast; from its foot a sleeve of cloth leads the air down into the roof. */
export function catcher(k: Kit, x: number, y: number, z: number, tall: number, wide: number, turn: number, dye: number, torn = 0, tilt = 0): void {
  const c = Math.cos(turn), s = Math.sin(turn), foot = tall * 0.24, high = tall - foot, lean = 0.10 + 0.06 * k.roll(), bow = (t: number): number => Math.sin(Math.PI * Math.min(1, t * 0.97 + 0.03) ** 0.72) * wide / 2;
  /** Across, up along the leaf (0 to 1), and out of it. */
  const at = (a: number, t: number, out: number): [number, number, number] => { const q = out + high * lean * t * t; return [x + c * a + s * q + tilt * (foot + high * t), y + foot + high * t, z - s * a + c * q]; };
  k.use(WOOD, 0);
  k.pole([[x, y - 0.3, z], [x + tilt * (foot + high * 0.3), y + foot + high * 0.30, z], at(0, 0.62, -0.25)], [0.20, 0.15, 0.09], 6);
  const n = 8;
  for (const e of [-1, 1]) k.pole(Array.from({ length: n + 1 }, (_, i) => at(e * bow(i / n), i / n, 0)), Array.from({ length: n + 1 }, (_, i) => mix(0.10, 0.045, i / n)), 5, 0, true);
  for (const t of [0.22, 0.48, 0.74]) k.pole([at(-bow(t), t, 0), at(0, t, -0.28), at(bow(t), t, 0)], 0.05, 4);
  if (torn < 1) {
    k.use(CLOTH, dye); k.torn = torn > 0 ? 1 : 0;
    const phase = k.roll(), nu = 6, nv = k.fine > 1 ? 12 : 8;
    k.sheet(nu, nv, (u, v, p) => {
      const q = (u - 0.5) * 2, t = 0.04 + v * 0.93, [px, py, pz] = at(q * bow(t) * 0.98, t, -(1 - q * q) * bow(t) * 0.62 - 0.03);
      p.x = px; p.y = py; p.z = pz; p.a = u * wide; p.b = v * high; p.c = 0.10 * (1 - q * q) + torn * 0.5 * v; p.d = phase + 2; p.open = 0.92;
    });
    // The sleeve.
    k.use(SACK, dye);
    if (torn <= 0) k.turned(x, y - 0.1, z, [[0.62, 0], [0.42, foot * 0.35], [0.40, foot * 0.75], [wide * 0.20, foot * 1.12]], 7, 0.8);
  }
  { const t = at(0, 1, 0); perch(k, t[0], t[1] + 0.02, t[2]); }
  k.torn = 0;
  if (torn <= 0) for (const e of [-1, 1]) { const p = at(e * bow(0.6), 0.6, 0); k.use(WOOD, 0); k.rope(k.hang(p, [x + c * e * 1.1 - s * 0.9, y, z - s * e * 1.1 - c * 0.9], 0.15, 4), 0.018, 0.03); }
}

/** Long cloths on a beam under the brow of a cave: they keep the sun out, and one sees them from afar. */
export function curtain(k: Kit, x: number, y: number, z: number, wide: number, long: number, dye: number, wall: (x: number, y: number) => number, loose = 1.5): void {
  k.use(WOOD, 0);
  k.pole([[x - wide / 2 - 0.5, y + 0.05, z], [x + wide / 2 + 0.5, y + 0.05 + 0.2 * (k.roll() - 0.5), z]], 0.09, 5);
  for (const e of [-1, 1]) k.pole([[x + e * wide * 0.42, y + 0.1, z], [x + e * wide * 0.42, y + 1.3, wall(x + e * wide * 0.42, y + 1.3) - 0.4]], 0.06, 4);
  banner(k, x, y, z, wide, long, dye, () => -1e9, loose);
}

/** The great cloths: hung from beams high up on the bare rock. They are what one sees of a haven from far away. */
export function pennon(k: Kit, x: number, top: number, wide: number, long: number, dye: number, wall: (x: number, y: number) => number): void {
  const z = Math.max(wall(x - wide * 0.4, top), wall(x, top), wall(x + wide * 0.4, top)) + 0.9;
  k.use(WOOD, 0); k.pole([[x - wide / 2 - 0.9, top + 0.1, z], [x + wide / 2 + 0.9, top - 0.1, z]], 0.19, 6);
  for (const e of [-0.44, 0, 0.44]) { k.use(WOOD, 0); k.pole([[x + e * wide, top + 0.15, z + 0.25], [x + e * wide, top + 0.5, wall(x + e * wide, top + 0.5) - 0.8]], 0.13, 5); k.pole([[x + e * wide, top, z], [x + e * wide, top - 1.6, wall(x + e * wide, top - 1.6) - 0.5]], 0.09, 4); }
  banner(k, x, top, z, wide, long, dye, wall, 1.7);
}

/** A lift: a platform on four ropes that somebody winds up and down between a ledge and a beam high above it. */
export function lift(k: Kit, x: number, z: number, foot: number, beam: number, wall: (x: number, y: number) => number): void {
  k.aside(() => {
    const W = 1.35, D = 0.95, back = wall(x, beam) - 0.6, tiny = k.tiny;
    for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([[x + e * W * 0.8, beam + 0.05, back], [x + e * W * 0.8, beam + 0.25, z + 1.2]], [0.17, 0.12], 5, 0, true); k.pole([[x + e * W * 0.8, beam - 2.4, wall(x + e * W * 0.8, beam - 2.4) - 0.3], [x + e * W * 0.8, beam + 0.05, z - 0.5]], 0.10, 4); perch(k, x + e * W * 0.8, beam + 0.36, z + 1.0); }
    // The drum the ropes run over.
    k.use(WOOD, 0); k.pole([[x - W * 1.1, beam + 0.42, z], [x + W * 1.1, beam + 0.42, z]], [0.26, 0.26], 8, 0, true);
    k.hoist = { low: foot + 1.9, high: beam + 0.3, way: Math.max(2, beam - foot - 4.2), phase: k.roll() };
    k.use(WOOD, 0); k.box(x, foot + 0.12, z, W, 0.07, D, 0, 0, 0, true);
    for (const e of [-1, 1]) { k.box(x + e * W * 0.96, foot + 0.55, z, 0.05, 0.05, D); for (const f of [-1, 1]) { k.box(x + e * W * 0.95, foot + 0.55, z + f * D * 0.95, 0.045, 0.45, 0.045); k.pole([[x + e * W * 0.95, foot + 0.95, z + f * D * 0.95], [x + e * W * 0.55, foot + 1.9, z], [x + e * W * 0.55, beam + 0.3, z]], 0.028, 3); } }
    k.tiny = true;
    heap(k, x - 0.35, foot + 0.18, z, 3, 0.4); k.use(CLAY, 0); jar(k, x + 0.6, foot + 0.2, z + 0.2, 1.05);
    k.tiny = tiny; k.hoist = null;
  });
}
/** Where cloth is dyed: a row of tall frames, long wet lengths over them, tubs of colour at their feet. */
export function dyers(k: Kit, x: number, y: (x: number) => number, z: (x: number) => number, n: number, dyes: readonly number[]): void {
  k.aside(() => {
    const step = 1.75, high = k.between(5.2, 6.4), at = (i: number): P3 => { const px = x + (i - n / 2) * step; return [px, y(px), z(px)]; };
    for (let i = 0; i <= n; i += 2) { const [px, py, pz] = at(i); k.use(WOOD, 0); k.pole([[px, py - 0.2, pz], [px + 0.05, py + high + 0.35, pz]], [0.10, 0.06], 5, 0, true); k.pole([[px, py + high * 0.7, pz], [px, py - 0.1, pz - 1.3]], 0.05, 4); perch(k, px + 0.05, py + high + 0.38, pz); }
    { const a = at(0), b = at(n); k.use(WOOD, 0); k.pole([[a[0] - 0.4, a[1] + high, a[2]], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + high - 0.08, (a[2] + b[2]) / 2], [b[0] + 0.4, b[1] + high, b[2]]], 0.055, 4); }
    for (let i = 0; i < n; i++) {
      const a = at(i + 0.14), b = at(i + 0.86), long = high * k.between(0.72, 0.93), dye = dyes[Math.floor(k.roll() * dyes.length)];
      cloth(k, [a[0], a[1] + high - 0.02, a[2] + 0.07], [b[0], b[1] + high - 0.02, b[2] + 0.07], [b[0] - 0.06, b[1] + high - long, b[2] + 0.1], [a[0] + 0.06, a[1] + high - long + k.between(-0.2, 0.2), a[2] + 0.1], dye, 0.03, [0.02, 0.75], 3, k.fine > 1 ? 9 : 6);
    }
    const tiny = k.tiny; k.tiny = true;
    for (let i = 1; i < n; i += 2) { const [px, py, pz] = at(i); k.use(CLAY, 0); k.turned(px, py - 0.05, pz + 0.9, [[0.42, 0], [0.55, 0.28], [0.58, 0.52], [0.50, 0.53], [0.44, 0.40], [0.02, 0.39]], 8, 0.8); }
    k.tiny = tiny;
  });
}

/** A small crane of timber at the edge of a ledge, with something on its rope. */
export function crane(k: Kit, x: number, y: number, z: number, turn: number, down: number): void {
  const c = Math.cos(turn), s = Math.sin(turn), p = (a: number, up: number, o = 0): P3 => [x + s * a + c * o, y + up, z + c * a - s * o];
  k.use(WOOD, 0); k.pole([p(0, -0.2), p(0.1, 5.6)], [0.19, 0.13], 6);
  k.use(WOOD, 0); k.pole([p(-0.9, 0.9), p(5.6, 6.7)], [0.15, 0.09], 6);
  k.use(WOOD, 0); k.pole([p(0.1, 5.5), p(-2.4, 0, 1.2)], 0.07, 4); k.pole([p(0.1, 5.5), p(-2.4, 0, -1.2)], 0.07, 4);
  k.rope([p(0.1, 5.6), p(5.5, 6.65)], 0.03); k.rope([p(5.5, 6.6), p(5.5, -down + 1.4)], 0.028, 0.12);
  const tiny = k.tiny; k.tiny = true;
  { const t = p(4.6, 6.62); perch(k, t[0], t[1], t[2]); }
  // Its winch, and a net full of jars.
  k.use(WOOD, 0); k.pole([p(-0.4, 1.15, -0.55), p(-0.4, 1.15, 0.55)], 0.2, 7, 0, true);
  k.use(SACK, LINEN); const [lx, ly, lz] = p(5.5, -down); k.turned(lx, ly, lz, [[0.1, 0], [0.55, 0.25], [0.62, 0.65], [0.36, 1.1], [0.05, 1.45]], 7);
  k.tiny = tiny;
}

/** An aircraft under its cover: one sees its back, the folded wings and the nose through the cloth. */
export function craft(k: Kit, x: number, y: number, z: number, turn: number, dye: number): void {
  const c = Math.cos(turn), s = Math.sin(turn), nu = k.fine > 1 ? 22 : 14, nv = k.fine > 1 ? 14 : 10, L = 4.7, W = 2.5, bump = (d: number, w: number): number => Math.exp(-(d * d) / (w * w));
  const high = (a: number, l: number): number => {
    const back = 2.0 * bump(a, 0.75) * smooth(-4.4, -2.4, l) * (1 - 0.55 * smooth(1.2, 4.6, l)), wing = 1.55 * bump(Math.abs(a) - 1.35 - 0.12 * l, 0.42) * smooth(-2.4, -1.0, l) * (1 - 0.35 * smooth(1.5, 4.6, l)), head = 0.75 * bump(a, 0.5) * bump(l + 3.9, 0.9);
    return Math.max(back, wing) + 0.35 * Math.min(back, wing) + head;
  };
  k.use(SACK, dye);
  k.sheet(nu, nv, (u, v, p) => {
    const a = (u - 0.5) * 2, l = (0.5 - v) * 2, rim = Math.max(Math.abs(a), Math.abs(l)) ** 6, px = a * W * (1 - 0.18 * l * l), pz = l * L, h = high(px, pz), fold = 0.07 * Math.sin(px * 5 + pz * 2.2 + 3 * Math.sin(pz)) * (1 - rim);
    const y1 = (Math.max(h, 0.55 * (1 - rim)) + fold) * (1 - rim) + 0.03; p.x = x + c * px + s * pz; p.z = z - s * px + c * pz; p.y = y + y1; p.a = 9; p.b = y1; p.open = 0.55 + 0.45 * Math.min(1, y1);
  });
  // Ropes over it, stones on its hem, and a spar that looks out.
  const tiny = k.tiny; k.tiny = true;
  for (const l of [-2.4, 0.2, 2.7]) { k.use(WOOD, 0); k.rope(Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 2 * W * 0.97; return [x + c * a + s * l, y + Math.max(0.05, high(a, l) * 1.02 + 0.09), z - s * a + c * l] as const; }), 0.025); }
  k.use(ROCK, 0); for (const [a, l] of [[-1, -0.6], [1, 0.1], [-1, 0.7], [0.6, 1], [-0.4, -1]]) k.box(x + c * a * W + s * l * L, y + 0.14, z - s * a * W + c * l * L, 0.24, 0.16, 0.2, k.roll() * 3);
  k.tiny = tiny;
}

/** A bridge of ropes and boards, hung over trestles that stand in the sand. */
export function bridge(k: Kit, a: P3, b: P3, props: readonly number[], ground: (x: number, z: number) => number, o: { lamps: boolean; dyes: readonly number[]; broken?: number; posts?: boolean }): void {
  const dx = b[0] - a[0], dz = b[2] - a[2], long = Math.hypot(dx, dz), ux = dx / long, uz = dz / long, W = 0.95, stops = [0, ...props, 1], gap = o.broken ?? 0;
  const tops: number[] = stops.map((t) => mix(a[1], b[1], t)), sag = (n: number): number => { const l = (stops[n + 1] - stops[n]) * long; return 0.018 * l + l * l * 0.00055; };
  const at = (t: number, side: number, up: number): [number, number, number] => {
    let n = 0; while (n < stops.length - 2 && t > stops[n + 1]) n++;
    const q = (t - stops[n]) / (stops[n + 1] - stops[n]);
    return [a[0] + dx * t - uz * side, mix(tops[n], tops[n + 1], q) - sag(n) * 4 * q * (1 - q) + up, a[2] + dz * t + ux * side];
  };
  /** Whether the bridge is missing there. */
  const lost = (t: number): boolean => gap > 0 && Math.abs(t - 0.56) < gap / 2;
  // Boards, each a little askew, some missing.
  const boards = Math.round(long / (k.fine > 1 ? 0.62 : 0.95)), turn = Math.atan2(ux, uz);
  for (let i = 0; i <= boards; i++) {
    const t = i / boards; if (lost(t) || (k.shake() < (gap > 0 ? 0.35 : 0.04))) continue;
    const [x, y, z] = at(t, 0, 0), t2 = Math.min(1, t + 0.01), [, y2] = at(t2, 0, 0);
    k.use(WOOD, 0); k.box(x, y, z, W + 0.12 * k.shake(), 0.045, long / boards * 0.42, turn + (k.shake() - 0.5) * 0.10, -Math.atan2(y2 - y, (t2 - t) * long + 1e-6) * 0.8, (k.shake() - 0.5) * 0.06);
  }
  const m = Math.round(long / 2.6);
  for (const side of [-1, 1]) for (const [up, half] of [[1.12, 0.035], [0.02, 0.045], [0.56, 0.018]]) {
    let run: [number, number, number][] = [];
    const flush = (): void => { if (run.length > 1) { k.use(WOOD, 0); k.rope(run, half, 0.06); } run = []; };
    for (let i = 0; i <= m; i++) { if (lost(i / m)) { flush(); continue; } run.push(at(i / m, side * (W + (up > 1 ? 0.12 : 0)), up)); }
    flush();
  }
  // What holds up the railing, and lamps on it.
  const tiny = k.tiny; k.tiny = true;
  for (let i = 1; i < m; i++) for (const side of [-1, 1]) { if (lost(i / m)) continue; k.use(WOOD, 0); k.rope([at(i / m, side * W, 0), at(i / m, side * (W + 0.12), 1.12)], 0.02); }
  k.tiny = tiny;
  if (o.lamps) for (let i = 3; i < m; i += 5) for (const side of [-1, 1]) { const [x, y, z] = at(i / m, side * (W + 0.12), 1.0); lantern(k, x, y, z, 0.6, 5, 1.1); }
  // Broken ends hang down.
  if (gap > 0) for (const [t, way] of [[0.56 - gap / 2, -1], [0.56 + gap / 2, 1]]) for (const side of [-1, 1]) {
    const [x, y, z] = at(t, side * W, 0), l = 5 + 5 * k.shake(), path = Array.from({ length: 6 }, (_, i) => [x - ux * way * 0.12 * l * Math.sin(i / 5 * 1.6), y - l * i / 5, z - uz * way * 0.12 * l * Math.sin(i / 5 * 1.6)] as const);
    k.use(WOOD, 0); k.rope(path, 0.045, 0.35);
    for (let i = 1; i < 5; i++) if (side > 0 && k.shake() < 0.7) { k.use(WOOD, 0); const [px, py, pz] = path[i]; k.box(px + uz * W * (0.4 + 0.5 * k.shake()), py, pz - ux * W * 0.5, W * (0.6 + 0.5 * k.shake()), 0.045, 0.2, turn, 1.2, (k.shake() - 0.5) * 1.2); }
  }
  // Trestles: four legs, crossed beams, and at both ends gate posts that hold the ropes.
  for (const [i, t] of stops.entries()) {
    const [x, y, z] = at(t, 0, 0), end = i === 0 || i === stops.length - 1, foot = end ? y - 0.4 : ground(x, z) - 1.2, high = y - foot;
    const leg = (e: number, f: number, up: number): [number, number, number] => { const q = end ? 0 : (1 - up) * high * 0.10; return [x - uz * e * (W + 0.35 + q) + ux * f * (end ? 0 : 0.5 + q * 0.8), foot + (high + (end ? 1.6 : 1.5)) * up, z + ux * e * (W + 0.35 + q) + uz * f * (end ? 0 : 0.5 + q * 0.8)]; };
    if (end && o.posts === false) continue;
    for (const e of [-1, 1]) for (const f of end ? [0] : [-1, 1]) { k.use(WOOD, 0); k.pole([leg(e, f, 0), leg(e, f, 1)], end ? [0.13, 0.10] : [0.17, 0.12], end ? 7 : 5, 0, end); }
    if (end) continue;
    const rows = Math.max(1, Math.round(high / 5.5));
    for (let r = 0; r <= rows; r++) { const up = (r + 0.12) / (rows + 0.35) * high / (high + 1.5); for (const f of [-1, 1]) { k.use(WOOD, 0); k.pole([leg(-1.08, f, up), leg(1.08, f, up)], 0.09, 4); if (r < rows) { const n = (r + 1.12) / (rows + 0.35) * high / (high + 1.5); k.pole([leg(-1, f, up), leg(1, f, n)], 0.06, 4); k.pole([leg(1, f, up), leg(-1, f, n)], 0.06, 4); } } for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([leg(e, -1, up), leg(e, 1, up)], 0.07, 4); } }
  }
}
