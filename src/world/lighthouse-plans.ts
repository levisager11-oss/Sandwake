// How the villages at the lighthouses are laid out: three ways in which one can have grown, two for those that somebody has
// drawn first, and what is left of one when everybody has gone. See lighthouse.ts for the space it all lies in.
import { angleTo, beyond, Mason, TAU, WIDE, type Lie, type Lighthouse } from "./lighthouse";
import { outX, outZ, type Pad, type P3 } from "./stilts";

export type Kind = "warm" | "cold" | "left";

/** The village of a haven: `i`, `j` its square in the net, `sea` how high the table lies over the water, `stack` whether that is all round it.
 * The same every time. In small steps. What the rock is like it only knows from `lie`: nothing in here counts on it being level. */
export function* layLight(i: number, j: number, kind: Kind, lie: Lie, far: number, sea: number, stack: boolean): Generator<undefined, Lighthouse> {
  const mod = (n: number, m: number): number => ((n % m) + m) % m, seed = (i * 6151 + j * 98317) | 0;
  // (Neighbours in the net never get the same one.)
  const [plan, lay] = kind === "cold" ? COLD[mod(i + j, COLD.length)] : GROWN[mod(i + j, GROWN.length)];
  const b = new Mason(seed, lie, far, -meanUnder(lie), plan);
  b.v.strict = kind === "cold"; b.v.left = kind === "left";
  b.pillars(); yield;
  lay(b); yield;
  if (!b.v.strict) yield* shore(b, stack ? sea : 0);
  if (kind === "left") forsake(b);
  return b.v;
}

/** How high the rock lies under a village on the whole. */
export function meanUnder(lie: Lie): number { let sum = 0; for (let k = 0; k < 17; k++) { const a = k / 8 * TAU, r = !k ? 0 : k < 9 ? 20 : 38; sum += lie.ground(Math.cos(a) * r, Math.sin(a) * r); } return sum / 17; }

// --- Those that have grown -------------------------------------------------------------------------------------------
/** A small mountain of houses: three round terraces one on the other, and out of the highest rises the tower. */
function mount(b: Mason): void {
  const { v } = b, cx = b.between(-3, 3), cz = b.between(-7, -3), y1 = Math.max(-v.over + b.between(8, 9.2), b.over(cx, cz, 34, 34) + 1.8), y2 = Math.max(b.between(0.9, 1.8), y1 + 6.2), y3 = y2 + b.between(7.2, 7.8), way = b.chance(0.5) ? 1 : -1;
  const low = b.round(cx + b.between(-2, 2), cz + b.between(-1, 2), y1, b.between(31.6, 33)), mid = b.round(cx, cz, y2, b.between(21.6, 22.4)), high = b.round(cx + way * 1.2, cz - 1, y3, b.between(12.2, 13), { lime: 0.6 });
  const m = v.terraces[mid], tx = cx * 0.4;
  b.span(mid, m.x + (tx - m.x) * 0.3, m.z + m.r - 0.6, tx);
  // The steps go up behind, once round everything: from the table one sees nothing but houses.
  const s1 = way * 2.9, e1 = b.climb(low, -1, -way * 1.75, -way), e2 = b.climb(mid, low, s1, -way), s3 = -way * 1.5, e3 = b.climb(high, mid, s3, -way);
  const span = (p: number, q: number, more: number): readonly [number, number] => [(p + q) / 2, Math.abs(q - p) / 2 + more];
  b.ring(mid, v.terraces[high].r, [[0, 0.13], span(s3, e3, 0.06), [e2, 0.14]], { floors: 1.7, gap: 0.9, lone: 0 });
  b.ring(low, m.r, [[0, 0.09], span(s1, e2, 0.05), [e1, 0.10]], { floors: 1.6, gap: 1.2, lone: 0.03 });
  const t = v.terraces[high];
  b.stage(t.x, t.z, y3, y3 + 4.2, 7.3, 6.2); b.stage(t.x, t.z, y3 + 4.2, 60, 6.2, 3.9);
  b.lamp(t.x, t.z, 60, 2.7);
  b.house(t.x - way * 8.3, t.z + 1.5, y3, 2.5, 2.9, way * 0.3, { floors: 1 });
}

