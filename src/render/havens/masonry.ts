// What masons make for a village by the sea: walls of pale stone in courses, terraces with parapets, stairs, arches. Everything
// is written as surfaces over a net; where on it a place lies goes along, so that the courses run through (see PALE in solid.ts).
import { beyond, rimOf, TAU, type Lighthouse, type Stair, type Terrace } from "../../world/lighthouse";
import { HIGH, PARAPET } from "../../world/lighthouse-solid";
import { outX, outZ } from "../../world/stilts";
import { BOARD, clamp, DRESSED, GRANITE, type Kit, mix, PALE, PAVED, SAND, smooth } from "./kit";
import type { P3 } from "./pieces";

/** What a wall is like: how much lime there is on it, how dirty its foot is, and what runs down from its top (0 to 1). */
export interface Look { lime: number; foot?: number; top?: number; open?: number; dye?: number; /** Set by somebody who measured everything: great grey blocks. */ strict?: boolean }
const of = (k: Kit, l: Look): void => { k.use(l.strict ? DRESSED : PALE, l.dye ?? (l.strict ? GRANITE : 0)); };
/** What goes with a point on a wall: a place along it and its height; how high it stands over the foot and under the top. */
function mark(k: Kit, l: Look, along: number, y: number, up: number, down: number): void {
  const p = k.spot, dirt = (l.foot ?? 0.6) * smooth(2.4, 0, up);
  p.open = (l.open ?? 1) * (0.5 + 0.5 * smooth(0, 3.5, up));
  if (l.strict) { p.a = 9; p.b = Math.max(0.9, up); p.c = 0; p.d = 0; } else { p.a = along; p.b = y; p.c = clamp(dirt + (l.top ?? 0.35) * smooth(5.5, 0, down), 0, 1); p.d = l.lime; }
}

