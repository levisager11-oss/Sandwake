// The tower of a lighthouse and what is on top of it: the gallery with its railing of iron, the house of bars and glass, and in it the
// great lamp of brass and cut glass, which turns the whole night (its beams are drawn in beam.ts).
import { beyond, eyeIn, eyeOut, TAU, type Light, type Lighthouse, type Stage } from "../../world/lighthouse";
import { BOARD, BRASS, CLOTH, COPPER, IRON, type Kit, LAMP, LENS, mix, ROOM } from "./kit";
import { block, face, ring, shell, type Look } from "./masonry";
import { cloth, perch, type P3 } from "./pieces";

/** So fast the lamp turns (radians a second): a whole number of times in the hour after which the clock begins anew. */
export const TURNS = TAU * 196 / 3600;

export function* tower(k: Kit, v: Lighthouse, lit: number, door: number): Generator<void> {
  const l: Look = { lime: v.strict ? 0 : v.left ? 0.5 : 0.95, strict: v.strict, foot: 0.5, top: 0.8 };
  for (const [n, s] of v.stages.entries()) {
    const last = n + 1 === v.stages.length || v.stages[n + 1].low < s.high - 1;
    if (v.strict) yield* shaft(k, s, l); else {
      shell(k, s.x, s.z, s.low, s.high, s.r0, s.r1, s.sides, s.turn, { ...l, top: last ? 1 : 0.5 }, s.sides ? 1 : 1.3);
      yield;
      // Where one piece ends and the next begins a ledge runs round.
      if (!last) ring(k, s.x, s.z, s.high, [[s.r1 - 0.05, -0.9], [s.r1 + 0.45, -0.35], [s.r1 + 0.45, 0], [Math.min(s.r1, v.stages[n + 1].r0) - 0.6, 0.02]], s.sides, s.turn, { ...l, lime: l.lime * 0.9 });
      if (s.high - s.low > 9) yield* windows(k, s, lit, door);
    }
  }
  const s = v.stages[v.stages.length - 1];
  if (v.light.kind === "house") yield* house(k, v.light, s.r1, l, v.left); else if (v.light.kind === "crown") crown(k, v.light, s, l); else yield* hung(k, v, l);
  yield;
}

/** The square foot of a tower is a house of its own, with many small windows over each other. */
export function* keep(k: Kit, v: Lighthouse, lit: number): Generator<void> {
  for (const t of v.terraces) if (!v.strict && t.r === 0 && t.lime > (v.left ? 0.25 : 0.6)) for (let n = 0; n < 4; n++) {
    const a = t.turn + n / 4 * TAU, half = n % 2 ? t.hz : t.hx, r = n % 2 ? t.hx : t.hz, s = Math.sin(a), c = Math.cos(a);
    for (let y = t.y - 4.2, row = 0; y > t.low + 6; y -= 5, row++) for (const u of [-0.56, 0, 0.56]) { const x = t.x + s * (r + 0.5) + c * u * half, z = t.z + c * (r + 0.5) - s * u * half; if (y < v.lie.ground(x, z) + 3 || v.terraces.some((o) => o !== t && o.y > y - 1 && beyond(o, x, z) < 0.6) || v.houses.some((h) => h.y + h.wall + h.peak > y && h.y < y + 2 && Math.hypot(h.x - x, h.z - z) < h.hx + 0.6)) continue; slot(k, t.x, y, t.z, a, r, 0.5, 1.0, k.chance(lit) ? 0.7 : 0.04 * Math.sign(lit), u * half); }
    yield;
  }
}
/** Small deep windows that follow the stairs inside, and at the foot the door. */
function* windows(k: Kit, s: Stage, lit: number, door: number): Generator<void> {
  const tall = s.high - s.low, n = Math.round(tall / 6.4), first = s.sides ? 0 : k.roll() * 0.8 - 0.4;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.55) / n, y = s.low + tall * t, a = s.sides ? s.turn + ((i * 2 + 1) % s.sides) / s.sides * TAU : door + first + i * 1.25, r = s.r1 + (s.r0 - s.r1) * (1 - t) ** (s.sides ? 1 : 1.3);
    slot(k, s.x, y, s.z, a, r - 0.02, 0.42, 0.85, k.chance(lit) ? 0.7 : 0.04 * Math.sign(lit));
    if (i % 3 === 2) yield;
  }
}
/** An opening in a thick wall that is not cut out of it: a frame of stone round it, and the dark behind. */
export function slot(k: Kit, x: number, y: number, z: number, a: number, r: number, w: number, h: number, lit: number, side = 0): void {
  const s = Math.sin(a), c = Math.cos(a), at = (u: number, up: number, out: number): P3 => [x + s * (r + out) + c * (u + side), y + up, z + c * (r + out) - s * (u + side)], out = 0.20, l: Look = { lime: 0.7, foot: 0, top: 0 };
  k.use(ROOM, 0); const q = k.points; for (const [u, up] of [[-w, 0], [w, 0], [w, h * 2], [-w, h * 2]]) { const p = at(u, up, 0.06); k.point(p[0], p[1], p[2], s, 0, c, u, up + 0.8, w + 0.5, 3, lit); } k.quad(q, q + 1, q + 2, q + 3);
  for (const [u0, u1, y0, y1] of [[-w - 0.26, -w, -0.2, h * 2 + 0.26], [w, w + 0.26, -0.2, h * 2 + 0.26], [-w, w, h * 2, h * 2 + 0.26], [-w - 0.34, w + 0.34, -0.36, 0]]) {
    face(k, at(u0, y0, out), at(u1, y0, out), at(u1, y1, out), at(u0, y1, out), l); face(k, at(u0, y1, out), at(u1, y1, out), at(u1, y1, -0.1), at(u0, y1, -0.1), l); face(k, at(u1, y0, out), at(u1, y0, -0.1), at(u1, y1, -0.1), at(u1, y1, out), l); face(k, at(u0, y0, -0.1), at(u0, y0, out), at(u0, y1, out), at(u0, y1, -0.1), l);
  }
  // A bar across the glass.
  k.use(BOARD, 8); { const e = 0.035; const p = [at(-e, 0, 0.1), at(e, 0, 0.1), at(e, h * 2, 0.1), at(-e, h * 2, 0.1)]; const f = k.points; for (const g of p) k.point(g[0], g[1], g[2], s, 0, c, g[1], 0, 0, 0, 0.7); k.quad(f, f + 1, f + 2, f + 3); }
}

