// What smiths have built for themselves: the table of basalt on its ring of piers and arches with a rim of iron, bridges and ways
// of lattice, legs, rails and tubs, bellows, pipes, chains, and what lies in rows waiting to be fetched.
import { CROWN, PIERS, SLAB, SPAN, type Bellows, type P3, type Pipe, type Store, type Way, type Works } from "../../world/forge";
import { legsOf, piersOf, propsOf } from "../../world/forge-solid";
import { CORNERS, outX, outZ, WIDE } from "../../world/stilts";
import { BARE, BOARD, DRESSED, IRON, type Kit, mix, FLAGS, SACK, SHEET, smooth, TAU, WOOD } from "./kit";
import { within } from "./basalt";
import { round } from "./furnace";
import { lantern } from "./pieces";
import { beam } from "./timber";

// --- The table -------------------------------------------------------------------------------------------------------
const PART = TAU / CORNERS, HALF = Math.tan(PART / 2), DEEP = WIDE * Math.cos(PART / 2);
export function* table(k: Kit, w: Works): Generator<void> {
  const far = w.far, at = (r: number, a: number, y: number): P3 => [Math.cos(a) * r, y, far + Math.sin(a) * r];
  for (let n = 0; n < CORNERS; n++) {
    const m = (n + 0.5) * PART, c = Math.cos(m), s = Math.sin(m), put = (t: number, r: number): [number, number] => [c * r - s * t, s * r + c * t];
    k.use(FLAGS, 0, 0.5); k.sheet(3, 9, (u, v, p) => { const r = DEEP * (1 - v) + 0.02, t = (0.5 - u) * 2 * HALF * r, [x, z] = put(t, r); p.x = x; p.z = far + z; p.y = 0; p.a = x; p.b = z; p.open = 1; });
    k.use(DRESSED, 0, 0.4); k.sheet(2, 3, (u, v, p) => { const r = mix(PIERS.heart, DEEP, v), t = (0.5 - u) * 2 * HALF * r, [x, z] = put(t, r); p.x = x; p.z = far + z; p.y = -SLAB; p.a = 9; p.b = 3; p.c = 0.2; p.open = 0.28 + 0.22 * v; });
    // The rim: plates of iron, riveted, with a lip on which the flags end.
    const a = n * PART; k.use(IRON, 0, 0.3 + 0.4 * k.shake()); k.sheet(1, 5, (u, v, p) => { const [r, y] = [[WIDE - 0.5, -SLAB - 0.05], [WIDE + 0.06, -SLAB], [WIDE + 0.12, -0.9], [WIDE + 0.12, -0.05], [WIDE + 0.02, 0.045], [WIDE - 0.55, 0.045]][Math.round(v * 5)], q = at(r, a + (1 - u) * PART, y); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.open = v < 0.3 ? 0.45 : 0.95; });
    k.use(IRON, 0, 0.2); { const q = at(WIDE + 0.13, a, -0.78); k.box(q[0], q[1], q[2], 0.2, 0.72, 0.07, Math.PI / 2 - a, 0, 0, true); }
    // Struts from the wall under it out to the rim.
    for (const off of [0, 0.5]) { const b = a + off * PART; k.use(IRON, 0); beam(k, at(PIERS.r + 0.9, b, -SLAB - 0.18), at(WIDE - 0.3, b, -SLAB - 0.18), 0.11, 0.16); k.use(IRON, 0); beam(k, at(PIERS.r + 1.0, b, -SLAB - 4.6), at(WIDE - 1.2, b, -SLAB - 0.3), 0.10, 0.13); }
    if (n % 4 === 3) yield;
  }
  // Piers: they stand broad on the lava, with a course that stands out where the arches begin.
  const spring = -CROWN - SPAN;
  for (const p of piersOf(w)) {
    for (let q = 0; q < 4; q++) { const side = q % 2, half = side ? PIERS.deep : PIERS.across, deep = side ? PIERS.across : PIERS.deep, tall = -SLAB - p.foot, a = q * Math.PI / 2, rows = 5; within(k, { x: p.x, y: p.foot, z: p.z, turn: p.turn + a }, () => { k.use(DRESSED, 0, 0.45); k.sheet(2, rows, (u, v, o) => { const more = PIERS.more * (1 - v) ** 1.6; o.x = (u - 0.5) * 2 * (half + more); o.y = v * tall; o.z = deep + more; o.a = 9; o.b = o.y; o.c = 0.05; o.open = 0.9 - 0.35 * smooth(0.6, 1, v); }); }); }
    k.use(DRESSED, 0, 0.6); k.box(p.x, spring - 0.1, p.z, PIERS.across + 0.42, 0.24, PIERS.deep + 0.42, p.turn, 0, 0, true);
  }
  yield;
  const mid = PIERS.r * Math.cos(Math.PI / PIERS.many), T = 1.1, N = k.fine > 0 ? 10 : 7;
  for (let n = 0; n < PIERS.many; n++) {
    const a = (n + 1) / PIERS.many * TAU, o = { x: Math.cos(a) * mid, y: 0, z: far + Math.sin(a) * mid, turn: Math.PI / 2 - a }, arc = (i: number): [number, number] => { const g = Math.PI * (1 - i / N); return [Math.cos(g) * SPAN, spring + Math.sin(g) * SPAN]; };
    within(k, o, () => {
      for (const e of [1, -1]) { k.use(DRESSED, 0, 0.45); k.sheet(N, 1, (u, v, p) => { const i = Math.round((e > 0 ? u : 1 - u) * N), [x, y] = arc(i); p.x = v ? mix(-SPAN - 0.5, SPAN + 0.5, i / N) : x; p.y = v ? -SLAB : y; p.z = e * T; p.a = 9; p.b = 3; p.open = 0.6; }); }
      k.use(DRESSED, 0, 0.55); k.sheet(N, 1, (u, v, p) => { const [x, y] = arc(Math.round((1 - u) * N)); p.x = x; p.y = y; p.z = (v - 0.5) * 2 * T; p.a = 9; p.b = 3; p.c = 0.1; p.open = 0.42; });
    });
    if (n % 3 === 2) yield;
  }
  k.use(DRESSED, 0, 0.45); const low = w.lie(0, far) - 1; round(k, 0, low, far, [[PIERS.heart + 0.8, 0], [PIERS.heart + 0.1, 4], [PIERS.heart, -SLAB - 5 - low], [PIERS.heart + 1.6, -SLAB - 1.6 - low], [PIERS.heart + 2.4, -SLAB - low]], 14, () => 0.05);
}