/** An upright wall from one place to another, the first on the left as one looks at it, between two heights at each end. */
export function wall(k: Kit, ax: number, az: number, bx: number, bz: number, low: number, high: number, l: Look, along = 0, low1 = low, high1 = high, coarse = 1): void {
  const long = Math.hypot(bx - ax, bz - az); if (long < 0.02) return;
  of(k, l);
  k.sheet(Math.max(1, Math.round(long / (4.5 * coarse))), Math.max(1, Math.round((high - low) / (4 * coarse))), (u, v, p) => { const y0 = mix(low, low1, u), y1 = mix(high, high1, u); p.x = mix(ax, bx, u); p.z = mix(az, bz, u); p.y = mix(y0, y1, v); mark(k, l, along + u * long, p.y, p.y - y0, y1 - p.y); });
}
/** A piece between four places, against the clock as seen from its front; courses run from a to b. */
export function face(k: Kit, a: P3, b: P3, c: P3, d: P3, l: Look, nu = 1, nv = 1, open = 1): void {
  of(k, l); const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), high = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
  k.sheet(nu, nv, (u, v, p) => { p.x = mix(mix(a[0], b[0], u), mix(d[0], c[0], u), v); p.y = mix(mix(a[1], b[1], u), mix(d[1], c[1], u), v); p.z = mix(mix(a[2], b[2], u), mix(d[2], c[2], u), v); mark(k, l, u * long, v * high + a[1], 9, 9); p.open = open; });
}
/** A block of stone that is turned: its foot stays open, and its top too if `top` is false. */
export function block(k: Kit, x: number, z: number, low: number, high: number, hx: number, hz: number, turn: number, l: Look, top = true): void {
  const o = { x, z, turn }, at = (a: number, b: number): [number, number] => [outX(o, a * hx, b * hz), outZ(o, a * hx, b * hz)], q = [at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)];
  for (let n = 0; n < 4; n++) { const [ax, az] = q[n], [bx, bz] = q[(n + 1) % 4]; wall(k, ax, az, bx, bz, low, high, l, n * 1.7); }
  if (top) { const c = (n: number): P3 => [q[n][0], high, q[n][1]]; face(k, c(0), c(1), c(2), c(3), { ...l, foot: 0, top: 0 }); }
}
/** A tower with corners, or round (0 sides): it gets thinner towards its top. `r` is how far its sides are from its middle. */
export function shell(k: Kit, x: number, z: number, low: number, high: number, r0: number, r1: number, sides: number, turn: number, l: Look, bow = 1): void {
  const tall = high - low, at = (v: number): number => r1 + (r0 - r1) * (1 - v) ** bow, nv = Math.max(1, Math.round(tall / 4));
  of(k, l);
  if (!sides) { const n = k.fine > 0 ? 28 : 18; k.sheet(n, nv, (u, v, p) => { const a = -u * TAU, r = at(v); p.x = x + Math.cos(a) * r; p.z = z + Math.sin(a) * r; p.y = low + v * tall; mark(k, l, u * TAU * (r0 * 0.4 + r1 * 0.6), p.y, v * tall, (1 - v) * tall); }, true); return; }
  const half = Math.tan(Math.PI / sides);
  for (let n = 0; n < sides; n++) {
    const a = turn + n / sides * TAU, s = Math.sin(a), c = Math.cos(a); of(k, l);
    k.sheet(sides > 4 ? 1 : 2, nv, (u, v, p) => { const r = at(v), t = (u - 0.5) * 2 * r * half; p.x = x + s * r + c * t; p.z = z + c * r - s * t; p.y = low + v * tall; mark(k, l, t + n * 3.3, p.y, v * tall, (1 - v) * tall); });
  }
}
/** A ring round something, from below upwards: how far out and how high. */
export function ring(k: Kit, x: number, z: number, y: number, rows: readonly (readonly [number, number])[], sides: number, turn: number, l: Look): void {
  for (let i = 0; i + 1 < rows.length; i++) {
    const [r0, h0] = rows[i], [r1, h1] = rows[i + 1], flat = Math.abs(h1 - h0) < 0.02, down = flat && r1 > r0;
    of(k, l);
    if (!sides) { k.sheet(k.fine > 0 ? 28 : 18, 1, (u, v, p) => { const a = -u * TAU, r = mix(r0, r1, v); p.x = x + Math.cos(a) * r; p.z = z + Math.sin(a) * r; p.y = y + mix(h0, h1, v); mark(k, l, u * TAU * r0, p.y + (flat ? r : 0), 9, 9); p.open = down ? 0.35 : h1 < h0 || flat ? 1 : 0.85; }, true); continue; }
    const half = Math.tan(Math.PI / sides);
    for (let n = 0; n < sides; n++) { const a = turn + n / sides * TAU, s = Math.sin(a), c = Math.cos(a), at = (r: number, h: number, e: number): P3 => [x + s * r + c * e * r * half, y + h, z + c * r - s * e * r * half]; face(k, at(r0, h0, -1), at(r0, h0, 1), at(r1, h1, 1), at(r1, h1, -1), { ...l, foot: 0, top: 0 }, 1, 1, down ? 0.35 : 0.9); }
  }
}

/** A stack in the sea as one sees it from kilometres away, where the ground itself has become too coarse to carry a haven. */
export function* stack(k: Kit, v: Lighthouse): Generator<void> {
  const N = 32, edge: number[] = [], foot: number[] = [], at = (i: number, r: number): [number, number] => [Math.sin(i / N * TAU) * r, Math.cos(i / N * TAU) * r];
  for (let i = 0; i < N; i++) {
    let r = 40; while (r < 260 && v.lie.out(...at(i, r)) < 0) r += 3; edge.push(r - 2);
    // (Its foot is where it does not get lower any more.)
    let low = v.lie.ground(...at(i, r)); for (let more = 0; more < 40 && r < 420; r += 4) { const y = v.lie.ground(...at(i, r)); if (y < low - 0.3) { low = y; more = 0; } else more += 4; } foot.push(r - 36);
    if (i % 4 === 3) yield;
  }
  const first = k.points; k.use(SAND, 0); k.sheet(N, 3, (u, w, p) => { const i = Math.round(u * N) % N, [x, z] = at(N - i, edge[(N - i) % N] * (1 - w)); p.x = x; p.z = z; p.y = v.lie.ground(x, z); p.a = 9; p.b = 9; p.open = 1; }, true);
  yield;
  // (In beds, some paler, some darker, as they are in the ground's own picture.)
  k.use(PALE, 0); k.sheet(N, 12, (u, w, p) => { const i = Math.round(u * N) % N, [x, z] = at(i, mix(foot[i], edge[i], w ** 0.85)), y = v.lie.ground(x, z), bed = k.uneven(y / 13, 3.1, 1, 83) + 0.4 * k.uneven(i * 0.7, y / 30, 1, 84); p.x = x; p.z = z; p.y = y; p.a = u * 700; p.b = y; p.c = clamp(0.14 + 0.22 * bed, 0, 0.4); p.d = 0.34 - 0.30 * bed; p.open = 0.78 + 0.22 * w; }, true);
  // It fades with the distance as small things do, only the other way round (see index.ts).
  for (let n = first; n < k.points; n++) k.faces[n * 4 + 3] = -1 - k.faces[n * 4 + 3];
  yield;
}

