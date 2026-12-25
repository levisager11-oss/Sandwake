// The tower of the observatory: its wall of lava blocks with what is left of the plaster inside, door, windows and the crack, the floor of
// its room, the stair that winds up along the wall, the planks of the platform, and the gallery that hangs out over the crater.
import { aside, CEILING, CORNICE, CRACK, crackAt, deg, DOOR, DRUM, FOOT, GALLERY, HIGH, hollow, INNER, OPEN, outer, RING, round, smooth, STAIR, stairAt, TAU, WINDOWS, type Opening } from "../../world/observatory-form";
import { noise, rand2 } from "../../world/noise";
import { BRASS, DARK, grain, STEEL, type Spot, type WorkSlip } from "./observatory-slip";
import { BLOCKWORK, HARD, WHOLE, WITHIN, WOOD } from "./mould";
import { CLAY } from "./cave-stone.glsl";
import { unit } from "./slip";

const { abs, cos, floor, hypot, max, min, PI, sin, sqrt } = Math, UP: Spot = [0, 1, 0];
/** Half way through the wall: there an opening is as wide as it says. */
const MID = 6.05;
/** The outline of an opening from its foot on the one side over the head to that on the other: across, up, and the way in from there. */
function outline(o: Opening, fine: boolean): [number, number, number, number][] {
  const p: [number, number, number, number][] = [], top = o.arch ? o.high - o.half : o.high;
  for (const t of fine ? [0, 0.5, 1] : [0, 1]) p.push([-o.half, o.low + (top - o.low) * t, 1, 0]);
  if (o.arch) { const n = fine ? 8 : 4; for (let k = 1; k < n; k++) { const w = PI * (1 - k / n); p.push([cos(w) * o.half, top + sin(w) * o.half, -cos(w), -sin(w)]); } } else p.push([-o.half, top, 0, -1], [o.half, top, 0, -1]);
  for (const t of fine ? [1, 0.5, 0] : [1, 0]) p.push([o.half, o.low + (top - o.low) * t, -1, 0]);
  return p;
}
const out = (a: number, k = 1): Spot => [sin(a) * k, 0, -cos(a) * k];

/** Angles and heights at which the wall has points, so that every opening has edges and the crack has its own. */
function lines(from: number, to: number, fine: boolean, many: number, high: number): { cols: { a: number; crack: number }[]; rows: number[] } {
  const all = fine ? [DOOR, ...WINDOWS] : [], cols: { a: number; crack: number }[] = [], rows: number[] = [];
  for (const o of all) for (const e of [-1, 0, 1]) cols.push({ a: o.a + e * o.half / MID, crack: 0 });
  if (fine) cols.push({ a: CRACK.a - 0.02, crack: -1 }, { a: CRACK.a + 0.02, crack: 1 });
  const fixed = cols.slice();
  for (let k = 0; k < many; k++) { const a = k / many * TAU; if (!fixed.some((c) => abs(aside(a, c.a)) < (c.crack ? 0.11 : 0.6 * TAU / many))) cols.push({ a, crack: 0 }); }
  for (const c of cols) c.a = ((c.a % TAU) + TAU) % TAU;
  cols.sort((p, q) => p.a - q.a); cols.push({ a: cols[0].a + TAU, crack: cols[0].crack });
  for (const o of all) for (const h of [o.low, o.high]) if (h > from + 0.05 && h < to - 0.05) rows.push(h);
  if (fine) rows.push(CRACK.low, CRACK.high);
  const marks = rows.slice(); rows.push(from, to);
  for (let h = from + high; h < to - 0.2; h += high) if (!marks.some((q) => abs(q - h) < high * 0.3)) rows.push(h);
  return { cols, rows: rows.sort((p, q) => p - q).filter((h, k, l) => !k || h - l[k - 1] > 0.02) };
}
const inside = (o: Opening, a: number, h: number): boolean => abs(aside(a, o.a)) * MID < o.half - 0.01 && h > o.low && h < o.high;