/** Terraces like broad steps with a row of houses on each, and beside them a tower in three pieces: square, eight-sided and round. */
function steps(b: Mason): void {
  const { v } = b, e = b.chance(0.5) ? 1 : -1, skew = b.between(-0.05, 0.05), X = (a: number): number => a * e;
  const y0 = Math.max(-v.over + b.between(6, 7.4), b.over(X(-7), 29.5, 28, 9) + 1.4), y1 = b.between(-1.3, -0.7), y2 = y1 + b.between(5.6, 6.4), y3 = y2 + b.between(5.2, 6);
  const t0 = b.block(X(-7), 29.5, y0, 27.8, 7.5, skew), t1 = b.block(X(-9), 13, y1, 27, 9.5, skew), t2 = b.block(X(-13), -5.5, y2, 23, 9.4, skew), t3 = b.block(X(-16), -23, y3, 18, 8.6, skew);
  const q = v.terraces, gx = X(b.between(-4, 0));
  b.span(t1, gx, outZ(q[t1], 0, q[t1].hz - 0.4), gx * 0.5);
  // Steps at the ends, so that one has to walk the whole street.
  const at = (t: number, a: number, z: number): P3 => [outX(q[t], a, z), q[t].y, outZ(q[t], a, z)], low = Math.min(q[t0].low, q[t1].low);
  b.steps([outX(q[t1], X(-24.4), 9.9 + 10.6), y0, outZ(q[t1], X(-24.4), 9.9 + 10.6)], at(t1, X(-24.4), 9.3), 2.1, low);
  b.steps([outX(q[t2], X(9), 9.6 + 9.4), y1, outZ(q[t2], X(9), 9.6 + 9.4)], at(t2, X(9), 9.2), 2.0, y1 - 0.4);
  b.steps([outX(q[t3], X(-13), 8.8 + 8.6), y2, outZ(q[t3], X(-13), 8.8 + 8.6)], at(t3, X(-13), 8.4), 1.9, y2 - 0.4);
  const row = (t: number, from: number, to: number, floors: number, gables: number): void => b.row(t, { from: e > 0 ? from : -to, to: e > 0 ? to : -from, floors, gables });
  // (With room for the steps between them.)
  row(t0, -22, 26, 1, 0.2); row(t1, -20.5, 3.3, 1.5, 0.35); row(t1, 6.8, 11.9, 1.4, 0.5); row(t1, 14.5, 26, 1.2, 0.35); row(t2, -14.2, 11, 1.4, 0.5); row(t3, -17, 6, 1.3, 0.4);
  const x = X(19.5), z = -13;
  b.block(x, z, y2 + 5.2, 10.6, 10.6, skew, { lime: 0.75 });
  b.stage(x, z, y2 + 5.2, y2 + 6.6, 8.2, 7.6, 8, skew); b.stage(x, z, y2 + 6.6, 36, 7.2, 6.2, 8, skew); b.stage(x, z, 36, 56, 4.5, 3.8);
  b.steps([x - e * 13.4, y2, z + 7.4], [x - e * 10.4, y2 + 5.2, z + 7.4], 1.8, y2 - 0.4);
  b.lamp(x, z, 56, 2.6);
}

/** One row of tall gables in a wide bend, all looking at the table, and behind them the highest tower of all. */
function gables(b: Mason): void {
  const { v } = b, y = b.between(-1.4, -0.9), n = 11, r = b.between(68, 71), wide = 7.6, off = b.between(-0.02, 0.02), back = y + b.between(4.8, 5.8);
  // (The bend has its middle in the table.)
  const at = (a: number, d: number): [number, number] => [Math.sin(a) * d, v.far - Math.cos(a) * d], first = v.terraces.length, mid = (n - 1) >> 1;
  for (let k = 0; k < n; k++) { const a = (k - mid) * wide / (r + 4) + off, [x, z] = at(a, r); b.block(x, z, y, wide / 2 + 0.55, 8.2, -a, { rail: true, dice: 0.4 }); }
  for (let k = 0; k < n; k++) {
    const a = (k - mid) * wide / (r + 4) + off, tall = b.between(0, 1), t = v.terraces[first + k];
    for (const o of [k - 1, k + 1]) if (o >= 0 && o < n) { const [gx, gz] = at((a + (o - mid) * wide / (r + 4) + off) / 2, r - 6); t.gates.push({ x: gx, z: gz, wide: 3 }); }
    if (Math.abs(k - mid) === 0) continue; // (there the way goes through, up to the tower)
    const w = b.between(2.75, 3.35), deep = b.between(3.6, 4.4), [x, z] = at(a, r + 6.9 - deep), floors = tall > 0.62 ? 3 : tall > 0.2 ? 2 : 1;
    b.house(x, z, y, deep, w, -a - Math.PI / 2, { gable: true, floors, peak: w * b.between(1.05, 1.4) });
  }
  const [gx, gz] = at(off, r - 7.8);
  b.span(first + mid, gx, gz, gx * 0.4);
  // Behind them a yard, higher, with the tower and the house of whoever keeps it.
  const e = b.chance(0.5) ? 1 : -1, tx = e * b.between(5, 9), tz = v.far - r - 25, yard = b.round(tx * 0.7, tz + 1, back, b.between(17, 18.5), { lime: 0.5 }), p = v.terraces[yard];
  const [sx, sz] = at(off, r + 7.6), door = Math.hypot(sx - p.x, sz - p.z), ux = (sx - p.x) / door, uz = (sz - p.z) / door, edge = p.r * 0.97;
  b.steps([p.x + ux * (edge + 8), y, p.z + uz * (edge + 8)], [p.x + ux * edge, back, p.z + uz * edge], 2.3, Math.min(p.low, y - 0.5));
  b.stage(tx, tz, back, back + 9, 8.2, 5.4); b.stage(tx, tz, back + 9, 66, 5.4, 3.7);
  b.lamp(tx, tz, 66, 2.6);
  b.house(tx - e * 10.6, tz - 3, back, 3.4, 2.6, e * 0.4, { floors: 2 }); b.house(tx + e * 9.6, tz - 4, back, 3.1, 2.4, -e * 0.5);
}

