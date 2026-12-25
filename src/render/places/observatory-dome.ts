// The dome of the observatory: ribs of wood, plates of copper over them of which half are gone on the side of the crater, the slit with
// what is left of its shutters, the toothed ring on which all of it turned, and the wheel that did that.
import { aside, deg, DOME, domeAt, GORES, HIGH, inSlit, onDome, plateGone, RING, round, SLIT, STEEP, TAU, tierAt, TIERS } from "../../world/observatory-form";
import { CRANK, SHUTTER } from "../../world/observatory-things";
import { noise, rand2 } from "../../world/noise";
import { BRASS, STEEL, type Spot, type WorkSlip } from "./observatory-slip";
import { COPPER, HARD, MIRROR, WHOLE, WITHIN, WOOD } from "./mould";
import { CLAY } from "./cave-stone.glsl";
import { unit } from "./slip";

const { abs, cos, max, min, PI, sign, sin, sqrt } = Math, UP: Spot = [0, 1, 0];
/** The way the dome faces at a spot of it. */
const faces = (p: Spot): Spot => unit([p[0], (p[1] - RING) / (STEEP * STEEP), p[2]]);
/** A spot that would lie in the slit goes to its nearest edge. */
function edged(p: Spot, more = 0): Spot {
  const half = SLIT.half + more, back = SLIT.back + more; if (!(abs(p[0]) < half && p[2] < back)) return p;
  let [x, , z] = p; if (half - abs(x) < back - z) x = half * (sign(x) || 1); else z = back;
  return [x, domeAt(sqrt(x * x + z * z)), z];
}

export function* plates(y: WorkSlip, inner: boolean): Generator<void> {
  const { m, detail } = y, fine = detail === 2, step = detail ? 1 : 2, n = fine ? 2 : 1, off = inner ? -0.035 : 0;
  for (let g = 0; g < GORES; g += step) {
    for (let j = 0; j < TIERS; j += detail ? 1 : 2) {
      const a0 = TAU * g / GORES, a1 = TAU * (g + step) / GORES, u0 = tierAt(j), u1 = tierAt(min(TIERS, j + (detail ? 1 : 2))), mid = onDome((a0 + a1) / 2, (u0 + u1) / 2);
      if (inSlit(mid[0], mid[2], -0.12) || plateGone(g, j)) continue;
      const d = (c: number): number => rand2(g * 9 + j, c, 820), by = plateGone((g + 1) % GORES, j) || plateGone((g + GORES - 1) % GORES, j) || plateGone(g, j + 1), loose = fine && !inner && d(1) < (by ? 0.55 : 0.10) ? 0.06 + 0.26 * d(2) : 0, corner = d(3) < 0.5 ? 0 : 1, brown = max(0, 0.22 + 0.38 * noise(cos((a0 + a1) / 2) * 1.6, j * 0.5 + sin((a0 + a1) / 2) * 1.6, 822) + 0.10 * (d(4) - 0.5) + (d(4) > 0.94 ? 0.30 : 0));
      m.sheet = inner ? COPPER + WITHIN : COPPER; m.age = 0.45 + 0.22 * d(5);
      y.patch(CLAY, n, n, (p, q) => {
        const s = p / n, t = q / n, a = a0 + (a1 - a0) * s, up = u0 + (u1 - u0) * t, lift = loose * (corner ? s : 1 - s) ** 2 * (1 - t) ** 2, at = edged(onDome(a, up)), f = faces(at), o = off + (inner ? 0 : 0.03 * (1 - t)) + lift;
        // (A loose one is bent up at a corner: there it looks another way.)
        const bent: Spot = lift > 0.01 ? unit([f[0] + 0.7 * lift / 0.3 * (corner ? -cos(a) : cos(a)), f[1] + 0.5 * lift / 0.3, f[2] + 0.7 * lift / 0.3 * (corner ? -sin(a) : sin(a))]) : f;
        return { p: [at[0] + f[0] * o, at[1] + f[1] * o, at[2] + f[2] * o], n: inner ? [-f[0], -f[1], -f[2]] : bent, u: (a - a0) * DOME * cos(up) + d(6) * 9, v: up * DOME + d(7) * 5, worn: inner ? 0.25 : brown, left: fine && by && !inner && d(8) < 0.35 ? 0.03 + 0.5 * (d(9) < 0.5 ? s : t) : WHOLE };
      });
    }
    if (g % 3 === 2) yield;
  }
}