/** The wall, from outside or from within. */
export function* wall(y: WorkSlip, inner: boolean): Generator<void> {
  const { m, detail } = y, fine = detail === 2, from = inner ? FOOT : -1.0, to = inner ? CEILING + 0.05 : HIGH - 0.02, { cols, rows } = lines(from, to, fine, fine ? 40 : detail ? 20 : 12, fine ? inner ? 0.62 : 0.85 : detail ? 2.6 : 10), nu = cols.length - 1, nv = rows.length - 1, sheet = m.sheet;
  const angle = (i: number, h: number): number => { const c = cols[i]; if (!c.crack) return c.a; const k = crackAt(h); return k.a + c.crack * max(0.004, k.half) / MID; };
  const gone = (i: number, j: number): boolean => { const a = (cols[i].a + cols[i + 1].a) / 2, h = (rows[j] + rows[j + 1]) / 2; return fine && (cols[i].crack === -1 && cols[i + 1].crack === 1 && h > CRACK.low && h < CRACK.high || [DOOR, ...WINDOWS].some((o) => inside(o, a, h))); };
  m.sheet = inner ? BLOCKWORK + WITHIN : BLOCKWORK; m.age = inner ? 0.62 : 0.8;
  for (let i = 0; i < nu; i += 6) {
    // (A few columns at a time: that is as much as fits into one step.)
    const many = min(6, nu - i);
    y.patch(CLAY, many, nv, (p, j) => {
      const h = rows[j], a = angle(i + p, h), r = inner ? INNER : outer(h), d = out(a), near = abs(aside(a, CRACK.a)) * MID;
      if (inner) return { p: [d[0] * r, h, d[2] * r], n: [-d[0], 0, -d[2]], u: a * INNER, v: h, worn: 0.72 - 0.46 * smooth(1.7, 0.1, near) - 0.34 * smooth(1.0, FOOT, h) - 0.18 * smooth(6.5, 8.4, h) + 0.22 * noise(a * 2.2, h * 0.4, 811) };
      const lean = unit([d[0], 0.06 + 0.3 * smooth(0.9, 0.2, h), d[2]]);
      return { p: [d[0] * r, h, d[2] * r], n: lean, u: a * 6.4, v: h, shade: y.day(d[0] * r, h, d[2] * r, lean) };
    }, (p, j) => gone(i + p, j));
    yield;
  }
  m.sheet = sheet;
}