// --- Those that somebody has drawn first ---------------------------------------------------------------------------
/** Two ranks of vaults on one great platform, everything in line with the way from the table. */
function ranks(b: Mason, y: number, x0: number, rows: number): void {
  for (const e of [-1, 1]) for (let k = 0; k < rows; k++) for (const n of [0, 1]) b.house(e * (x0 + n * 11.5), 15 - k * 13.5, y, 5.2, 3.4, -Math.PI / 2, { gable: true, cover: "vault", wall: 3, peak: 3.4, dice: 0.3 });
}
/** One square shaft without a window but a slit from its door to the light on top. */
function shaft(b: Mason): void {
  const { v } = b, y = Math.max(-v.over + 9, b.over(0, 0, 40, 31) + 1.8), z = -12;
  b.block(0, 0, y, 38, 29, 0, { lime: 0, dice: 0.3 }); b.block(0, z + 2, y + (0 - y) / 2, 14, 14, 0, { lime: 0, dice: 0.3 }); const top = b.block(0, z + 1, 0, 9.4, 9.4, 0, { lime: 0, dice: 0.3 });
  b.span(top, 0, z + 10.2, 0, 4);
  b.stage(0, z, 0, 5, 6.2, 6.2, 4); b.stage(0, z, 5, 75, 5.0, 3.5, 4);
  b.lamp(0, z, 75, 2.6, "crown");
  ranks(b, y, 20, 3);
}
/** One pointed arch, as high as a tower and so narrow that hardly two could walk through side by side: the way goes in under it, and the lamp hangs in its point. */
function eye(b: Mason): void {
  const { v } = b, y = Math.max(-v.over + 9, b.over(0, 0, 40, 31) + 1.8), z = -8;
  b.block(0, 0, y, 38, 29, 0, { lime: 0, dice: 0.3 }); const top = b.block(0, z, 0, 16.5, 11.5, 0, { lime: 0, dice: 0.3 });
  b.span(top, 0, z + 11.1, 0, 4);
  v.eye = { x: 0, z, hz: 3.5, low: 0, point: 67, top: 74 };
  v.light = { x: 0, y: 51, z, r: 2.4, top: 74, kind: "hung", lit: true };
  b.house(0, z - 7.4, 0, 3.6, 3.4, -Math.PI / 2, { gable: true, cover: "vault", wall: 3.4, peak: 3.4, dice: 0.3 });
  ranks(b, y, 21.5, 3);
}

type Lay = readonly [string, (b: Mason) => void];
const GROWN: readonly Lay[] = [["mount", mount], ["steps", steps], ["gables", gables]], COLD: readonly Lay[] = [["shaft", shaft], ["eye", eye]];

