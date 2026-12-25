// The house that has slid towards the crater: its walls with their gable, half a roof, a floor that slopes, and what whoever lived there left
// behind. The wall over the crater has gone down; what hangs in there tells what is upright. All of it is given in the house's own space.
import { GAPS, HOUSE, mix, roofed, wallTop, type Gap } from "../../world/observatory-form";
import { BED, BOARD, CUPBOARD, STOVE } from "../../world/observatory-things";
import { noise, rand2 } from "../../world/noise";
import { barrel } from "./goods";
import { BOWL, jar, SMALL } from "./cave-stores";
import { BRASS, CANVAS, grain, STEEL, type Spot, type WorkSlip } from "./observatory-slip";
import { book } from "./observatory-telescope";
import { BLOCKWORK, CLOTH, HARD, WITHIN, WOOD } from "./mould";
import { CLAY, WOOL } from "./cave-stone.glsl";
import { at as frameOf, within } from "./things";
import { unit } from "./slip";

const { abs, cos, max, min, PI, sin } = Math, UP: Spot = [0, 1, 0], { x: X, z: Z, high: H, ridge: R, wall: W } = HOUSE;
/** A spot of a wall: along it, up, and from its inside (0) to its outside (1); and the way its outside looks. */
const on = (w: number, t: number, h: number, d: number): Spot => w === 0 ? [t, h, -Z - W * d] : w === 2 ? [t, h, Z + W * d] : [(w === 1 ? 1 : -1) * (X + W * d), h, t];
const faces: readonly Spot[] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];