/** The thickness of the wall in every opening and in the crack, and the larger stones round them. */
export function* reveals(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2;
  for (const [n, o] of [DOOR, ...WINDOWS].entries()) {
    const line = outline(o, fine), at = (across: number, h: number, r: number): Spot => round(o.a + across / MID, r, h), e: Spot = [cos(o.a), 0, sin(o.a)];
    if (!fine) {
      // From afar an opening is only dark.
      m.sheet = BLOCKWORK + WITHIN; m.age = 0.5; const c = y.put(CLAY, ...at(0, (o.low + o.high) / 2, outer(3) + 0.05), out(o.a), 0, 0, WHOLE, 0.05), ring = line.map(([x, h]) => y.put(CLAY, ...at(x, h, outer(h) + 0.04), out(o.a), 0, 0, WHOLE, 0.05)); for (let k = 0; k < ring.length; k++) m.face(c, ring[k], ring[(k + 1) % ring.length]);
      continue;
    }
    m.sheet = BLOCKWORK + WITHIN; m.age = 0.7;
    // (Its sill as well: that closes the ring. Before the door there is a step in its place.)
    const all = [...line, line[0]], many = all.length - 1; let along = 0; const run = all.map((q, k) => k ? along += hypot(q[0] - all[k - 1][0], q[1] - all[k - 1][1]) : 0);
    y.patch(CLAY, many, 3, (i, j) => { const [x, h, nx, ny] = all[i], r = INNER + (outer(h) - INNER) * j / 3, sill = i === many; return { p: at(x, h, r), n: sill ? UP : [e[0] * nx, ny, e[2] * nx], u: run[i], v: 0.2 + r, worn: 0.35 * (1 - j / 3) }; }, (i) => i === many - 1);
    if (n) y.quad(CLAY, at(-o.half, o.low, INNER - 0.06), at(o.half, o.low, INNER - 0.06), at(o.half, o.low - 0.03, outer(o.low) + 0.08), at(-o.half, o.low - 0.03, outer(o.low) + 0.08), UP, 2 * o.half, 0.3, n, 0.05);
    // What the corner over an arch would leave open, outside and inside.
    if (o.arch) for (const inner of [true, false]) for (const side of [-1, 1]) {
      m.sheet = inner ? BLOCKWORK + WITHIN : BLOCKWORK;
      const top = o.high - o.half, r = (h: number): number => inner ? INNER : outer(h), d = out(o.a, inner ? -1 : 1), put = (x: number, h: number): number => y.put(CLAY, ...at(x, h, r(h)), d, (o.a + x / MID) * (inner ? INNER : 6.4), h, WHOLE, 1, inner ? 0.6 : 0), corner = put(side * o.half, o.high), arc = [0, 0.25, 0.5, 0.75, 1].map((t) => put(side * cos(t * PI / 2) * o.half, top + sin(t * PI / 2) * o.half));
      for (let k = 0; k < 4; k++) m.face(corner, arc[k], arc[k + 1]);
    }
    // Dressed stones round it, a little proud of the wall.
    m.sheet = BLOCKWORK; m.age = 0.6; const wide = n ? 0.20 : 0.34, proud = n ? 0.05 : 0.09;
    for (const [k0, k1] of n ? [[0, line.length - 1]] : [[0, line.length - 1]]) y.patch(CLAY, k1 - k0, 3, (i, j) => { const [x, h, nx, ny] = line[k0 + i], w = j < 2 ? 0 : wide, over = j === 0 || j === 3 ? -0.05 : proud, p: [number, number] = [x - nx * w, h - ny * w], nn: Spot = j === 0 || j === 3 ? [e[0] * nx * (j ? -1 : 1), ny * (j ? -1 : 1), e[2] * nx * (j ? -1 : 1)] : out(o.a); return { p: at(p[0], p[1], outer(p[1]) + over), n: nn, u: n * 7 + 0.07 + (k0 + i) * 0.31, v: 0.12 + w, shade: 0.85 }; });
    m.sheet = 0; m.age = 0.35; if (n) y.board([at(-o.half - 0.26, 0, outer(o.low) + 0.05)[0], o.low - 0.09, at(-o.half - 0.26, 0, outer(o.low) + 0.05)[2]], [at(o.half + 0.26, 0, outer(o.low) + 0.05)[0], o.low - 0.09, at(o.half + 0.26, 0, outer(o.low) + 0.05)[2]], UP, 0.24, 0.13, 0.3, 0);
    yield;
  }
  if (!fine) return;
  // The crack: broken stone on either side.
  m.sheet = BLOCKWORK + WITHIN; m.age = 0.9;
  const { rows } = lines(FOOT, CEILING, true, 40, 0.5), hs = rows.filter((h) => h >= CRACK.low && h <= CRACK.high);
  for (const side of [-1, 1]) y.patch(CLAY, hs.length - 1, 4, (i, j) => { const h = hs[i], c = crackAt(h), a = c.a + side * (max(0.004, c.half) + (j > 0 && j < 4 ? 0.05 * (rand2(i, j, 812) - 0.6) : 0)) / MID, r = INNER + (outer(h) - INNER) * j / 4, d = cos(a), s = sin(a); return { p: round(a, r, h), n: [-side * d, 0, -side * s], u: i * 0.37 + side, v: j * 0.33 + 0.1 }; });
  yield;
}