// --- Ways of iron ---------------------------------------------------------------------------------------------------
const along = (a: P3, b: P3) => { const dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz) || 0.1, ux = dx / run, uz = dz / run; return { run, turn: Math.atan2(dx, dz), at: (t: number, side: number, up: number): P3 => [a[0] + dx * t - uz * side, mix(a[1], b[1], t) + up, a[2] + dz * t + ux * side] }; };
/** Plates between two girders of lattice, as high as one's hip: `gone`: from here to there it is missing. */
export function* girders(k: Kit, a: P3, b: P3, wide: number, o: { high?: number; gone?: readonly [number, number]; rails?: boolean; steps?: boolean } = {}): Generator<void> {
  const { run, turn, at } = along(a, b), H = o.high ?? 1.12, W = wide / 2, n = Math.max(2, Math.round(run / 1.3)), parts = o.gone ? [[0, o.gone[0]], [o.gone[1], 1]] : [[0, 1]];
  for (const [t0, t1] of parts) {
    if (t1 - t0 < 0.01) continue;
    const i0 = Math.ceil(t0 * n), i1 = Math.floor(t1 * n);
    if (o.steps) { const m = Math.max(2, Math.round((t1 - t0) * run / 0.42)); for (let i = 0; i < m; i++) { const p = at(mix(t0, t1, (i + 0.5) / m), 0, 0.02); k.use(IRON, 0); k.box(p[0], p[1], p[2], W, 0.035, 0.19, turn, 0, 0, true); if (i % 12 === 11) yield; } }
    else { const m = Math.max(1, Math.round((t1 - t0) * run / 2.6)); for (let i = 0; i < m; i++) { const q0 = mix(t0, t1, i / m), q1 = mix(t0, t1, (i + 1) / m), u = 0.025 * k.shake(), A = at(q0, W, u), B = at(q0, -W, u), C = at(q1, -W, u), D = at(q1, W, u); k.use(IRON, 0); const f = k.points; for (const [p, up] of [[A, 1], [B, 1], [C, 1], [D, 1], [A, -1], [B, -1], [C, -1], [D, -1]] as const) k.point(p[0], p[1] - (up < 0 ? 0.12 : 0), p[2], 0, up, 0, 0, 0, 0, 0, up < 0 ? 0.4 : 0.95); k.quad(f, f + 3, f + 2, f + 1); k.quad(f + 4, f + 5, f + 6, f + 7); } }
    for (const e of [-1, 1]) {
      const s = e * W;
      for (const [u, x, y] of [[H, 0.07, 0.045], [-0.2, 0.08, 0.10]] as const) for (let t = t0; t < t1 - 1e-6; t += (t1 - t0) / Math.max(1, Math.round((t1 - t0) * run / 9))) { k.use(IRON, 0); beam(k, at(t, s, u), at(Math.min(t1, t + (t1 - t0) / Math.max(1, Math.round((t1 - t0) * run / 9))), s, u), x, y); }
      for (let i = i0; i < i1; i++) { const p = i % 2 ? [at(i / n, s, -0.15), at((i + 1) / n, s, H)] : [at(i / n, s, H), at((i + 1) / n, s, -0.15)]; k.use(IRON, 0); k.pole(p, 0.038, 3); if (i % 3 === 0) { k.use(IRON, 0); k.pole([at(i / n, s, -0.2), at(i / n, s, H)], 0.05, 3); } }
      yield;
    }
    if (o.rails) for (const e of [-1, 1]) { k.use(IRON, 0, 0.1); beam(k, at(t0, e * 0.42, 0.06), at(t1, e * 0.42, 0.06), 0.035, 0.05); }
  }
  // Where it has torn apart a piece of it hangs down.
  if (o.gone) for (const [t, e] of [[o.gone[0], 1], [o.gone[1], -1]] as const) for (const s of [-W, W]) { const p = at(t, s, 0.4), l = 2.4 + 2 * k.shake(), q = at(t + e * l * 0.35 / run, s, -l); k.use(IRON, 0); k.pole([p, [mix(p[0], q[0], 0.6), mix(p[1], q[1], 0.35), mix(p[2], q[2], 0.6)], q], 0.07, 3); }
}
/** Legs with crossed bars, a pair of them at each place. */
function trestles(k: Kit, list: readonly (readonly [P3, P3])[][], r: number): void {
  for (const pair of list) {
    for (const [p, q] of pair) { k.use(IRON, 0); k.pole([p, q], [r * 1.25, r], 5); k.use(DRESSED, 0, 0.4); k.box(p[0], p[1] + 0.35, p[2], 0.55, 0.45, 0.55); }
    if (pair.length < 2) continue;
    const [[a, b], [c, d]] = pair, tall = b[1] - a[1], n = Math.max(1, Math.round(tall / 4.5)), on = (p: P3, q: P3, t: number): P3 => [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)];
    for (let i = 0; i < n; i++) { const t0 = (i + 0.12) / n, t1 = (i + 1) / n - 0.02; k.use(IRON, 0); k.pole([on(a, b, t1), on(c, d, t1)], r * 0.6, 4); k.use(IRON, 0); k.pole([on(a, b, t0), on(c, d, t1)], r * 0.36, 3); k.use(IRON, 0); k.pole([on(c, d, t0), on(a, b, t1)], r * 0.36, 3); }
  }
}
export function* way(k: Kit, v: Way, w: Works): Generator<void> {
  const steep = Math.abs(v.b[1] - v.a[1]) > 0.35 * Math.hypot(v.b[0] - v.a[0], v.b[2] - v.a[2]);
  if (v.kind === "steps") { stairs(k, v); return; }
  trestles(k, legsOf(v, w), 0.14); yield;
  const gone = v.lost ? [0.28 + 0.2 * k.roll(), 1] as const : undefined; yield* girders(k, v.a, v.b, v.wide, { gone, rails: v.rails, steps: steep });
  if (v.rails && !v.lost) { const { at, turn } = along(v.a, v.b), t = k.between(0.45, 0.8), p = at(t, 0, 0.1); tub(k, p[0], p[1], p[2], turn, w.strict ? 0 : 1); }
}
/** Broad steps of stone, solid down to the ground. */
function stairs(k: Kit, v: Way): void {
  const { run, turn, at } = along(v.a, v.b), rise = v.b[1] - v.a[1], n = Math.max(2, Math.round(rise / 0.27));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = at(t, 0, 0), y = v.a[1] + rise * (i + 1) / n, h = Math.min(1.8, y - v.a[1] + 0.6) / 2; k.use(DRESSED, 0, 0.5); k.box(p[0], y - h, p[2], v.wide / 2, h, run / n / 2 + 0.05, turn); }
  for (const e of [-1, 1]) { const m = 4; for (let i = 0; i < m; i++) { const p = at((i + 0.5) / m, e * (v.wide / 2 + 0.22), 0); k.use(DRESSED, 0, 0.4); k.box(p[0], p[1] - 0.6, p[2], 0.24, 1.15, run / m / 2 + 0.05, turn); } }
}
/** A tub on four wheels, for ore on the way up and slag on the way down. */
export function tub(k: Kit, x: number, y: number, z: number, turn: number, load: number): void {
  within(k, { x, y, z, turn }, () => {
    k.use(IRON, 0); k.sheet(4, 1, (u, v, p) => { const i = Math.round(u * 4) % 4, a = [1, 1, -1, -1][i], b = [1, -1, -1, 1][i], s = 0.72 + 0.28 * v; p.x = a * 0.55 * s; p.z = b * 0.85 * s; p.y = 0.35 + v * 0.75; p.open = 0.8; });
    if (load) { k.use(DRESSED, 0, 0.2); const c = k.point(0, 1.32, 0, 0, 1, 0, 9, 2, 0.5, 0, 1), f = k.points; for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) k.point(a * 0.53, 1.04, b * 0.82, a * 0.3, 1, b * 0.3, 9, 2, 0.5, 0, 1); for (let i = 0; i < 4; i++) k.corner(c, f + i, f + (i + 1) % 4); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { k.use(IRON, 0); k.pole([[a * 0.36, 0.2, b * 0.5], [a * 0.48, 0.2, b * 0.5]], 0.2, 7, 0, true); }
  });
}
/** The bridge to the table: two high girders on one or two pairs of legs, lamps on posts, rails for the tubs. */
export function* bridge(k: Kit, w: Works): Generator<void> {
  const { a, b, lost } = w.bridge, { run, at } = along(a, b);
  const props = propsOf(w); trestles(k, lost && props.length > 2 ? props.slice(0, 2) : props, 0.2); yield;
  yield* girders(k, a, b, 2.7, { high: 1.3, gone: lost ? [0.40 + 0.08 * k.roll(), 0.74 + 0.1 * k.roll()] : undefined, rails: true });
  if (lost) return;
  const n = Math.max(2, Math.round(run / (w.strict ? 6 : 8.5))); for (let i = 0; i <= n; i++) for (const e of w.strict ? [-1, 1] : [i % 2 ? 1 : -1]) { const t = mix(0.03, 0.97, i / n), p = at(t, e * 1.42, 0), q = at(t, e * 1.42, 2.6); k.use(IRON, 0); k.pole([p, q], 0.05, 4); lantern(k, q[0], q[1] + 0.12, q[2], 0.95, 6.5, 1.25); }
}