export function* walls(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2;
  for (let w = 0; w < 4; w++) {
    const gaps = GAPS.filter((g) => g.wall === w), half = w % 2 ? Z : X, n = faces[w];
    for (const d of fine ? [1, 0] : [1]) {
      const end = half + (d ? W : 0), ts = [-end, end], hs = [d ? -1.9 : 0, d ? 0 : 0.5]; const step = fine ? 0.62 : 2.6;
      if (fine) for (const g of gaps) { ts.push(g.at - g.half, g.at + g.half); hs.push(g.low, g.high); }
      const thick = (l: number[], from: number, to: number, by: number): void => { const fixed = l.slice(); for (let v = from + by; v < to - by * 0.3; v += by) if (!fixed.some((q) => abs(q - v) < by * 0.38)) l.push(v); l.sort((a, b) => a - b); for (let k = l.length - 1; k > 0; k--) if (l[k] - l[k - 1] < 0.02) l.splice(k, 1); };
      thick(ts, -end, end, step); const most = Math.max(...ts.map((t) => wallTop(w, t))); hs.push(most); thick(hs, hs[0], most, step);
      m.sheet = d ? BLOCKWORK : BLOCKWORK + WITHIN; m.age = d ? 0.75 : 0.55;
      const top = (t: number): number => wallTop(w, t);
      y.patch(CLAY, ts.length - 1, hs.length - 1, (i, j) => { const t = ts[i], h = min(hs[j], top(t)), p = on(w, t, h, d); return { p, n: d ? n : [-n[0], 0, -n[2]], u: t + w * 9, v: h + 4, worn: d ? 0 : 0.80 - 0.3 * max(0, 1 - h) - 0.35 * max(0, 1 - (top(t) - h) * 1.2) * (w === 0 ? 0 : 1) + 0.2 * noise(t * 0.5 + w, h * 0.5, 861), shade: d ? 0.55 + 0.45 * min(1, max(0, y.above(p[0], p[1], p[2]) / 1.4)) : 1 }; },
        (i, j) => { const t = (ts[i] + ts[i + 1]) / 2, h = (hs[j] + hs[j + 1]) / 2; return hs[j] >= max(top(ts[i]), top(ts[i + 1])) - 0.01 || fine && gaps.some((g: Gap) => abs(t - g.at) < g.half && h > g.low && h < g.high); });
      yield;
    }
    // What one sees of it from above.
    const end = half + W, many = fine ? 16 : 4; m.sheet = BLOCKWORK; m.age = 0.85;
    if (w) y.patch(CLAY, many, 1, (i, j) => { const t = -end + 2 * end * i / many; return { p: on(w, t, wallTop(w, t) + (fine ? 0.03 * noise(i, j * 3 + w, 862) : 0), j), n: UP, u: t, v: j * 0.36 + 0.02 }; });
    if (!fine) { for (const g of gaps) { m.sheet = BLOCKWORK + WITHIN; y.quad(CLAY, on(w, g.at - g.half, g.low, 1.05), on(w, g.at + g.half, g.low, 1.05), on(w, g.at + g.half, g.high, 1.05), on(w, g.at - g.half, g.high, 1.05), n, 0.1, 0.1); } continue; }
    for (const g of gaps) {
      m.sheet = BLOCKWORK + WITHIN; m.age = 0.7; const c = [[-1, g.low], [-1, g.high], [1, g.high], [1, g.low]] as const;
      for (let k = 0; k < 4; k++) { if (k === 3 && !g.low) continue; const a = c[k], b = c[(k + 1) % 4], nn: Spot = k === 1 ? [0, -1, 0] : k === 3 ? UP : (w % 2 ? [0, 0, k ? -1 : 1] : [k ? -1 : 1, 0, 0]); y.patch(CLAY, 1, 2, (i, j) => { const q = i ? b : a; return { p: on(w, g.at + q[0] * g.half, q[1], j / 2), n: nn, u: i * 0.8 + k, v: j * 0.25 + 0.05, worn: 0.4 }; }); }
      // Frames of wood; a shutter that hangs by one hinge.
      m.sheet = 0; m.age = 0.22; const f = (t: number, h: number, o = 1.04): Spot => on(w, g.at + t, h, o); for (const e of [-1, 1]) y.board(f(e * (g.half + 0.03), g.low), f(e * (g.half + 0.03), g.high + 0.1), n, 0.11, 0.08, 0.3 + e * 0.1); y.board(f(-g.half - 0.18, g.high + 0.06), f(g.half + 0.18, g.high + 0.06), n, 0.16, 0.10, 0.6); if (g.low) y.board(f(-g.half - 0.1, g.low - 0.03), f(g.half + 0.1, g.low - 0.03), n, 0.07, 0.14, 0.8);
      if (g.low && w !== 3) { const tip = w ? -0.10 : 0.30; for (let k = 0; k < 3; k++) { const u = g.half + 0.10 + (k + 0.5) * 0.17; y.board(f(u + tip * 0.45, g.low + 0.02 - tip * u * 0.5, 1.13), f(u - tip * 0.45, g.high - 0.02 - tip * u * 0.5, 1.13), n, 0.165, 0.03, 0.2 + k * 0.27); } for (const h of [0.2, 0.8]) y.board(f(g.half + 0.10 + tip * (0.45 - h), mix(g.low, g.high, h) - tip * 0.3, 1.19), f(g.half + 0.62 + tip * (0.45 - h), mix(g.low, g.high, h) - tip * 0.55, 1.19), n, 0.07, 0.03, h); }
    }
    yield;
  }
  if (!fine) return;
  // The door leans inside beside its opening.
  m.sheet = WITHIN; m.age = 0.45; const d0 = GAPS[0]; for (let k = 0; k < 4; k++) y.board([d0.at + 1.0 + k * 0.24, 0.02, -Z + 0.42], [d0.at + 1.06 + k * 0.24, 1.98, -Z + 0.06], [0, 0.2, 1], 0.235, 0.045, 0.1 + k * 0.23); for (const h of [0.4, 1.6]) y.board([d0.at + 0.9, h, -Z + 0.42 - 0.18 * h + 0.03], [d0.at + 1.85, h, -Z + 0.42 - 0.18 * h + 0.03], [0, 0.2, 1], 0.12, 0.035, h * 0.4); yield;
}