/** The ledge of stone under the dome, and the low wall that carries it. */
export function* crown(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, many = fine ? 48 : detail ? 24 : 12, way = GALLERY.half / DRUM, form = fine ? [[outer(9), 8.62], [6.55, 8.72], [6.68, 8.86], [6.68, 9.06], [CORNICE, 9.14], [CORNICE, RING]] : [[outer(9), 8.7], [6.66, 8.95], [CORNICE, 9.1], [CORNICE, RING]];
  const turnedAt = (k: number): number => { const a = GALLERY.door + way + (TAU - 2 * way) * k / many; return a; };
  m.sheet = BLOCKWORK; m.age = 0.75;
  y.patch(CLAY, many, form.length - 1, (i, j) => { const a = turnedAt(i), [r, h] = form[j], [r0, h0] = form[max(0, j - 1)], [r1, h1] = form[min(form.length - 1, j + 1)], d = out(a), dr = r1 - r0, dh = h1 - h0, l = hypot(dr, dh) || 1; return { p: [d[0] * r, h, d[2] * r], n: [d[0] * dh / l, -dr / l, d[2] * dh / l], u: a * 6.4, v: h, shade: 0.95 }; });
  yield;
  m.sheet = BLOCKWORK + WITHIN; m.age = 0.5;
  y.patch(CLAY, many, fine ? 2 : 1, (i, j) => { const a = turnedAt(i), h = HIGH + (RING - HIGH) * j / (fine ? 2 : 1), d = out(a); return { p: [d[0] * DRUM, h, d[2] * DRUM], n: [-d[0], 0, -d[2]], u: a * DRUM, v: h, worn: 0.55 }; });
  // Its top, on which the ring runs.
  y.patch(CLAY, many, 1, (i, j) => { const a = turnedAt(i), r = j ? CORNICE : DRUM; return { p: round(a, r, RING), n: UP, u: a * 6, v: r }; });
  yield;
  if (!fine) return;
  for (const side of [-1, 1]) { const a = GALLERY.door + side * way, n: Spot = [-side * cos(a), 0, -side * sin(a)]; y.patch(CLAY, 1, 2, (i, j) => ({ p: round(a, i ? CORNICE : DRUM, HIGH - 0.05 + (RING - HIGH + 0.05) * j / 2), n, u: i * 0.5 + 0.1, v: j * 0.55 })); }
  y.patch(CLAY, 1, 1, (i, j) => ({ p: round(GALLERY.door + (i ? way : -way), j ? CORNICE + 0.02 : DRUM - 0.02, HIGH), n: UP, u: i * 1.2, v: j * 0.35 + 0.02 }));
  yield;
}