// --- Round about, on the rock ----------------------------------------------------------------------------------------
/** `sea`: how high the table lies over the water, for one that stands on a stack; else 0. What sailors need: boats out of the sea's reach, a crane that lets them down to it, sheds that were boats themselves, nets, and walls against the wind. */
function* shore(b: Mason, sea: number): Generator<undefined, void> {
  const { v, lie } = b, x0 = 0, z0 = -2, G = (x: number, z: number): number => lie.ground(x, z);
  // Cranes, where the edge is nearest: beside the village, never before the table.
  const edges: { a: number; x: number; z: number; far: number }[] = [];
  for (let k = 0; k < 28; k++) { const a = k / 28 * TAU; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.95) continue; const p = b.brink(x0, z0, a, 142); if (p) edges.push({ a, x: p[0], z: p[1], far: Math.hypot(p[0] - x0, p[1] - z0) }); if (k % 3 === 2) yield; }
  edges.sort((p, q) => p.far - q.far);
  for (const p of edges) {
    if (v.winches.length > 1 || v.winches.some((w) => Math.hypot(w.x - p.x, w.z - p.z) < 45)) continue;
    const s = Math.sin(p.a), c = Math.cos(p.a), x = p.x - s * 5.5, z = p.z - c * 5.5; if (!b.free(x, z, 2.4, 0)) continue;
    const long = b.between(12, 14), y = Math.min(G(x, z), b.under(x, z, 1.8, 1.8) + 0.4), tip = y + b.between(7.5, 9);
    v.winches.push({ x, z, y, turn: p.a, long, tip });
    b.v.boats.push({ x: x + s * long, z: z + c * long, y: tip - b.between(6.5, 9), turn: p.a + b.between(0.9, 1.5), roll: 0, long: b.between(6, 7), hung: tip - 2.3, over: false, dye: b.pick([1, 3, 6, 8]) });
  }
  // The way down to the water, only from a stack: the cliffs are twice as high.
  if (sea) for (const p of edges) { if (v.winches.some((w) => Math.hypot(w.x - p.x, w.z - p.z) < 24)) continue; descend(b, p.a, p.x, p.z, -sea); yield; if (v.descent) break; }
  yield;
  for (let k = 0; k < 4; k++) {
    yield;
    // Boats on the grass, beside each other, some turned over.
    const a = b.roll() * TAU, p = b.spot(x0 + Math.sin(a) * 46, z0 + Math.cos(a) * 40, 3.6); if (!p) continue;
    const turn = angleTo({ x: x0, z: z0 }, p[0], p[1]) + b.between(-0.3, 0.3);
    for (let n = 0; n < 2; n++) { const x = p[0] + Math.cos(turn) * n * 3.0, z = p[1] - Math.sin(turn) * n * 3.0; if (n && !b.free(x, z, 0.6)) break; v.boats.push({ x, z, y: b.under(x, z, 1.5, 1.5) + 0.1, turn: turn + b.between(-0.08, 0.08), roll: b.between(-0.16, 0.16), long: b.between(5, 7.2), hung: null, over: b.chance(0.4), dye: b.pick([1, 2, 3, 6, 8, 8]) }); }
  }
  for (let k = 0; k < 4; k++) {
    yield;
    // An old hull keeps the rain out for another hundred years.
    const a = b.roll() * TAU, p = b.spot(x0 + Math.sin(a) * 45, z0 + Math.cos(a) * 41, 5); if (!p) continue;
    b.house(p[0], p[1], b.under(p[0], p[1], 3.4, 2.2) + 0.1, b.between(3.4, 4.4), b.between(1.75, 2.1), angleTo({ x: x0, z: z0 }, p[0], p[1]) + Math.PI / 2 + b.between(-0.5, 0.5), { gable: true, cover: "hull", wall: b.between(1.5, 1.9), peak: b.between(1.5, 1.9), floors: 0 });
  }
  for (let k = 0; k < 4; k++) { yield; const a = b.roll() * TAU, p = b.spot(x0 + Math.sin(a) * 47, z0 + Math.cos(a) * 43, 4); if (p) v.racks.push({ x: p[0], z: p[1], y: G(p[0], p[1]), turn: b.roll() * TAU, half: b.between(2.6, 4) }); }
  // Small fields behind walls of loose stones.
  for (let k = 0; k < 3; k++) {
    yield;
    const a = b.roll() * TAU, p = b.spot(x0 + Math.sin(a) * 50, z0 + Math.cos(a) * 46, 6.5, 2); if (!p) continue;
    const o = { x: p[0], z: p[1], turn: b.roll() * TAU }, w = b.between(4, 5.4), d = b.between(3.4, 5), open = Math.floor(b.roll() * 4);
    for (const [n, c, s, half, turn] of [[0, 0, d, w, 0], [1, w, 0, d, Math.PI / 2], [2, 0, -d, w, 0], [3, -w, 0, d, Math.PI / 2]]) { const cut = n === open ? 0.55 : 1, x = outX(o, c, s), z = outZ(o, c, s); v.walls.push({ x, z, y: b.under(x, z, half, 0.5, o.turn + turn) - 0.2, half: half * cut + 0.25, turn: o.turn + turn, high: b.between(1.1, 1.45) }); }
  }
}
/** Flights of boards that go down the wall of a stack to and fro, and at their foot a stage for the boats. */
function descend(b: Mason, a: number, ex: number, ez: number, sea: number): void {
  const { v, lie } = b, s = Math.sin(a), c = Math.cos(a), half = 6.5, drop = 7.4, at = (side: number, r: number): [number, number] => [ex + c * side + s * r, ez - s * side + c * r];
  if (!b.free(...at(half, -4), 1.6, 0) || !b.free(...at(-half, -4), 1.6, 0)) return;
  /** So far out the rock lies below a height, all along a flight. (It is drawn more coarsely from afar, and must not swallow them.) */
  const clear = (y: number): number => { let r = -6; for (const side of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) while (r < 170 && lie.ground(...at(side * half, r)) > y - 0.4) r += 0.5; return r + 2.4; };
  const flights: { a: P3; b: P3 }[] = [];
  let e = b.chance(0.5) ? 1 : -1, y = lie.ground(...at(e * half, -3)) + 0.2, p: P3 = [at(e * half, -3)[0], y, at(e * half, -3)[1]], last = -3;
  while (y - drop > sea + 6) {
    e = -e; y -= drop; last = Math.max(last, clear(y - 1.6)); if (last > 150) return;
    let q = at(e * half, last); const inside = (): boolean => [0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92].some((t) => lie.ground(p[0] + (q[0] - p[0]) * t, p[2] + (q[1] - p[2]) * t) > p[1] - drop * t - 0.1);
    while (flights.length && last < 150 && inside()) { last += 1; q = at(e * half, last); }
    const n: P3 = [q[0], y, q[1]]; flights.push({ a: p, b: n }); p = n;
  }
  if (!flights.length) return;
  // The stage lies where the water is deep enough.
  let out = last; while (out < 180 && lie.ground(...at(0, out)) > sea + 0.05) out += 1;
  const [x, z] = at(0, out + 5), y1 = sea + 2.3, stage: Pad = { ...STAGE, x, z, y: y1, hx: 3, hz: 9, turn: a, gates: [] };
  const foot: P3 = [outX(stage, -e * 0.5, -8.4), y1, outZ(stage, -e * 0.5, -8.4)];
  flights.push({ a: p, b: foot }); v.descent = { flights, stage };
  for (const k of [-1, 1]) if (b.chance(0.85)) b.v.boats.push({ x: outX(stage, k * 4.6, b.between(-1, 5)), z: outZ(stage, k * 4.6, b.between(-1, 5)), y: sea - 0.14, turn: a + b.between(-0.12, 0.12), roll: 0, long: b.between(6, 7.5), hung: null, over: false, dye: b.pick([1, 3, 6, 8]) });
}
const STAGE: Pad = { x: 0, z: 0, y: 0, hx: 3, hz: 9, turn: 0, sx: 0, sz: 0, cross: true, gone: 0, rail: false, gates: [], first: 0, last: 0 };