export function* ribs(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2;
  if (!detail) return;
  const top = deg(80), run = (a: number, off: number, wide: number, deep: number, what: number, many: number, faces_: readonly [boolean, boolean, boolean]): void => {
    let path: Spot[] = [], ups: Spot[] = [];
    const flush = (): void => { if (path.length > 1) { const p = path, u = ups; y.beam(what, p, (k) => u[k], wide, deep, faces_, undefined, a * 3); } path = []; ups = []; };
    for (let k = 0; k <= many; k++) { const p = onDome(a, top * k / many, off), q = onDome(a, top * k / many); if (inSlit(q[0], q[2], 0.05)) { flush(); continue; } path.push(p); ups.push(faces(q)); }
    flush();
  };
  for (let g = 0; g < GORES; g++) {
    const a = TAU * g / GORES;
    // Every second one is a rib, as thick as an arm; over each seam a fold of copper.
    if (g % 2 === 0 && (fine || abs(aside(a, PI)) < 1.3)) { m.sheet = WITHIN; m.age = 0.35 + 0.3 * rand2(g, 1, 821); run(a, -0.17, 0.11, 0.20, WOOD, fine ? 9 : 4, [true, true, abs(aside(a, deg(186))) < 1.1]); }
    if (fine) { m.sheet = COPPER; m.age = 0.55; let path: Spot[] = []; const flush = (): void => { const p = path; if (p.length > 1) y.beam(CLAY, p, (k) => faces(p[k]), 0.028, 0.05, [false, true, true], undefined, g * 1.7); path = []; }; for (let j = 0; j <= TIERS; j++) { const p = onDome(a, tierAt(j), 0.025), is = !inSlit(p[0], p[2], 0.02) && (j === TIERS || !plateGone(g % GORES, j) || !plateGone((g + GORES - 1) % GORES, j)); if (is || path.length) path.push(p); if (!is) flush(); } flush(); }
    if (g % 3 === 2) yield;
  }
  // Rings of iron from rib to rib.
  const from = m.points; m.sheet = WITHIN; m.age = 0.75;
  for (const j of fine ? [1, 2, 3, 4, 5] : [2, 4]) {
    const up = tierAt(j), many = fine ? 48 : 24; let path: Spot[] = [];
    const flush = (): void => { const p = path; if (p.length > 1) y.beam(HARD, p, (k) => faces(p[k]), 0.05, 0.022, [true, false, abs(j - 2) < 3]); path = []; };
    for (let k = 0; k <= many; k++) { const p = onDome(TAU * k / many, up, -0.055); if (inSlit(p[0], p[2], 0.04)) flush(); else path.push(p); } flush();
  }
  y.metal(from, STEEL); yield;
}