/** The floor of the room: flags, and brass laid into them: the paths of two moons, and the points of the sky. */
export function* flags(y: WorkSlip): Generator<void> {
  const { m, detail } = y;
  if (detail < 2) return;
  m.sheet = BLOCKWORK + WITHIN; m.age = 0.55;
  y.patch(CLAY, 36, 7, (i, j) => { const p = round(i / 36 * TAU, max(0.01, j / 7 * (INNER + 0.05)), FOOT); return { p, n: UP, u: p[0] + 40, v: p[2] * 0.62 + 40 }; }); yield;
  y.patch(CLAY, 1, 2, (i, j) => { const p = round(DOOR.a + (i ? 1 : -1) * DOOR.half / MID, INNER + (outer(0) + 0.25 - INNER) * j / 2, FOOT - 0.004); return { p, n: UP, u: p[0] + 40, v: p[2] * 0.62 + 40 }; });
  y.patch(CLAY, 2, 1, (i, j) => ({ p: round(DOOR.a + (i - 1) * DOOR.half * 1.25 / MID, outer(0) + 0.25, j ? FOOT - 0.004 : -0.1), n: out(DOOR.a), u: i, v: j * 0.15 + 0.1 }));
  yield;
  const from = m.points; m.sheet = WITHIN; m.age = 0.30;
  const inlay = (c: readonly [number, number], r: number, wide: number, many: number): void => y.patch(HARD, many, 1, (i, j) => { const a = i / many * TAU, q = r + (j - 0.5) * wide; return { p: [c[0] + sin(a) * q, FOOT + 0.004, c[1] - cos(a) * q], n: UP, u: 0, v: 0, worn: 0.6 }; });
  inlay([0, 0], 3.35, 0.05, 44); inlay([0.42, 0.3], 2.45, 0.03, 32); inlay([-0.35, -0.28], 1.95, 0.03, 28); yield;
  for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, long = k % 6 ? 0.16 : 0.75, w = k % 6 ? 0.012 : 0.03, d = out(a), e: Spot = [cos(a), 0, sin(a)], c = (r: number, s: number): Spot => [d[0] * r + e[0] * s, FOOT + 0.004, d[2] * r + e[2] * s]; y.quad(HARD, c(3.35 - long, -w * (k % 6 ? 1 : 0.1)), c(3.35 - long, w * (k % 6 ? 1 : 0.1)), c(3.35, w), c(3.35, -w), UP, 0, 0); }
  y.metal(from, BRASS); yield;
}

/** The leaf of the door, thrown back against the wall inside, and the iron that holds it. */
export function* leaf(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  const a0 = DOOR.a - DOOR.half / MID, hinge = round(a0, INNER - 0.05), way = unit([round(a0 - 0.30, INNER - 0.24)[0] - hinge[0], 0, round(a0 - 0.30, INNER - 0.24)[2] - hinge[2]]), n: Spot = unit([-hinge[0], 0, -hinge[2]]), at = (u: number, h: number, off = 0): Spot => [hinge[0] + way[0] * u + n[0] * off, FOOT + 0.02 + h - 0.02 * u, hinge[2] + way[2] * u + n[2] * off];
  m.sheet = WITHIN; 
  for (let k = 0; k < 5; k++) { const u = 0.03 + (k + 0.5) * 0.325, top = 1.72 + sqrt(max(0, 0.81 ** 2 - (u - 0.83) ** 2)) * 0.86; m.age = 0.30 + 0.25 * rand2(k, 1, 813); y.board(at(u, 0), at(u, top), n, 0.318, 0.06, rand2(k, 2, 813), 0); }
  m.age = 0.45; for (const h of [0.28, 1.05, 1.72]) y.board(at(0.05, h, 0.05), at(1.60, h, 0.05), n, 0.15, 0.045, h * 0.4, 0);
  const from = m.points; m.age = 0.7; for (const h of [0.28, 1.72]) y.beam(HARD, [at(-0.03, h, 0.08), at(0.7, h, 0.08), at(1.15, h, 0.08)], () => n, (k) => [0.075, 0.06, 0.02][k], 0.012); y.hoop(HARD, at(1.42, 1.08, 0.10), way, UP, 0.075, 0.016, 0.016, 12); y.metal(from, STEEL); yield;
}