// --- What works ------------------------------------------------------------------------------------------------------
/** A bellows as high as a house: folds of leather between two frames of wood; a beam over it presses it down, and it draws breath by itself. */
export function* bellows(k: Kit, b: Bellows): Generator<void> {
  const { r, high } = b, deep = r * 0.78, folds = 7, top = high * 0.70, base = 0.55, way = b.still ? 0 : -(top - base) * 0.46, sag = b.still ? 0.6 : 1, share = (y: number): number => (y - base) / (top - base);
  const on = (y: number): number => base + (y - base) * sag;
  within(k, { x: b.x, y: b.y, z: b.z, turn: b.turn }, () => {
    k.use(DRESSED, 0, 0.4); k.box(0, 0.1, 0, r + 0.35, 0.45, deep + 0.35);
    // The frame in which it stands.
    for (const e of [-1, 1]) for (const f of [-1, 1]) { k.use(WOOD, 0, 0.15); k.pole([[e * (r + 0.22), 0.4, f * (deep + 0.1)], [e * (r + 0.12), high, f * (deep + 0.1) * 0.5]], 0.13, 5); }
    for (const e of [-1, 1]) { k.use(WOOD, 0, 0.15); beam(k, [e * (r + 0.12), high - 0.1, -deep * 0.75], [e * (r + 0.12), high - 0.1, deep * 0.75], 0.1, 0.13); }
    k.use(WOOD, 0, 0.1); k.pole([[-r - 0.4, high - 0.05, 0], [r + 0.4, high - 0.05, 0]], 0.17, 7, 0, true);
    if (!b.still) k.beat = { share: (_x, y) => Math.max(0, Math.min(1, share(y))), way, speed: 0.17, phase: b.phase };
    // Leather, in folds that stand out: brown, black at the seams.
    k.use(SACK, 7, 0.5); const rows = folds * 2; k.sheet(12, rows, (u, v, p) => { const a = -u * TAU, j = Math.round(v * rows), out = j % 2 ? 1.06 : 0.86, c = Math.cos(a), s = Math.sin(a), q = 0.42; p.x = Math.sign(c) * Math.abs(c) ** q * r * out; p.z = Math.sign(s) * Math.abs(s) ** q * deep * out; p.y = on(mix(base, top, v)); p.open = j % 2 ? 0.95 : 0.4; }, true);
    // Its lid, weighed down with stones, and the rod that lifts it.
    k.use(WOOD, 0, 0.3); k.box(0, on(top) + 0.09, 0, r * 1.04, 0.10, deep * 1.04, 0, 0, 0, true);
    for (const [x, z, s] of [[-0.45, 0.2, 0.36], [0.35, -0.3, 0.42], [0.5, 0.42, 0.3]]) { k.use(DRESSED, 0, 0.6); k.box(x * r, on(top) + 0.19 + s * 0.6, z * deep, s, s * 0.6, s * 0.8, x * 3); }
    k.use(IRON, 0); k.pole([[0, on(top) + 0.1, 0], [0, on(top) + high * 0.34, 0]], 0.07, 4);
    k.beat = null;
  });
  yield;
}
export function pipe(k: Kit, p: Pipe, legs: boolean): void {
  k.use(IRON, 0); const path = p.path.length > 2 ? p.path.flatMap((q, i): P3[] => { if (!i || i === p.path.length - 1) return [q]; const a = p.path[i - 1], b = p.path[i + 1], near = (o: P3): P3 => { const l = Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]), t = Math.min(0.45, p.r * 2.4 / l); return [mix(q[0], o[0], t), mix(q[1], o[1], t), mix(q[2], o[2], t)]; }; return [near(a), near(b)]; }) : p.path;
  k.pole(path, p.r, p.r > 0.3 ? 10 : 6);
  // Flanges with bolts where one piece ends and the next begins, and stones to lie on.
  for (let i = 1; i < p.path.length; i++) { const a = p.path[i - 1], b = p.path[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.floor(l / 2.8)); for (let j = 0; j < n; j++) { const at = (o: number): P3 => { const t = (j + 0.5) / n + o / l; return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }; k.use(IRON, 0); k.pole([at(-0.07), at(0.07)], p.r * 1.28, p.r > 0.3 ? 10 : 6, 0, true); if (legs && j % 2 === 0) { const q = at(0.5); k.use(DRESSED, 0, 0.4); k.box(q[0], q[1] - p.r - 0.2, q[2], 0.4, 0.34, 0.4, Math.atan2(b[0] - a[0], b[2] - a[2])); } } }
}
/** A chain: every other link seen from its side. */
export function chain(k: Kit, a: P3, b: P3, sag: number, thick = 0.07): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(4, Math.min(26, Math.round(l / (thick * 5.5)))) * 2, path = k.hang(a, b, sag, n); k.use(IRON, 0); k.pole(path, path.map((_, i) => i % 2 ? thick : thick * 0.36), 3);
}