/** The gallery, and on it the house of the lamp. */
function* house(k: Kit, l: Light, neck: number, look: Look, left: boolean): Generator<void> {
  const { x, z, r } = l, y = l.y - 3.3, R = r + 1.9, N = 12, at = (a: number, q: number, up: number): P3 => [x + Math.sin(a) * q, y + up, z + Math.cos(a) * q], white: Look = { ...look, foot: 0, top: 0.6 };
  // It rests on brackets of stone.
  ring(k, x, z, y, [[neck - 0.02, -2.6], [neck + 0.35, -1.9], [neck + 0.35, -1.5], [R - 0.35, -0.45], [R, -0.4], [R, 0], [r - 0.2, 0.0]], 0, 0, white);
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU, s = Math.sin(a), c = Math.cos(a), w = 0.16, p = (e: number, q: number, up: number): P3 => [x + s * q + c * e * w, y + up, z + c * q - s * e * w]; face(k, p(-1, neck + 0.1, -2.5), p(1, neck + 0.1, -2.5), p(1, R - 0.12, -0.42), p(-1, R - 0.12, -0.42), white, 1, 1, 0.6); for (const e of [-1, 1]) face(k, p(e, neck, -2.5), p(e, R - 0.12, -0.42), p(e, neck, -0.42), p(e, neck, -0.42), white, 1, 1, 0.5); }
  yield;
  for (let i = 0; i < 20; i++) { if (left && k.shake() < 0.2) continue; const a = i / 20 * TAU; k.use(IRON, 0); k.pole([at(a, R - 0.12, 0), at(a, R - 0.08, 1.15)], 0.03, 3); if (i % 5 === 0) { const p = at(a, R - 0.08, 1.2); perch(k, p[0], p[1], p[2]); } }
  for (const h of [0.6, 1.15]) for (let i = 0; i < 20; i++) { if (left && k.shake() < 0.15) continue; const b = i / 20 * TAU; k.use(IRON, 0); k.pole([at(b, R - 0.08, h), at(b + TAU / 20, R - 0.08, h)], h > 1 ? 0.035 : 0.02, 3); }
  yield;
  // Walls to the height of one's knees, bars and panes above.
  const sill = 1.05, eave = 5.7; ring(k, x, z, y, [[r + 0.05, 0], [r + 0.05, sill - 0.1], [r + 0.18, sill - 0.1], [r + 0.18, sill], [r - 0.25, sill + 0.02]], N, 0, { ...white, lime: 1 });
  const post = (a: number): number => r / Math.cos(TAU / N / 2) * (Math.abs(a) >= 0 ? 1 : 1);
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) / N * TAU, b = a + TAU / N, q = post(a); k.use(IRON, 0); k.pole([at(a, q, sill - 0.05), at(a, q, eave)], 0.065, 4);
    for (const h of [sill + 1.55, sill + 3.1, eave - 0.05]) { k.use(IRON, 0); k.pole([at(a, q, h), at(b, q, h)], h > eave - 0.2 ? 0.09 : 0.035, 3); }
  }
  yield;
  // Its roof of copper, gone green, with a ball on top through which the smoke of the oil once went.
  k.use(IRON, COPPER); k.turned(x, y, z, [[r - 0.1, eave - 0.1], [r + 0.5, eave - 0.05], [r + 0.52, eave + 0.18], [r * 0.93, eave + 0.85], [r * 0.66, eave + 1.75], [r * 0.30, eave + 2.35], [0.36, eave + 2.6], [0.30, eave + 2.95], [0.55, eave + 3.2], [0.55, eave + 3.55], [0.05, eave + 3.85]], k.fine > 0 ? 20 : 12, 1);
  k.use(IRON, 0); k.pole([at(0, 0, eave + 3.7), at(0, 0, l.top - y)], [0.06, 0.03], 4); perch(k, x, l.top + 0.03, z);
  // A vane in the shape of a bird, for whoever comes flying.
  { const h = l.top - y - 0.9; k.use(IRON, BRASS); for (const [a, b, c] of [[[-1.0, 0.15], [0.1, -0.12], [0.2, 0.35]], [[0.2, 0.35], [0.1, -0.12], [1.0, 0.05]]]) { const q = k.points; for (const [d, u] of [a, b, c]) k.point(x + d * 0.9, y + h + u, z + d * 0.35, -0.35, 0, 0.93, 0, 0, 0, 0, 1); k.corner(q, q + 1, q + 2); } }
  if (left) { broken(k, x, y, z); return; }
  lens(k, x, l.y, z, r * 0.62, 3.3);
  // What it throws on gallery and roof.
  k.lamp(x, l.y, z, 7, 15, 0); for (const e of [0, 1, 2]) { const p = at(e / 3 * TAU + 0.4, R + 0.6, 2.2); k.lamps.push({ x: p[0], y: p[1], z: p[2], power: 3.2, reach: 8, star: 0, dice: 0.5 }); }
}
/** A barrel of cut glass in rings of brass, on a drum with wheels. It turns. */
function lens(k: Kit, x: number, y: number, z: number, r: number, tall: number): void {
  const n = k.fine > 0 ? 16 : 12, H = tall / 2;
  k.use(IRON, BRASS); k.turned(x, y - H, z, [[r * 0.5, -1.0], [r * 0.5, -0.55], [r * 0.95, -0.5], [r * 1.0, -0.1], [r * 0.9, 0]], n, 1);
  k.spin = { x, z, speed: TURNS, phase: 0 };
  k.use(LAMP, LENS); k.turned(x, y - H, z, [0, 0.12, 0.26, 0.38, 0.5, 0.62, 0.74, 0.88, 1].map((t) => [r * (0.72 + 0.34 * Math.sin(Math.PI * t) ** 0.7), t * tall] as const), n, 1);
  k.use(IRON, BRASS); for (const t of [0, 0.26, 0.38, 0.62, 0.74, 1]) { const q = r * (0.75 + 0.34 * Math.sin(Math.PI * t) ** 0.7), h = t * tall; k.turned(x, y - H, z, [[q - 0.02, h - 0.045], [q + 0.05, h - 0.045], [q + 0.05, h + 0.045], [q - 0.02, h + 0.045]], n, 1); }
  // (The two great eyes through which its beams go out.)
  for (const e of [0, 1]) { const a = e * Math.PI, c = Math.cos(a), s = Math.sin(a), q = r * 1.16, R = 0.62, m = 14; k.use(IRON, BRASS); for (let i = 0; i < m; i++) { const a0 = i / m * TAU, a1 = (i + 1) / m * TAU, p = (g: number, w: number): P3 => { const d = Math.cos(g) * w; return [x + c * q - s * d, y + Math.sin(g) * w, z + s * q + c * d]; }, f = k.points; for (const g of [p(a0, R), p(a1, R), p(a1, R + 0.1), p(a0, R + 0.1)]) k.point(g[0], g[1], g[2], c, 0, s, 0, 0, 0, 0, 1); k.quad(f, f + 1, f + 2, f + 3); } }
  k.spin = null;
}
/** What is left of it: the drum, two rings that hang askew, shards. */
function broken(k: Kit, x: number, y: number, z: number): void {
  k.use(IRON, BRASS); k.turned(x, y + 1.0, z, [[0.8, 0], [0.8, 0.5], [1.5, 0.55], [1.5, 0.9], [0.4, 0.95]], 10, 0.8);
  for (const [h, r, tip] of [[2.6, 1.35, 0.35], [3.7, 1.15, -0.5]]) { const n = 12; k.use(IRON, BRASS); k.pole(Array.from({ length: n - 2 }, (_, i) => { const a = i / n * TAU; return [x + Math.cos(a) * r, y + h + Math.cos(a) * r * tip, z + Math.sin(a) * r] as const; }), 0.05, 3); }
  k.use(CLOTH, 0); k.torn = 1; cloth(k, [x - 1.2, y + 5.4, z + 2.2], [x + 1.0, y + 5.4, z + 2.2], [x + 0.9, y + 2.4, z + 2.5], [x - 1.1, y + 2.0, z + 2.5], 0, 0.1, [0.05, 0.7], 3, 5); k.torn = 0;
}