/** The stair: every step one stone, let into the wall at one end; its rail stands at the other. */
export function* stair(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  const { steps, from, to } = STAIR, each = (to - from) / steps, rise = (HIGH - FOOT) / steps, r0 = STAIR.in - 0.04, r1 = INNER + 0.05;
  for (let k = 0; k < steps; k++) {
    const a0 = from + k * each - 0.010, a1 = from + (k + 1) * each, top = FOOT + (k + 0.5) * rise + 0.03 + 0.008 * (rand2(k, 1, 814) - 0.5), low = top - 0.20, d = rand2(k, 2, 814), wear = 0.018, mid = (a0 + a1) / 2, u = floor(d * 60) * 1.37 + 0.2, v = 0.40 * floor(d * 23) + 0.02;
    m.sheet = BLOCKWORK + WITHIN; m.age = 0.3 + 0.5 * d;
    const p = (a: number, r: number, h: number): Spot => round(a, r, h), front = out(a0 - PI / 2), back = out(mid + PI);
    // (Hollow from feet in the middle.)
    y.patch(CLAY, 1, 2, (i, j) => { const r = r0 + (r1 - r0) * j / 2; return { p: p(i ? a1 : a0, r, top - (j === 1 ? wear : 0)), n: UP, u: u + r * 0.2, v: v + i * 0.30 }; });
    y.patch(CLAY, 1, 1, (i, j) => ({ p: p(a0, i ? r1 : r0, j ? top : low + 0.02), n: front, u: u + i * 0.25, v: v + j * 0.2 }));
    y.patch(CLAY, 1, 1, (i, j) => ({ p: p(i ? a1 : a0, r0, j ? top : low + (i ? rise : 0)), n: back, u: u + i * 0.2, v: v + 0.05 + j * 0.2 }));
    y.patch(CLAY, 1, 1, (i, j) => ({ p: p(i ? a1 : a0, j ? r1 : r0, low + (i ? rise : 0)), n: [0, -1, 0], u: u + 0.1 * j, v: v + 0.02 + i * 0.3 }));
    if (k % 3 === 2) yield;
  }
  // Iron posts with a wooden rail; near the top two of them have been bent, and one is gone.
  const post = (a: number): Spot => round(a, STAIR.in + 0.03), n = 24, rail: Spot[] = [];
  let first = m.points; m.sheet = WITHIN; m.age = 0.6;
  for (let k = 0; k <= n; k++) { const a = from + (to - from) * (k + 0.25) / (n + 0.5), h = stairAt(a), [x, , z] = post(a), bent = k === 19 ? 0.16 : k === 20 ? 0.10 : 0, d = out(a, -bent); rail.push([x + d[0], h + 0.96 - bent * 0.5, z + d[2]]); if (k === 18) continue; y.round(HARD, [[x, h - 0.04, z], [x + d[0] * 0.4, h + 0.5, z + d[2] * 0.4], [x + d[0], h + 0.95 - bent * 0.5, z + d[2]]], (q) => k % 6 === 0 ? [0.032, 0.024, 0.032][q] : 0.014, 5); }
  y.metal(first, STEEL); yield;
  m.age = 0.22; y.beam(WOOD, rail, () => UP, 0.065, 0.05); yield;
  // Up on the platform a rail goes round the opening.
  first = m.points; m.age = 0.6; const top = HIGH, ends: Spot[] = [round(OPEN, DRUM - 0.35, top), round(OPEN, STAIR.in - 0.08, top)]; for (let a = OPEN + 0.24; a < STAIR.to - deg(6); a += 0.24) ends.push(round(a, STAIR.in - 0.08, top));
  for (const [x, h, z] of ends) y.round(HARD, [[x, h - 0.02, z], [x, h + 0.97, z]], () => 0.018, 5); for (const f of [0.5]) y.beam(HARD, ends.map(([x, h, z]): Spot => [x, h + f, z]), () => UP, 0.012, 0.03); y.metal(first, STEEL);
  m.age = 0.25; y.beam(WOOD, ends.map(([x, h, z]): Spot => [x, h + 0.98, z]), () => UP, 0.065, 0.05); yield;
}