// --- Terraces --------------------------------------------------------------------------------------------------------
/** Down to where a wall is seen: the top of a lower terrace that hides its foot, or its own foot. Infinity: all of it is hidden. */
function seen(v: Lighthouse, t: Terrace, x: number, z: number): number {
  let low = t.low; for (const o of v.terraces) if (o !== t && beyond(o, x, z) < -0.1 && o.low < t.y) low = o.y >= t.y - 0.05 ? Infinity : Math.max(low, o.y - 0.4);
  return low;
}
const gated = (t: Terrace, x: number, z: number): boolean => t.gates.some((g) => Math.hypot(g.x - x, g.z - z) < g.wide / 2 + 0.2);

export function* terrace(k: Kit, v: Lighthouse, t: Terrace): Generator<void> {
  const l: Look = { lime: t.lime, strict: v.strict, top: 0.5 };
  if (t.r > 0) {
    const n = Math.round(t.r * (k.fine > 0 ? 1.5 : 1.1)), at = (u: number, out = 0): [number, number] => { const a = u * TAU, r = rimOf(t, a) + out; return [t.x + Math.sin(a) * r, t.z + Math.cos(a) * r]; };
    // Its wall, a little thicker at the foot, with buttresses here and there.
    const feet = Array.from({ length: n + 1 }, (_, i) => { const [x, z] = at((i % n) / n, 0.4); return Math.max(seen(v, t, x, z), v.lie.ground(x, z) - 1.4); }), rows = Math.max(2, Math.round((t.y - t.low) / 3));
    of(k, l);
    k.sheet(n, rows, (u, w, p) => { const i = Math.round(u * n), low = Math.min(feet[i], t.y - 0.3), y = mix(low, t.y + 0.02, w), [x, z] = at((i % n) / n, (t.y - y) * 0.045); p.x = x; p.z = z; p.y = y; mark(k, l, u * TAU * t.r, y, y - low, t.y - y); }, true);
    yield;
    for (let i = 0, m = Math.round(t.r / 3.4); i < m; i++) { const u = (i + 0.3 + 0.4 * k.shake()) / m, [x, z] = at(u, 0.5), low = Math.max(seen(v, t, x, z), v.lie.ground(x, z) - 1.4); if (t.y - low < 4.5 || low === Infinity || v.stairs.some((s) => [s.a, s.b].some((p) => Math.hypot(p[0] - x, p[2] - z) < 5) || (s.round && Math.hypot(s.round.x - t.x, s.round.z - t.z) < 0.5 && Math.sin(u * TAU - (s.round.from + s.round.to) / 2) ** 2 < Math.sin(Math.abs(s.round.to - s.round.from) / 2 + 0.1) ** 2 && Math.cos(u * TAU - (s.round.from + s.round.to) / 2) > 0))) continue; buttress(k, x, z, u * TAU, low, t.y - k.between(1.2, 2.4), l); }
    drains(k, Math.round(t.r / 2.4), (u) => { const [x, z] = at(u), a = u * TAU; return [x + Math.sin(a) * 0.1, z + Math.cos(a) * 0.1, Math.sin(a), Math.cos(a)]; }, t.y, (x, z) => seen(v, t, x, z));
    yield;
    // What one walks on, as far in as nothing else stands on it.
    let hole = 0; for (const o of v.terraces) if (o !== t && o.r > 0 && o.y > t.y + 1 && Math.hypot(o.x - t.x, o.z - t.z) < 3) hole = Math.max(hole, o.r * 0.93 - Math.hypot(o.x - t.x, o.z - t.z) - 0.6);
    const m = Math.round(t.r * 1.1), rings = Math.max(1, Math.round((t.r - hole) / 4)); k.use(BOARD, PAVED);
    k.sheet(m, rings, (u, w, p) => { const a = -u * TAU, r = mix(rimOf(t, a), hole, w); p.x = t.x + Math.sin(a) * r; p.z = t.z + Math.cos(a) * r; p.y = t.y; p.a = u * TAU * t.r * 0.8; p.b = r; p.c = 60; p.d = 0; p.open = 0.92; }, true);
    yield;
    if (t.rail) { const all = Math.round(t.r * 2.2); parapet(k, v, t, all, (i, out) => at(i / all, out), l, true); }
    yield; return;
  }
  const c = (a: number, b: number): [number, number] => [outX(t, a, b), outZ(t, a, b)], q = [c(-t.hx, t.hz), c(t.hx, t.hz), c(t.hx, -t.hz), c(-t.hx, -t.hz)];
  for (let n = 0; n < 4; n++) {
    const [ax, az] = q[n], [bx, bz] = q[(n + 1) % 4], long = Math.hypot(bx - ax, bz - az), ox = -(bz - az) / long * 0.35, oz = (bx - ax) / long * 0.35, m = Math.max(1, Math.round(long / 5)); let from = -1, low = 0, along = 0;
    // (In pieces, because each may have something else at its foot.)
    const put = (i0: number, i1: number, y: number): void => { if (y < t.y - 0.2) { const a = i0 / m, b = i1 / m; wall(k, mix(ax, bx, a), mix(az, bz, a), mix(ax, bx, b), mix(az, bz, b), y, t.y + 0.02, l, along + a * long); } };
    for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, x = mix(ax, bx, u) + ox, z = mix(az, bz, u) + oz, s = seen(v, t, x, z), y = s === Infinity ? 1e3 : Math.max(s, Math.min(t.low + 0.2, v.lie.ground(x, z) - 1.5)); if (from < 0) { from = i; low = y; } else if (Math.abs(y - low) > 0.05) { put(from, i, low); from = i; low = y; } }
    put(from, m, low); along += long;
    if (!v.strict && long > 9) drains(k, Math.round(long / 6), (u) => [mix(ax, bx, u), mix(az, bz, u), ox / 0.35, oz / 0.35], t.y, (x, z) => seen(v, t, x, z));
    yield;
    if (t.rail) { const all = Math.max(2, Math.round(long / 1.4)); parapet(k, v, t, all, (i, out) => [mix(ax, bx, i / all) + ox / 0.35 * out, mix(az, bz, i / all) + oz / 0.35 * out], l, false); }
  }
  k.use(BOARD, PAVED); k.sheet(Math.max(2, Math.round(t.hx / 2.2)), Math.max(2, Math.round(t.hz / 2.2)), (u, w, p) => { const a = (u - 0.5) * 2 * t.hx, b = (0.5 - w) * 2 * t.hz; p.x = outX(t, a, b); p.z = outZ(t, a, b); p.y = t.y; p.a = a; p.b = b; p.c = 60; p.d = 0; p.open = 0.92; });
  yield;
}
/** Holes high up in a tall wall, out of which the rain runs, each with what it has left on the stone; `at`: a place on the wall and the way out of it. */
function drains(k: Kit, n: number, at: (u: number) => [number, number, number, number], y: number, low: (x: number, z: number) => number): void {
  for (let i = 0; i < n; i++) {
    const [x, z, nx, nz] = at((i + 0.25 + 0.5 * k.shake()) / n), foot = low(x + nx * 0.4, z + nz * 0.4), top = y - 1.5 - 1.2 * k.shake(); if (top - foot < 3 || foot === Infinity) continue;
    const p = (u: number, up: number, out: number): P3 => [x + nx * out + nz * u, top + up, z + nz * out - nx * u];
    k.use(PALE, 0); const q = k.points; for (const [u, up] of [[-0.17, -0.22], [0.17, -0.22], [0.17, 0.12], [-0.17, 0.12]]) { const g = p(u, up, 0.05); k.point(g[0], g[1], g[2], nx, 0, nz, u, g[1], 1, 0, 0.05); } k.quad(q, q + 1, q + 2, q + 3);
    const b: Look = { lime: 0.2, foot: 0, top: 0 }; face(k, p(-0.2, 0.0, 0.5), p(0.2, 0.0, 0.5), p(0.2, 0.0, 0), p(-0.2, 0.0, 0), b, 1, 1, 0.9); face(k, p(-0.2, -0.16, 0.5), p(0.2, -0.16, 0.5), p(0.2, 0, 0.5), p(-0.2, 0, 0.5), b, 1, 1, 0.8);
  }
}
/** A pier that leans against a wall: `a` the way out of it. */
function buttress(k: Kit, x: number, z: number, a: number, low: number, high: number, l: Look): void {
  const s = Math.sin(a), c = Math.cos(a), w = 0.75, deep = 1.5, at = (e: number, out: number, y: number): P3 => [x + c * e * w + s * out, y, z - s * e * w + c * out];
  const top = high, mid = mix(low, high, 0.55);
  face(k, at(-1, deep, low), at(1, deep, low), at(1, deep, mid), at(-1, deep, mid), l, 1, 2, 0.85); face(k, at(-1, deep, mid), at(1, deep, mid), at(1, -0.7, top), at(-1, -0.7, top), { ...l, lime: l.lime + 0.2 }, 1, 1, 1);
  for (const e of [-1, 1]) { const p: [P3, P3, P3, P3] = [at(e, -0.9, low), at(e, deep, low), at(e, deep, mid), at(e, -0.9, mid)], t: [P3, P3, P3] = [at(e, -0.9, mid), at(e, deep, mid), at(e, -0.7, top)]; if (e < 0) { face(k, ...p, l, 1, 2, 0.75); face(k, t[0], t[1], t[2], t[2], l, 1, 1, 0.9); } else { face(k, p[1], p[0], p[3], p[2], l, 1, 2, 0.75); face(k, t[1], t[0], t[2], t[2], l, 1, 1, 0.9); } }
}
/** The low wall along a rim, in runs between the gates, limewashed on top so that one finds the edge at night. `at`: a place on the rim, or so far outside of it. */
function parapet(k: Kit, v: Lighthouse, t: Terrace, n: number, at: (i: number, out: number) => [number, number], l: Look, closed: boolean): void {
  const free = (i: number): boolean => { const [x, z] = at(i, -0.3), [px, pz] = at(i, 0.7); return !gated(t, x, z) && !v.terraces.some((o) => o !== t && o.y > t.y - 0.3 && o.low < t.y + 0.5 && (beyond(o, x, z) < 0 || (Math.abs(o.y - t.y) < 0.3 && beyond(o, px, pz) < 0))); };
  const ok = Array.from({ length: n + 1 }, (_, i) => free(i)), lime: Look = { ...l, lime: Math.min(1, l.lime + 0.4), foot: 0.25, top: 0 };
  const run = (i0: number, i1: number): void => {
    if (i1 - i0 < 1) return;
    const m = i1 - i0, y0 = t.y - 0.02, y1 = t.y + HIGH, side = (o0: number, h0: number, o1: number, h1: number, open: number, flip: boolean): void => { of(k, lime); k.sheet(m, 1, (u, w, p) => { const i = i0 + (flip ? 1 - u : u) * m, [x, z] = at(i, mix(o0, o1, w)); p.x = x; p.z = z; p.y = mix(h0, h1, w); mark(k, lime, i * 1.4, p.y + w, 9, 9); p.open = open; }); };
    side(0.06, y0, 0.06, y1, 0.95, false); side(0.06, y1, -PARAPET, y1, 1, false); side(-PARAPET, y0, -PARAPET, y1, 0.75, true);
    for (const [i, e] of [[i0, -1], [i1, 1]] as const) if (!closed || i1 - i0 < n) { const [ax, az] = at(i, 0.06), [bx, bz] = at(i, -PARAPET); if (e < 0) face(k, [bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz], lime); else face(k, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], lime); }
  };
  let from = -1; for (let i = 0; i <= n; i++) { if (ok[i] && from < 0) from = i; if ((!ok[i] || i === n) && from >= 0) { run(from, ok[i] ? i : i - 1); from = -1; } }
}