/** What years without anybody do to one: the lamp is dark, slates and roofs come down, an arch of the bridge has fallen, boats rot where they lie. */
function forsake(b: Mason): void {
  const { v } = b;
  v.light.lit = false;
  v.houses.forEach((h) => { h.ruin = b.chance(0.3) ? b.between(0.12, 0.3) : b.between(0.35, 1); });
  for (const t of v.terraces) t.lime *= 0.4;
  const n = v.bridge.piers.length, k = Math.max(0, Math.floor(n / 2) - 1), ts = [0, ...v.bridge.piers.map((p) => p.t), 1];
  v.bridge.lost = n > 0 ? [ts[k + 1] + 0.05, ts[k + 2] - 0.03] : [0.35, 0.65];
  for (const o of v.boats) { if (o.hung !== null) { if (b.chance(0.5)) o.roll = b.between(0.5, 0.9); } else { o.roll = b.between(0.15, 0.35) * (b.chance(0.5) ? 1 : -1); } }
  if (v.descent) { const m = Math.floor(v.descent.flights.length * 0.45); v.descent.flights.splice(m, 2); }
  v.racks = v.racks.slice(0, 2);
}

/** (For the tests, and for whoever puts things on it:) the terrace on which a place lies, the highest one, or null. */
export const terraceAt = (v: Lighthouse, x: number, z: number, y = 1e9): number => { let best = -1; v.terraces.forEach((t, n) => { if (t.y < y && beyond(t, x, z) < 0 && (best < 0 || t.y > v.terraces[best].y)) best = n; }); return best; };
/** Whether a place is under the quay. */
export const underQuay = (v: Lighthouse, x: number, z: number): boolean => Math.hypot(x, z - v.far) < WIDE;