/** The planks of the platform with the beams under them. */
export function* platform(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2;
  if (!detail) return;
  const wide = fine ? 0.30 : 1.2, many = Math.ceil(DRUM / wide), low = CEILING + 0.06;
  /** Where exactly it ends between two spots, one with a floor and one without. */
  const ends = (x: number, on: number, off: number): number => { for (let k = 0; k < 7; k++) { const z = (on + off) / 2; if (hypot(x, z) < DRUM && !hollow(x, z, 0.03)) on = z; else off = z; } return on; };
  const runs = (x: number, r: number, holds: (x: number, z: number) => boolean): [number, number][] => { const l: [number, number][] = [], end = sqrt(max(0, r * r - x * x)); let begin = NaN; for (let z = -end; z <= end + 1e-6; z += 0.1) { const is = holds(x, z); if (is && begin !== begin) begin = z; if ((!is || z + 0.1 > end) && begin === begin) { if (z - begin > 0.3) l.push([begin, z]); begin = NaN; } } return l; };
  for (let q = -many; q <= many; q++) {
    const x = q * wide, dice = (c: number): number => rand2(q + 40, c, 815);
    for (const [a, b] of runs(abs(x) > DRUM ? 99 : x, DRUM - 0.02, (px, pz) => !hollow(px, pz, 0.04))) for (const under of fine ? [false, true] : [false]) {
      const n = max(1, Math.round((b - a) / (fine ? 1.15 : 4))), u = dice(2) * 9, v = grain(dice(3)), gap = 0.006, tip = 0.006 * (dice(4) - 0.5);
      m.sheet = WITHIN; m.age = under ? 0.15 + 0.2 * dice(1) : 0.30 + 0.35 * dice(1);
      y.patch(WOOD, 1, n, (i, j) => { const px = max(-DRUM + 0.01, min(DRUM - 0.01, x + (i - 0.5) * (wide - 2 * gap))), z = j === 0 ? ends(px, a + 0.45, a - 0.35) : j === n ? ends(px, b - 0.45, b + 0.35) : a + (b - a) * j / n; return { p: [px, under ? low : HIGH + tip * (i - 0.5) * 2, z], n: under ? [0, -1, 0] : UP, u: z + u, v: v + 0.208 * i }; });
    }
    if (q % 4 === 0) yield;
  }
  if (!fine) return;
  m.age = 0.2;
  for (let k = -4; k <= 4; k++) { const z = k * 1.22; for (const [a, b] of runs(abs(z) > INNER ? 99 : z, INNER + 0.1, (pz, px) => !hollow(px, pz, 0.08))) { const n = max(2, Math.round((b - a) / 1.3)); y.beam(WOOD, Array.from({ length: n + 1 }, (_, i): Spot => [a + (b - a) * i / n, low - 0.13, z]), () => UP, 0.20, 0.26, [true, true, false], undefined, k * 2.3); } yield; }
  for (const x of [-1.25, 1.25]) { const e = sqrt(INNER ** 2 - x * x); y.beam(WOOD, [-1, -0.5, 0, 0.5, 1].map((t): Spot => [x, low - 0.40, t * e]), () => UP, 0.26, 0.30, [true, true, true], undefined, x); }
  // The edge round the opening.
  const arc: Spot[] = []; for (let k = 0; k <= 14; k++) arc.push(round(OPEN + (STAIR.to - OPEN) * k / 14, STAIR.in - 0.05, HIGH - 0.17));
  y.beam(WOOD, arc, (k) => [-arc[k][0], 0, -arc[k][2]], 0.36, 0.07); y.board(round(OPEN - 0.012, STAIR.in - 0.05, HIGH - 0.17), round(OPEN - 0.012, DRUM, HIGH - 0.17), [cos(OPEN), 0, sin(OPEN)], 0.36, 0.06, 0.4); yield;
}