/** The slit: a frame of wood shod with copper along both edges and across behind, one shutter slid aside, the other gone. And the rod on top. */
export function* slit(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, many = fine ? 13 : detail ? 7 : 4, span = (x: number): { from: number; to: number; r: number } => { const r = sqrt(DOME * DOME - x * x); return { from: -PI / 2, to: Math.asin(SLIT.back / r), r }; };
  /** Along an edge: `t` 0 before, over the ring, to 1 behind, past the top. */
  const along = (x: number, t: number, off: number): Spot => { const { from, to, r } = span(x), w = from + (to - from) * t, f = unit([x, r * cos(w) / STEEP, r * sin(w)]); return [x + f[0] * off, RING + r * STEEP * cos(w) + f[1] * off, r * sin(w) + f[2] * off]; };
  if (detail) for (const e of [-1, 1]) for (const [sheet, what, off, wide, deep] of [[WITHIN, WOOD, -0.12, 0.15, 0.24], [COPPER, CLAY, 0.055, 0.17, 0.10]] as const) { if (!fine && what === WOOD) continue; const x = e * (SLIT.half + 0.075), path = Array.from({ length: many + 1 }, (_, k) => along(x, k / many, off)); m.sheet = sheet; m.age = 0.45; y.beam(what, path, (k) => faces(path[k]), wide, deep, [true, true, true], undefined, e * 3 + 7); }
  if (fine) { m.sheet = WITHIN; m.age = 0.4; const a = along(-SLIT.half - 0.1, 1, -0.06), b = along(SLIT.half + 0.1, 1, -0.06), c: Spot = [0, domeAt(SLIT.back) - 0.05, SLIT.back]; y.beam(WOOD, [a, c, b], () => UP, 0.16, 0.24); }
  yield;
  // The one that was slid aside: a leaf as long as the slit, bent as the dome is, on two rails.
  const x0 = SLIT.half + 0.12, x1 = x0 + 1.12;
  for (const under of fine ? [false, true] : [false]) { m.sheet = COPPER; m.age = 0.35; y.patch(CLAY, fine ? 3 : 1, many, (i, j) => { const x = x0 + (x1 - x0) * i / (fine ? 3 : 1), p = along(x, 0.03 + 0.93 * j / many, under ? 0.13 : 0.17), f = faces(p); return { p, n: under ? [-f[0], -f[1], -f[2]] : f, u: x * 1.0, v: j / many * 13, worn: 0.48, shade: under ? 0.3 : 1 }; }); }
  if (fine) { m.sheet = COPPER; m.age = 0.5; for (const x of [x0, (x0 + x1) / 2, x1]) { const p = Array.from({ length: many + 1 }, (_, k) => along(x, 0.03 + 0.93 * k / many, 0.19)); y.beam(CLAY, p, (k) => faces(p[k]), 0.035, 0.06, [false, true, true], undefined, x); } for (const t of [0.05, 0.35, 0.65, 0.94]) { const p = Array.from({ length: 5 }, (_, k) => along(x0 + (x1 - x0) * k / 4, t, 0.19)); y.beam(CLAY, p, (k) => faces(p[k]), 0.05, 0.05, [false, true, true], undefined, t); } }
  yield;
  // The rod behind the slit: a ball of brass, a vane, and at its end two small moons.
  const foot: Spot = [0, domeAt(SLIT.back + 0.3) - 0.05, SLIT.back + 0.3], from = m.points, high = foot[1] + 2.5; m.sheet = 0; m.age = 0.12;
  y.turned(HARD, foot, [foot[0], high, foot[2]], fine ? [[0, 0.20], [0.10, 0.18], [0.16, 0.06], [0.42, 0.045], [0.45, 0.13], [0.55, 0.20], [0.66, 0.225], [0.77, 0.20], [0.87, 0.13], [0.90, 0.035], [2.5, 0.014]] : [[0, 0.2], [0.45, 0.06], [0.66, 0.23], [0.9, 0.04], [2.5, 0.03]], fine ? 12 : 5, 0.8);
  if (detail) { const h = foot[1] + 1.55, c: Spot = [0, h, foot[2]], e: Spot = [0.87, 0, 0.5]; y.hoop(HARD, [c[0] + e[0] * 0.55, h, c[2] + e[2] * 0.55], e, UP, 0.26, 0.05, 0.012, fine ? 16 : 8, 0.7, 5.6); y.beam(HARD, [[c[0] - e[0] * 0.75, h, c[2] - e[2] * 0.75], [c[0] + e[0] * 0.30, h, c[2] + e[2] * 0.30]], () => UP, 0.014, 0.03); y.ball(HARD, [c[0] - e[0] * 0.80, h, c[2] - e[2] * 0.80], 0.07, fine ? 8 : 5, 0.8); }
  y.metal(from, BRASS);
  // What flashes in a low sun, seen from the foot of the mountain.
  { m.sheet = 0; const p = along((x0 + x1) / 2, 0.42, 0.45), rim = [[-0.11, -0.13], [0.09, -0.14], [0.13, 0.03], [0.05, 0.15], [-0.10, 0.12]].map(([a, b]) => { const k = y.put(MIRROR, ...p, UP, a, b); m.on[k * 4 + 3] = 2; return k; }); for (let k = 1; k < rim.length - 1; k++) m.tri(rim[0], rim[k], rim[k + 1]); }
  yield;
  if (!fine) return;
  // The other one has come down: it leans at the foot of the tower, still bent as the dome is, one corner folded where it struck.
  const lean = (u: number, t: number, off: number): Spot => { const a = SHUTTER.turn, bow = 0.62 * sin(t * PI) - 0.10 * (2 * u) ** 2 + off, fold = max(0, u + 0.75 - t * 4) * 0.45, q = round(a, 9.35 - 2.75 * t + bow * 0.80 + fold, 0.02 + 4.75 * t + bow * 0.50 + fold * 0.6), s = u * 1.12 + 0.16 * t; return [q[0] + cos(a) * s, q[1] + u * 0.20 * t, q[2] + sin(a) * s]; };
  const outward = (u: number, t: number): Spot => { const a = SHUTTER.turn, w = 0.5 + 0.55 * (t - 0.5), side = -0.35 * u * 2; return unit([sin(a) * cos(w) + cos(a) * side * -1, sin(w), -cos(a) * cos(w) + sin(a) * side * -1]); };
  for (const under of [false, true]) { m.sheet = COPPER; m.age = 0.5; y.patch(CLAY, 4, 10, (i, j) => { const u = i / 4 - 0.5, t = j / 10, n = outward(u, t), f = under ? -1 : 1; return { p: lean(u, t, under ? -0.03 : 0), n: [n[0] * f, n[1] * f, n[2] * f], u: u * 1.12, v: t * 6, worn: 0.5, shade: under ? 0.4 : 1 }; }); }
  for (const u of [-0.5, 0, 0.5]) { const p = Array.from({ length: 11 }, (_, k) => lean(u, k / 10, 0.03)); y.beam(CLAY, p, (k) => outward(u, k / 10), 0.045, 0.07, [false, true, true], undefined, u); }
  yield;
}