// --- Stairs ----------------------------------------------------------------------------------------------------------
/** Solid steps, straight or round a wall, with a low cheek of stone on the open side. */
export function stair(k: Kit, v: Lighthouse, s: Stair): void {
  const up = s.b[1] - s.a[1], n = Math.max(3, Math.round(up / (k.fine > 0 ? 0.26 : 0.4))), W = s.wide / 2, l: Look = { lime: v.left ? 0.15 : 0.4, strict: v.strict, foot: 0.2, top: 0 };
  /** Along the steps, across them. */
  const at = (t: number, e: number, y: number): P3 => {
    if (s.round) { const a = mix(s.round.from, s.round.to, t), r = s.round.r + e * W; return [s.round.x + Math.sin(a) * r, y, s.round.z + Math.cos(a) * r]; }
    const dx = s.b[0] - s.a[0], dz = s.b[2] - s.a[2], m = Math.hypot(dx, dz); return [s.a[0] + dx * t - dz / m * e * W, y, s.a[2] + dz * t + dx / m * e * W];
  };
  // (Seen from below: which of its sides lies on the left.)
  const p0 = at(0, 0, 0), p1 = at(0.02, 0, 0), q = at(0, 1, 0), left = (p1[0] - p0[0]) * (q[2] - p0[2]) - (p1[2] - p0[2]) * (q[0] - p0[0]) < 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    if (v.left && k.shake() < 0.08) continue;
    const t0 = i / n, t1 = (i + 1) / n, y0 = s.a[1] + up * t0, y1 = s.a[1] + up * t1;
    face(k, at(t0, left, y0 - 0.05), at(t0, -left, y0 - 0.05), at(t0, -left, y1), at(t0, left, y1), l, 1, 1, 0.75); face(k, at(t0, left, y1), at(t0, -left, y1), at(t1, -left, y1), at(t1, left, y1), l, 1, 1, 0.95);
  }
  const m = s.round ? Math.max(3, Math.round(n / 5)) : 2;
  for (const e of [1, -1]) {
    if (s.round && e < 0) continue; // (there is the wall)
    of(k, l); const flip = e === left;
    const cheek = (o0: number, h0: number, o1: number, h1: number, back: boolean, deep: boolean, open: number): void => { of(k, l); k.sheet(m, deep ? 2 : 1, (u, w, p) => { const t = back ? 1 - u : u, y = s.a[1] + up * t, foot = deep ? Math.max(s.low, y - 9) : y + h0, [x, , z] = at(t, e * mix(o0, o1, w), 0); p.x = x; p.z = z; p.y = mix(foot, y + h1, w); mark(k, l, t * 9, p.y, 9, 9); p.open = open; }); };
    cheek(1.18, 0, 1.18, 0.75, flip, true, 0.85); cheek(1.18, 0.75, 1.0, 0.75, flip, false, 1); cheek(1.0, -0.3, 1.0, 0.75, !flip, false, 0.7);
  }
}