/** The gallery over the crater: slabs of stone on brackets, an iron rail. At its far end the rail has gone down with a piece of the slab. */
export function* gallery(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, { from, to, out: r1 } = GALLERY, r0 = CORNICE - 0.12, many = fine ? 22 : 8, top = HIGH - 0.05;
  const edge = (a: number): number => r1 - (fine ? 0.55 * smooth(to - 0.13, to, a) * (0.4 + rand2(floor(a * 23), 1, 816)) : 0), at = (i: number): number => from + (to - from) * i / many;
  m.sheet = BLOCKWORK; m.age = 0.7;
  y.patch(CLAY, many, 2, (i, j) => { const a = at(i), r = r0 + (edge(a) - r0) * j / 2; return { p: round(a, r, top), n: UP, u: a * 7.2, v: r * 0.62 + 0.1, shade: 0.9 }; });
  y.patch(CLAY, many, 1, (i, j) => { const a = at(i); return { p: round(a, edge(a), top - j * 0.24), n: out(a), u: a * 7.2, v: 0.05 + j * 0.24 }; });
  y.patch(CLAY, many, 1, (i, j) => { const a = at(i); return { p: round(a, j ? edge(a) : outer(9) - 0.05, top - 0.24), n: [0, -1, 0], u: a * 7.2, v: 0.05 + j * 1.1, shade: 0.7 }; });
  for (const a of [from, to]) y.patch(CLAY, 1, 1, (i, j) => ({ p: round(a, i ? edge(a) : r0, top - 0.24 * j), n: [cos(a) * (a === from ? -1 : 1), 0, sin(a) * (a === from ? -1 : 1)], u: i, v: j * 0.24 + 0.05 }));
  yield;
  if (!detail) return;
  const brackets = fine ? 9 : 5;
  for (let k = 0; k < brackets; k++) {
    const a = from + 0.10 + (to - from - 0.22) * k / (brackets - 1), e: Spot = [cos(a), 0, sin(a)], w = 0.17, form = [[outer(7.3) - 0.05, 7.20], [outer(7.6) + 0.26, 7.52], [outer(8) + 0.78, 8.06], [r1 - 0.22, 8.52], [r1 - 0.18, top - 0.23]] as const, c = (s: number, j: number): Spot => { const [r, h] = form[j], p = round(a, r, h); return [p[0] + e[0] * w * s, h, p[2] + e[2] * w * s]; }, inn = (s: number, j: number): Spot => { const p = round(a, outer(form[j][1]) - 0.05, form[j][1]); return [p[0] + e[0] * w * s, form[j][1], p[2] + e[2] * w * s]; };
    y.patch(CLAY, 1, 4, (i, j) => { const q = form[min(4, j + 1)], o = form[max(0, j - 1)], n = out(a), dr = q[0] - o[0], dh = q[1] - o[1], l = hypot(dr, dh); return { p: c(i ? 1 : -1, j), n: [n[0] * dh / l, -dr / l, n[2] * dh / l], u: k * 3.1 + i * 0.3, v: 0.1 + form[j][1], shade: 0.75 }; });
    if (fine) for (const s of [-1, 1]) y.patch(CLAY, 1, 4, (i, j) => ({ p: i ? c(s, j) : inn(s, j), n: [e[0] * s, 0, e[2] * s], u: k * 3.1 + i * 0.6, v: form[j][1], shade: 0.8 }));
    if (k % 3 === 2) yield;
  }
  const first = m.points, end = to - 0.20, n = fine ? 18 : 7, r = r1 - 0.12, line = (h: number): Spot[] => Array.from({ length: n + 1 }, (_, k): Spot => { const a = from + 0.03 + (end - from) * k / n, sag = k === n ? 0.22 : k === n - 1 ? 0.05 : 0; return round(a + sag * 0.2, r + sag, h - sag * 1.6); });
  m.sheet = 0; m.age = 0.55;
  for (let k = 0; k <= n; k++) { const a = from + 0.03 + (end - from) * k / n, p = round(a, r, top), q = line(top + 1.0)[k]; y.round(HARD, fine ? [[p[0], top - 0.02, p[2]], [p[0], top + 0.5, p[2]], q] : [[p[0], top, p[2]], q], () => k % 3 ? 0.013 : 0.026, fine ? 5 : 3); }
  for (const h of [0.45, 1.0]) y.beam(HARD, line(top + h), () => UP, h > 0.9 ? 0.055 : 0.02, h > 0.9 ? 0.022 : 0.03);
  y.metal(first, STEEL); void DARK; yield;
}