// --- Those that somebody has drawn first ---------------------------------------------------------------------------
/** A shaft with corners; the front of it has one slit from foot to top, and light behind it all the way up. */
function* shaft(k: Kit, s: Stage, l: Look): Generator<void> {
  const cut = 0.42, deep = 1.0, tall = s.high - s.low, at = (y: number): number => mix(s.r0, s.r1, (y - s.low) / tall);
  if (tall < 20) { shell(k, s.x, s.z, s.low, s.high, s.r0, s.r1, 4, 0, l); ring(k, s.x, s.z, s.high, [[s.r1, 0], [3, 0.02]], 4, 0, l); yield; return; }
  // Three whole sides, and the front in two halves.
  const nv = Math.round(tall / 4); for (let n = 1; n < 4; n++) { const a = n / 4 * TAU, c = Math.cos(a), q = Math.sin(a), p = (e: number, y: number): P3 => { const r = at(y); return [s.x + q * r + c * e * r, y, s.z + c * r - q * e * r]; }; face(k, p(-1, s.low), p(1, s.low), p(1, s.high), p(-1, s.high), l, 2, nv, 0.95); }
  yield;
  for (const e of [-1, 1]) { const p = (o: number, y: number, out = 0): P3 => [s.x + o, y, s.z + at(y) + out], a = p(e * at(s.low), s.low), b = p(e * cut, s.low), c = p(e * cut, s.high), d = p(e * at(s.high), s.high); if (e < 0) face(k, a, b, c, d, l, 1, nv, 0.95); else face(k, b, a, d, c, l, 1, nv, 0.95); const i0 = p(e * cut, s.low, -deep), i1 = p(e * cut, s.high, -deep); if (e < 0) face(k, b, i0, i1, c, l, 1, nv, 0.5); else face(k, i0, b, c, i1, l, 1, nv, 0.5); }
  k.use(ROOM, 0); const f = k.points; for (const [u, y] of [[-cut, s.low], [cut, s.low], [cut, s.high], [-cut, s.high]]) k.point(s.x + u, y, s.z + at(y) - deep, 0, 0, 1, u, y - s.low, cut + 0.5, tall + 0.5, 1); k.quad(f, f + 1, f + 2, f + 3);
  for (let y = s.low + 1.6, i = 0; y < s.high - 1; y += 5.5, i++) { k.lamp(s.x, y, s.z + at(y) + 0.8, 1.6, 7, 0); if (i % 4 === 1) k.lamps.push({ x: s.x, y, z: s.z + at(y) - 0.2, power: 0, reach: 1, star: 2, dice: 0.5 }); }
  ring(k, s.x, s.z, 0.02, [[at(0) + 0.6, 0], [at(0) + 0.6, 0.5], [at(0) + 0.02, 0.55]], 4, 0, l);
  yield;
}
/** Four posts, a lid, and between them nothing but light. */
function crown(k: Kit, l: Light, s: Stage, look: Look): void {
  const y = l.y - 3.4, r = s.r1, w = 0.62; ring(k, l.x, l.z, y, [[r, -0.6], [r + 0.35, -0.55], [r + 0.35, 0], [0.3, 0.02]], 4, 0, look);
  for (const a of [-1, 1]) for (const b of [-1, 1]) block(k, l.x + a * (r - w), l.z + b * (r - w), y, y + 6.2, w, w, 0, look, false);
  ring(k, l.x, l.z, y + 6.2, [[0.3, 0], [r + 0.35, 0], [r + 0.35, 0.9], [0.05, 1.25]], 4, 0, look);
  lens(k, l.x, l.y, l.z, 1.7, 4.4); k.lamp(l.x, l.y, l.z, 9, 14, 0);
}
/** One arch as high as a tower, and in its point on rods the lamp in a cage of iron. */
function* hung(k: Kit, v: Lighthouse, look: Look): Generator<void> {
  const l = v.light, e = v.eye!, tall = e.top - e.low, n = 18, flat: Look = { ...look, foot: 0 };
  // Its front and its back on both sides of the opening, its outside, and the opening from within.
  const at = (y: number, w: number, z: number): P3 => [e.x + w, y, e.z + z * e.hz], strip = (f: (y: number) => P3, g: (y: number) => P3, wide: number, open: number): void => { for (let i = 0; i < n; i += 6) { const y = (j: number): number => e.low + tall * Math.min(1, (i + j) / n); for (let j = 0; j < 6 && i + j < n; j++) face(k, f(y(j)), g(y(j)), g(y(j + 1)), f(y(j + 1)), flat, wide, 1, open); } };
  for (const z of [1, -1]) for (const w of [-1, 1]) { const o = (y: number): P3 => at(y, w * eyeOut(e, y), z), i = (y: number): P3 => at(y, w * eyeIn(e, y), z); if (w * z < 0) strip(o, i, 2, 0.95); else strip(i, o, 2, 0.95); yield; }
  for (const w of [-1, 1]) { const o = (z: number) => (y: number): P3 => at(y, w * eyeOut(e, y), z), i = (z: number) => (y: number): P3 => at(y, w * eyeIn(e, y), z); strip(o(w), o(-w), 2, 0.95); strip(i(-w), i(w), 2, 0.6); yield; }
  { const r = eyeOut(e, e.top); face(k, at(e.top, -r, 1), at(e.top, r, 1), at(e.top, r, -1), at(e.top, -r, -1), flat); }
  // Ledges, as thin as lines.
  for (const t of [0.012, 0.34, 0.66]) for (const w of [-1, 1]) { const y = e.low + tall * t, i = eyeIn(e, y), o = eyeOut(e, y); block(k, e.x + w * (i + o) / 2, e.z, y, y + (t < 0.1 ? 1.1 : 0.7), (o - i) / 2 + 0.22, e.hz + 0.22, 0, flat); }
  yield;
  const ringAt = (y: number, r: number, thick: number): void => { const m = 16; k.use(IRON, 0); k.pole(Array.from({ length: m + 1 }, (_, i) => { const a = i / m * TAU; return [l.x + Math.cos(a) * r, y, l.z + Math.sin(a) * r] as const; }), thick, 4); }, up = l.y + 9, room = eyeIn(e, up) - 0.1;
  ringAt(l.y + 2.5, 2.1, 0.12); ringAt(l.y - 2.4, 2.1, 0.12); ringAt(l.y, 2.45, 0.09);
  k.use(IRON, 0); k.pole([[l.x - room, up, l.z], [l.x + room, up, l.z]], 0.22, 5);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, p = (r: number, y: number): P3 => [l.x + Math.cos(a) * r, l.y + y, l.z + Math.sin(a) * r]; k.use(IRON, 0); k.pole([p(2.1, -2.4), p(2.45, 0), p(2.1, 2.5)], 0.05, 3); if (i % 2) { k.use(IRON, 0); k.pole([p(2.1, 2.5), [l.x + Math.cos(a) * 0.5, up, l.z]], 0.07, 4); } k.use(IRON, 0); k.pole([p(2.1, -2.4), p(0.3, -2.7)], 0.04, 3); }
  lens(k, l.x, l.y, l.z, 1.5, 3.8); k.lamp(l.x, l.y, l.z, 9, 16, 0);
}