export function* roof(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, rows = fine ? 8 : 2, cols = fine ? 18 : 6, out = 0.32, s0 = -Z - W - 0.18, s1 = Z + W, at = (side: number, s: number, v: number, off: number): Spot => { const u = (X + W * 0.6 + out) * (1 - v), h = mix(H - out * 0.55, R, v); return [side * u + side * 0.55 * off, h + off * 0.85, s]; };
  for (const side of [1, -1]) {
    const n: Spot = unit([side * 0.55, 0.85, 0]);
    // Rows of split boards, each over the one below; grey outside, brown within.
    for (let j = 0; j < rows; j++) for (const under of fine ? [false, true] : [false]) {
      const v0 = j / rows, v1 = (j + 1) / rows + (fine ? 0.015 : 0), wave = (i: number): number => fine ? 0.022 * (rand2(i + j * 31, side + 2, 863) - 0.3) : 0;
      m.sheet = under ? WITHIN : 0; m.age = under ? 0.30 : 0.62;
      y.patch(WOOD, cols, 1, (i, k) => { const s = s0 + (s1 - s0) * i / cols, p = at(side, s, k ? v1 : v0, (under ? 0.05 : 0.09) + (k ? 0 : 0.035) + wave(i)); return { p, n: under ? [-n[0], -n[1], -n[2]] : n, u: (k ? v1 : v0) * 4 + rand2(i, j, 864), v: s * 1.0 + grain(rand2(j, 1, 864)) }; }, (i) => { const s = s0 + (s1 - s0) * (i + 0.5) / cols; return !roofed(side, s, (v0 + v1) / 2) || fine && s < -0.6 && rand2(i + j * 31, 7 + side, 863) < 0.035; });
    }
    yield;
    if (!detail) continue;
    // Rafters, of which those over the crater have broken.
    m.sheet = WITHIN; m.age = 0.45; const many = fine ? 8 : 4;
    for (let k = 0; k <= many; k++) { const s = -Z + 0.1 + (2 * Z - 0.2) * k / many, short = s > (side > 0 ? 2.4 : 1.2) ? 0.35 + 0.4 * rand2(k, side + 3, 865) : 1; y.beam(WOOD, [0, 0.5, 1].map((t): Spot => at(side, s, 0.04 + (0.96 * short) * t, -0.04)), () => n, 0.12, 0.15, [true, true, short < 1], (q) => short < 1 && q === 2 ? -0.05 : 9, k + side); if (k % 3 === 2) yield; }
  }
  if (!detail) return;
  m.sheet = WITHIN; m.age = 0.4; y.beam(WOOD, [[0, R - 0.10, -Z - W], [0, R - 0.12, -0.5], [0, R - 0.22, 2.5]], () => UP, 0.17, 0.22, [true, true, true], (k) => k === 2 ? -0.05 : 9);
  // Its other half has come down on the floor and out over the edge.
  y.beam(WOOD, [[0.4, 1.55, 2.6], [0.75, 0.55, 4.2], [0.95, 0.02, 5.1]], () => UP, 0.17, 0.22, undefined, (k) => k === 0 ? -0.05 : 9);
  for (const s of [-2.0, 0.6]) y.beam(WOOD, [[-X, H - 0.02, s], [0, H - 0.05, s], [X, H - 0.02, s]], () => UP, 0.16, 0.18); yield;
}