// --- Arches ----------------------------------------------------------------------------------------------------------
/** The wall over an arch, seen from both sides, and the arch from below. `at` gives a place for how far one is from the middle of the
 * arch, how high, and on which side of the wall (0 the one that is seen with -1 on the left, 1 the other). */
export function arch(k: Kit, at: (u: number, y: number, side: number) => P3, span: number, half: number, spring: number, top: number, l: Look, along: number, nu = 12): void {
  const under = (u: number): number => Math.abs(u) >= span ? spring : spring + Math.sqrt(span * span - u * u);
  // (Its net is closer where the curve is steep.)
  const us: number[] = [-half]; for (let i = 0; i <= nu; i++) us.push(-Math.cos(i / nu * Math.PI) * span); us.push(half);
  const m = us.length - 1;
  for (const side of [0, 1]) { of(k, l); k.sheet(m, 2, (u, v, p) => { const i = Math.round(u * m), x = us[side ? m - i : i], y0 = i === 0 || i === m ? spring : under(x), y = mix(y0, top, v), [px, py, pz] = at(x, y, side); p.x = px; p.y = py; p.z = pz; mark(k, l, along + x, y, 9, top - y); p.open = (side ? 0.6 : 0.95) * (0.75 + 0.25 * v); }); }
  of(k, l); k.sheet(nu, 1, (u, v, p) => { const x = -Math.cos((1 - u) * Math.PI) * span, [px, py, pz] = at(x, under(x), v); p.x = px; p.y = py; p.z = pz; mark(k, l, u * span * 3.1, v * 2.4, 9, 9); p.open = 0.45; });
}