/** The ring it ran on: teeth of iron inside, rollers under it; and the wheel with its shaft. */
export function* ring(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2; if (!detail) return;
  m.sheet = COPPER; m.age = 0.6; const many = fine ? 48 : 24;
  y.patch(CLAY, many, fine ? 2 : 1, (i, j) => { const a = i / many * TAU, [r, h] = fine ? [[DOME + 0.02, RING + 0.16], [DOME + 0.17, RING + 0.10], [DOME + 0.19, RING - 0.05]][j] : [[DOME + 0.05, RING + 0.16], [DOME + 0.19, RING - 0.05]][j]; return { p: round(a, r, h), n: unit([sin(a), j === 0 ? 1.4 : 0.35, -cos(a)]), u: a * 6, v: j * 0.2, worn: 0.35 }; }, (i) => abs(aside((i + 0.5) / many * TAU, PI)) < 0.10);
  if (!fine) return;
  let from = m.points; m.sheet = WITHIN; m.age = 0.6;
  y.hoop(HARD, [0, RING + 0.10, 0], [0, 0, -1], [1, 0, 0], DOME - 0.16, 0.10, 0.20, 48); yield;
  for (let k = 0; k < 120; k++) { const a = k / 120 * TAU, w = 0.055 / DOME, r = DOME - 0.27; y.quad(HARD, round(a - w, r, RING + 0.02), round(a + w, r, RING + 0.02), round(a + w * 0.7, r, RING + 0.17), round(a - w * 0.7, r, RING + 0.17), [-sin(a), 0, cos(a)], 0, 0); if (k % 30 === 29) yield; }
  for (let k = 0; k < 14; k++) { const a = (k + 0.4) / 14 * TAU, c = round(a, DOME - 0.08, RING - 0.02), e: Spot = [sin(a), 0, -cos(a)]; if (abs(aside(a, PI)) < 0.2) continue; y.turned(HARD, [c[0] - e[0] * 0.17, c[1], c[2] - e[2] * 0.17], c, [[0, 0.01], [0, 0.075], [0.05, 0.075], [0.05, 0.03], [0.17, 0.03]], 9, 0.5); if (k % 5 === 4) yield; }
  y.metal(from, STEEL); yield;
  // The wheel: turned by one, it moved four tons.
  const c: Spot = [CRANK.x, HIGH, CRANK.z], n = unit([-c[0], 0, -c[2]]), e: Spot = [-n[2], 0, n[0]], hub: Spot = [c[0] + n[0] * 0.16, HIGH + 0.98, c[2] + n[2] * 0.16];
  m.age = 0.35; y.board([c[0] - e[0] * 0.17, HIGH, c[2] - e[2] * 0.17], [c[0] - e[0] * 0.04, HIGH + 1.15, c[2] - e[2] * 0.04], n, 0.11, 0.10, 0.3); y.board([c[0] + e[0] * 0.17, HIGH, c[2] + e[2] * 0.17], [c[0] + e[0] * 0.04, HIGH + 1.15, c[2] + e[2] * 0.04], n, 0.11, 0.10, 0.6); yield;
  from = m.points; m.age = 0.2; y.hoop(HARD, hub, e, UP, 0.36, 0.03, 0.035, 24); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; y.round(HARD, [hub, [hub[0] + (e[0] * cos(a)) * 0.35, hub[1] + sin(a) * 0.35, hub[2] + e[2] * cos(a) * 0.35]], (q) => q ? 0.010 : 0.017, 5); }
  { const a = 0.9, g: Spot = [hub[0] + e[0] * cos(a) * 0.35, hub[1] + sin(a) * 0.35, hub[2] + e[2] * cos(a) * 0.35]; y.round(HARD, [g, [g[0] + n[0] * 0.13, g[1], g[2] + n[2] * 0.13]], () => 0.017, 7); } y.metal(from, BRASS); yield;
  from = m.points; m.age = 0.6; const o = round(Math.atan2(c[0], -c[2]), DOME - 0.42, 0); y.round(HARD, [[c[0], HIGH + 0.98, c[2]], [o[0], HIGH + 1.0, o[2]], [o[0], RING + 0.16, o[2]]], () => 0.022, 6); y.turned(HARD, [o[0], RING - 0.02, o[2]], [o[0], RING + 0.2, o[2]], [[0, 0.02], [0, 0.10], [0.2, 0.10], [0.2, 0.02]], 10); y.metal(from, STEEL); yield;
}