export function* rooms(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2; if (!detail) return;
  m.sheet = WITHIN; const wide = fine ? 0.30 : 1.4, many = Math.round(2 * X / wide);
  for (let q = 0; q < many; q++) { const u = -X + (q + 0.5) * 2 * X / many, end = Z + 0.35 - (fine ? 0.9 * rand2(q, 1, 866) ** 2 : 0), w = X / many - (fine ? 0.006 : 0), g = grain(rand2(q, 2, 866)); m.age = 0.35 + 0.35 * rand2(q, 3, 866); y.patch(WOOD, 1, fine ? 6 : 1, (i, j) => { const n = fine ? 6 : 1; return { p: [u + (i ? w : -w), 0.004 * rand2(q, 4, 866), -Z + (end + Z) * j / n], n: UP, u: j * 1.3 + q * 0.7, v: g + i * 0.208, left: fine && j === n && rand2(q, 5, 866) < 0.6 ? -0.04 : 9 }; }); if (q % 6 === 5) yield; }
  if (!fine) return;
  const { p: at } = { p: (u: number, h: number, s: number): Spot => [u, h, s] };
  // The bed, its blanket on the floor.
  { const { x, z, a, b, high } = BED; m.age = 0.35; for (const e of [-1, 1]) { y.board(at(x + e * a, high * 0.6, z - b), at(x + e * a, high * 0.6, z + b), [1, 0, 0], 0.22, 0.045, 0.4 + e * 0.1); y.board(at(x - a, (e < 0 ? 0.95 : 0.55) / 2, z + e * b), at(x + a, (e < 0 ? 0.95 : 0.55) / 2, z + e * b), [0, 0, 1], e < 0 ? 0.95 : 0.55, 0.045, 0.7); }
    m.age = 0.85; y.patch(CLOTH, 6, 9, (i, j) => { const u = i / 3 - 1, v = j / 4.5 - 1, h = high - 0.02 + 0.05 * (1 - u ** 4) * (1 - v ** 6) + 0.02 * noise(u * 2, v * 3, 867); return { p: at(x + u * (a - 0.03), h, z + v * (b - 0.03)), n: unit([u ** 3 * 0.7, 1, v ** 5 * 0.7]), u: 0.27 + 0.05 * u, v: 0.3 + 0.08 * v, shade: 0.9 }; });
    y.patch(CLOTH, 6, 4, (i, j) => { const u = i / 3 - 1, v = j / 2 - 1; return { p: at(x + u * 0.33, high + 0.03 + 0.10 * (1 - u * u) * (1 - v * v) ** 0.5, z - b + 0.28 + v * 0.18), n: unit([u, 1.2, v]), u: 0.31 + 0.03 * u, v: 0.5 + 0.03 * v, shade: 0.97 }; });
    m.age = 0.8; m.net(14, 12, WOOL, (u, v, p) => { const d = v * 1.65, fold = 0.03 * sin(u * 11 + v * 5) + 0.02 * sin(v * 23 + u * 4), s = z - 0.05 + 1.05 * u + 0.22 * v * sin(u * 3), edge = x + a + 0.05, reach = 0.62, q = d < reach ? [edge - reach + d, high + 0.06 + fold] : d < reach + 0.45 ? [edge + 0.02 + 0.04 * sin(u * 14), high + 0.04 - (d - reach)] : [edge + 0.05 + (d - reach - 0.45), 0.03 + abs(fold)], [px, py, pz] = y.at(q[0], q[1], s); p.x = px; p.y = py; p.z = pz; p.u = (u - 0.5) * 1.0; p.v = v * 1.5; p.shade = 0.9; p.left = min(u, 1 - u) * 1.2 + 0.01 + 0.03 * sin(v * 31); }); yield; }
  // The stove, its pipe torn off where the roof was.
  { const { x, z, r, high } = STOVE; let from = m.points; m.age = 0.55; y.turned(HARD, at(x, 0, z), at(x, 1, z), [[0.10, 0.02], [0.10, r * 0.9], [0.14, r], [0.20, r * 0.94], [0.72, r * 0.94], [0.76, r * 1.06], [0.80, r * 1.06], [0.84, r * 0.8], [high - 0.08, 0.14], [high, 0.085]], 14, 0.2); for (let k = 0; k < 3; k++) { const w = k / 3 * 2 * PI + 0.4; y.round(HARD, [at(x + cos(w) * r * 0.75, 0.14, z + sin(w) * r * 0.75), at(x + cos(w) * r * 0.95, 0, z + sin(w) * r * 0.95)], () => 0.03, 5); } y.round(HARD, [at(x, high - 0.02, z), at(x, 1.85, z), at(x + 0.02, 1.95, z - 0.03)], () => 0.085, 10); y.round(HARD, [at(x + 0.05, 2.25, z - 0.1), at(x + 0.10, 2.95, z - 0.28)], () => 0.085, 10); y.metal(from, STEEL); yield;
    from = m.points; m.age = 0.3; y.quad(HARD, at(x - r * 0.985, 0.28, z - 0.15), at(x - r * 0.985, 0.28, z + 0.15), at(x - r * 0.985, 0.55, z + 0.15), at(x - r * 0.985, 0.55, z - 0.15), [-1, 0, 0], 0, 0); y.metal(from, BRASS); m.sheet = WITHIN; jar(m, within(y.f, frameOf(x, high * 0 + 1.0, z, 1.2)), SMALL, 0.7); m.sheet = WITHIN; yield; }
  // The table has slid until something held it; what was on it went on.
  { const { x, z, a, b, turn, high } = BOARD, p = (u: number, h: number, v: number): Spot => at(x + cos(turn) * u - sin(turn) * v, h, z + sin(turn) * u + cos(turn) * v); m.age = 0.45; for (let k = 0; k < 4; k++) y.board(p(-a, high - 0.02, -b + (k + 0.5) * b / 2), p(a, high - 0.02, -b + (k + 0.5) * b / 2), UP, b / 2 - 0.006, 0.045, 0.1 + k * 0.22); for (const u of [-1, 1]) for (const v of [-1, 1]) y.board(p(u * (a - 0.08), 0, v * (b - 0.08)), p(u * (a - 0.08), high - 0.05, v * (b - 0.08)), [0, 0, 1], 0.075, 0.075, 0.5 + u * 0.2); for (const v of [-1, 1]) y.board(p(-a + 0.06, high - 0.11, v * (b - 0.08)), p(a - 0.06, high - 0.11, v * (b - 0.08)), [0, 0, 1], 0.11, 0.03, 0.3); yield;
    jar(m, within(y.f, frameOf(...p(0.45, high + 0.004, b - 0.14), 0.4)), BOWL, 0.4); m.sheet = WITHIN; jar(m, within(y.f, frameOf(x + 0.3, 0.05, z + 0.85, 2.2, 0, 1.45)), SMALL, 0.6, 0.3); m.sheet = WITHIN; jar(m, within(y.f, frameOf(x - 0.55, 0.02, z + 0.95, 0.3, 0.2, 0.3)), BOWL, 0.2, 0.35); m.sheet = WITHIN; book(y, p(-0.42, high + 0.006, -0.05), turn + 0.5, 0.95); yield;
    m.age = 0.4; const q = (u: number, h: number, v: number): Spot => at(x - 1.2 + u, 0.17 + v, z + 0.6 + h); y.board(q(-0.19, 0, 0), q(0.19, 0, 0), [0, 0, 1], 0.32, 0.035, 0.3); for (const u of [-0.14, 0.14]) for (const v of [-0.1, 0.1]) y.round(WOOD, [q(u, 0.01, v), q(u * 1.25, 0.43, v * 1.3)], () => 0.018, 5); yield; }
  // The cupboard: one door open, what is left leans against the lower side.
  { const { x, z, a, b, high } = CUPBOARD, p = (v: number, h: number, u: number): Spot => at(x + v, h, z + u); m.age = 0.35; for (const u of [-b, 0, b]) y.board(p(0, 0, u), p(0, high, u), [0, 0, 1], 2 * a, 0.035, 0.4 + u * 0.1); for (const h of [0.08, 0.62, 1.05, 1.42, high]) y.board(p(0, h, -b), p(0, h, b), UP, 2 * a, 0.03, h * 0.4); y.board(p(-a + 0.01, high / 2, -b), p(-a + 0.01, high / 2, b), [1, 0, 0], high, 0.02, 0.2); y.board(p(a, 0.35, -b + 0.02), p(a, 0.35, -0.02), [1, 0, 0], 0.5, 0.025, 0.6); y.board(p(a + 0.02, 0.35, b), p(a + 0.36, 0.35, b + 0.42), [0.7, 0, -0.7], 0.5, 0.025, 0.8);
    for (const [k, [u, h]] of ([[0.45, 0.64], [0.28, 0.64], [-0.12, 1.07], [0.5, 1.07], [-0.2, 1.435], [-0.38, 1.435]] as const).entries()) { m.sheet = WITHIN; jar(m, within(y.f, frameOf(...p(0.02, h, u), k)), k % 2 ? SMALL : BOWL, k * 0.17); } m.sheet = WITHIN; yield; }
  // What hangs there hangs upright: a lamp from the beam, a coat on its hook.
  { const g = y.down, top: Spot = [0.35, H - 0.14, 0.6], c = (l: number): Spot => [top[0] + g[0] * l, top[1] + g[1] * l, top[2] + g[2] * l], from = m.points; m.age = 0.2; y.round(HARD, [c(0), c(0.55)], () => 0.005, 4); y.turned(HARD, c(0.5), c(1.0), [[0.02, 0.01], [0.05, 0.10], [0.08, 0.17], [0.09, 0.17], [0.10, 0.05], [0.22, 0.055], [0.23, 0.08], [0.30, 0.075], [0.33, 0.02]], 12, 0.5); y.metal(from, BRASS);
    const h: Spot = [X - 0.10, 1.85, -1.35], side: Spot = [0, 0, 1]; m.age = 0.65; y.patch(CLOTH, 7, 8, (i, j) => { const t = j / 8, u = i / 7 - 0.5, w = 0.07 + 0.27 * min(1, t * 3.2) ** 0.6 + 0.05 * t, fall = 1.22 * t, fold = 0.045 * sin(u * 17) * (0.3 + t); return { p: [h[0] + g[0] * fall - 0.05 - fold - 0.10 * sin(min(1, t * 2) * PI / 2) * (1 - 4 * u * u), h[1] + g[1] * fall - 0.09 * abs(u) * (1 - t), h[2] + g[2] * fall + side[2] * u * w * 1.9], n: unit([-1, 0.1, u * 1.2 + 0.5 * cos(u * 17)]), u: 0.62 + 0.07 * u, v: 0.2 + 0.2 * t, shade: 0.8, left: j === 8 ? 0.05 : 9 }; }); yield; }
  // A shelf over the bed, and the barrel by the door.
  m.age = 0.35; y.board([-X + 0.13, 1.62, -3.3], [-X + 0.13, 1.58, -1.75], UP, 0.24, 0.03, 0.5); { const from = m.points; for (let k = 0; k < 7; k++) { const d = (n: number): number => rand2(k, n, 868), s = -2.95 + 0.85 * (k / 7) + (k > 4 ? 0.3 : 0), h = 0.2 + 0.08 * d(1), lean = k > 4 ? 0.10 : 0.02; m.age = 0.4 + 0.4 * d(2); y.board([-X + 0.13, 1.63, s], [-X + 0.13, 1.63 + h, s + lean], [0, 0, 1], 0.17, 0.045, d(3)); } y.metal(from, CANVAS); }
  { const x = -0.75, z = -3.45, w = 0.3; m.age = 0.5; barrel(y, { at: (p, h, q) => [x + cos(w) * p - sin(w) * q, h, z + sin(w) * p + cos(w) * q], way: (p, h, q) => [cos(w) * p - sin(w) * q, h, sin(w) * p + cos(w) * q], a: 0.31, b: 0.31, h: 0.40, n: 2 }); } yield;
}