// --- What waits ------------------------------------------------------------------------------------------------------
export function* store(k: Kit, s: Store, strict: boolean): Generator<void> {
  const at = (a: number, b: number): [number, number] => [outX(s, a, b), outZ(s, a, b)];
  if (s.kind === "bars") {
    // Bars of iron as they come out of their beds, laid crosswise in stacks.
    const nx = Math.floor(s.hx / 0.72), nz = Math.max(1, Math.floor(s.hz / 0.95));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (!strict && k.shake() < 0.16) continue;
      const [x, z] = at((i + 0.5) / nx * 2 * s.hx - s.hx, (j + 0.5) / nz * 2 * s.hz - s.hz), rows = strict ? 4 : 2 + Math.floor(k.shake() * 4), turn = s.turn + (strict ? 0 : (k.shake() - 0.5) * 0.14);
      for (let r = 0; r < rows; r++) for (let q = -1; q <= 1; q++) { const cross = r % 2 ? Math.PI / 2 : 0, o = { x, z, turn: turn + cross }; k.use(IRON, 0, 0.25 + 0.5 * k.shake()); k.tiny = q === 0; k.box(outX(o, q * 0.31, 0), s.y + 0.11 + r * 0.205, outZ(o, q * 0.31, 0), 0.115, 0.095, 0.52, turn + cross + (strict ? 0 : (k.shake() - 0.5) * 0.10)); k.tiny = false; }
    }
    yield;
  } else if (s.kind === "plates") {
    const n = 4; for (let i = 0; i < n; i++) { const [x, z] = at((i + 0.5) / n * 2 * s.hx - s.hx, 0), m = strict ? 5 : 3 + Math.floor(k.shake() * 4); for (let r = 0; r < m; r++) { k.use(BOARD, SHEET); k.box(x + (k.shake() - 0.5) * 0.2, s.y + 0.08 + r * 0.075, z + (k.shake() - 0.5) * 0.3, s.hx / n * 0.86, 0.025, s.hz * 0.8, s.turn + (strict ? 0 : (k.shake() - 0.5) * 0.2)); } }
    yield;
  } else {
    // The ribs of wings: on edge in a rack, one behind the other. Every aircraft has begun here.
    for (const e of [-1, 1]) { const [x0, z0] = at(-s.hx, e * s.hz * 0.6), [x1, z1] = at(s.hx, e * s.hz * 0.6); k.use(WOOD, 0); k.pole([[x0, s.y + 0.95, z0], [x1, s.y + 0.95, z1]], 0.09, 4); for (const t of [0.02, 0.5, 0.98]) { k.use(WOOD, 0); k.pole([[mix(x0, x1, t), s.y - 0.1, mix(z0, z1, t)], [mix(x0, x1, t), s.y + 1.25, mix(z0, z1, t)]], 0.08, 4); } }
    const n = 8; for (let i = 0; i < n; i++) { const a = mix(-s.hx * 0.9, s.hx * 0.9, i / (n - 1)) + (k.shake() - 0.5) * 0.2, tall = 2.1 + 0.9 * k.shake(), wide = s.hz * 1.35; if (k.shake() < 0.12) continue;
      const p = (q: number, u: number): P3 => { const g = q * Math.PI, [x, z] = at(a + 0.12 * u, -Math.cos(g) * wide); return [x, s.y + 0.15 + Math.sin(g) ** 0.7 * tall * u, z]; };
      k.use(i % 3 === 2 ? WOOD : IRON, i % 3 === 2 ? BARE : 0); k.pole([0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((q) => p(q, 1)), [0.03, 0.06, 0.075, 0.08, 0.075, 0.06, 0.03], 4); k.use(IRON, 0); k.pole([0.12, 0.35, 0.65, 0.88].map((q) => p(q, 0.72)), 0.035, 3); for (const q of [0.25, 0.42, 0.58, 0.75]) { k.use(IRON, 0); k.pole([p(q, 0.74), p(q + (q < 0.5 ? 0.05 : -0.05), 1)], 0.025, 3); } }
    yield;
  }
}
/** An anvil on a block of basalt. */
export function anvil(k: Kit, x: number, y: number, z: number, turn: number): void { within(k, { x, y, z, turn }, () => { k.use(DRESSED, 0, 0.5); k.box(0, 0.22, 0, 0.34, 0.26, 0.30); k.use(IRON, 0, 0.2); k.box(0, 0.58, 0, 0.16, 0.12, 0.13); k.use(IRON, 0, 0.2); k.box(0, 0.76, 0, 0.36, 0.08, 0.15, 0, 0, 0, true); k.use(IRON, 0, 0.2); k.pole([[0.34, 0.76, 0], [0.66, 0.80, 0]], [0.08, 0.015], 5); }); }
