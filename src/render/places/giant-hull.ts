// The hull of the giant: its plates from outside and from within, the frames that carry them and still stand where the
// plates are gone, the beams along it, and the windows.
import { BAY, BOW, facing, frameAt, FRAMES, PANE, ROW, ROWS, section, skinAt, STERN, within, clamp } from "../../world/giant-form";
import { noise, rand2 } from "../../world/noise";
import type { Berth, Spot } from "./giant-berth";
import { HARD, PANE as GLASS, PLATE, WITHIN, WOOD } from "./mould";

/** The first and the last bay of each half. */
const bays = (stern: boolean): [number, number] => stern ? [Math.floor((STERN - 4 - frameAt(0)) / BAY), FRAMES - 1] : [-2, Math.ceil((BOW + 4 - frameAt(0)) / BAY)];
const sAt = (k: number): number => clamp(frameAt(k), 0.05, 121.7);
const over = (a: number): number => Math.min(a, 2 * Math.PI - a);

/** The plates, each a patch of its own a finger over the next. `inner`: what one sees of them from indoors. */
export function* shell(y: Berth, inner: boolean): Generator<void> {
  const { m, h, form, detail } = y, [k0, k1] = bays(h.stern), sub = detail === 2 ? 2 : 1, across = detail ? 1 : 2, n = sub + 1, dice = (k: number, j: number, c: number): number => rand2(k * 17 + j, c, 520 + Math.floor(form.seed * 97));
  for (let k = k0; k < k1; k += across) {
    for (let j = 0; j < ROWS; j++) {
      const up = over((j + 0.5) * ROW);
      if (form.gone(k, j) || (inner && (sAt(k) < 4 || sAt(k) > 108 || !h.stern && up > 2.3 && sAt(k) < BOW - 5))) continue;
      const ids: number[] = [], lefts: number[] = [], tilt = dice(k, j, 1) * 0.035, high: number[] = [];
      for (let q = 0; q <= sub; q++) for (let p = 0; p <= sub; p++) {
        // (Where it is torn it has broken off in large pieces.)
        const s = sAt(k + p / sub * across), a = (j + q / sub) * ROW, left = y.tear(s, a) - 0.9 * Math.max(0, noise(s * 0.9 + form.seed * 31, a * 2.3, 521)), [px, py] = skinAt(s, a, inner ? 0.06 : -tilt * (p / sub)), f = facing(s, a), e = inner ? -1 : 1;
        lefts.push(left); high.push(y.above(px, py, s));
        // Dark above, bone below, and between them what is left of a red band.
        m.sheet = inner ? WITHIN + (up > 1.95 || up < 1.18 ? 2 : 3) : up < 1.18 ? 0 : up < 1.57 ? 1 : up < 1.96 ? 0 : 2;
        m.age = 0.35 + 0.5 * dice(k, j, 3);
        ids.push(y.put(PLATE, px, py, s, [f[1] * e, f[2] * e, f[0] * e], s, j + q / sub, left, inner ? 1 : y.day(px, py, s, [f[1], f[2], f[0]])));
      }
      if (Math.max(...high) < -0.3 || Math.max(...lefts) < -0.2) { m.points -= n * n; continue; }
      for (let q = 0; q < sub; q++) for (let p = 0; p < sub; p++) { const o = q * n + p; m.face(ids[o], ids[o + 1], ids[o + n]); m.face(ids[o + 1], ids[o + n + 1], ids[o + n]); }
      if (j % 2) yield;
    }
  }
  m.sheet = 0;
}

/** Every frame that still stands: bent wood as thick as a man, dark with age. */
export function* frames(y: Berth): Generator<void> {
  const { m, h, form, detail } = y, [k0, k1] = bays(h.stern), step = detail === 2 ? ROW / 2 : detail ? ROW : ROW * 2, N = Math.round(2 * Math.PI / step), room = 0.44;
  m.sheet = WITHIN;
  for (let k = Math.max(0, k0); k <= k1; k++) {
    const s = sAt(k);
    if (s < 7 || s > 118) continue;
    m.age = 0.45 + 0.4 * rand2(k, 3, 522);
    let run: Spot[] = [], ups: Spot[] = [];
    const small = section(s).wide < 4 ? 0.7 : 1, close = (): void => {
      if (run.length > 1) { const path = run, up = ups, torn = (q: number): number => detail === 2 && s > BOW - 3 && s < STERN + 3 ? Math.min(q, path.length - 1 - q) * 0.45 - 0.02 : 9; y.beam(WOOD, path, (q) => up[q], 0.26 * small, room * small, [true, true, detail === 2], torn, k * 1.7); }
      run = []; ups = [];
    };
    for (let q = 0; q <= N; q++) {
      const a = q * step, w = a > Math.PI ? a - 2 * Math.PI : a, [px, py] = skinAt(s, a, 0.09 + room * small / 2), f = facing(s, a);
      // (Under the deck of the bow nobody sees them, nor deep in the sand.)
      if (!form.frame(k, w) || (!h.stern && over(a) > 2.12 && s < BOW - 4) || y.above(px, py, s) < -0.7) { close(); continue; }
      run.push([px, py, s]); ups.push([f[1], f[2], 0]);
    }
    close();
    yield;
  }
}

/** The beams along the hull: the ridge, which stands out over the plates, the keel, and the stringers between the frames. */
export function* beams(y: Berth): Generator<void> {
  const { m, h, form, detail } = y, [k0, k1] = bays(h.stern);
  m.sheet = WITHIN; m.age = 0.3;
  const along = (a: number, deep: number, wide: number, high: number, from: number, to: number, faces: readonly [boolean, boolean, boolean], torn = false): void => {
    let path: Spot[] = [], u0 = 0;
    const f = (s: number): Spot => { const n = facing(s, a); return [n[1], n[2], 0]; };
    const close = (): void => { if (path.length > 1) { const p = path; y.beam(WOOD, p, (k) => f(p[k][2]), wide, high, faces, torn ? (k) => Math.min(9, (h.stern ? p[k][2] - from : to - p[k][2]) - 0.05) : undefined, u0 += 3.1); } path = []; };
    for (let k = Math.max(0, k0 - 1); k <= k1 + 1; k += detail ? 1 : 3) {
      const s = clamp(frameAt(k), from, to), [px, py] = skinAt(s, a, deep);
      if (y.above(px, py, s) < -0.8 || (path.length && path[path.length - 1][2] >= s)) { if (path.length > 1 || s >= to) close(); continue; }
      path.push([px, py, s]);
      if (s >= to) break;
    }
    close();
  };
  const tip = h.stern ? STERN - 2.6 : BOW + 3.4;
  along(0, 0.02, 0.62, 0.95, h.stern ? tip : 5, h.stern ? 119 : tip, [true, true, true], true);
  m.age = 0.6;
  yield;
  along(Math.PI, 0.05, 0.55, 0.8, h.stern ? STERN + 0.8 : 4, h.stern ? 119 : BOW + 0.6, [detail === 2, true, true], true);
  yield;
  if (!detail) return;
  for (let j = 1; j < ROWS; j++) {
    const a = j * ROW;
    if (j === 8 || (!h.stern && over(a) > 2.0) || (detail === 1 && j % 2)) continue;
    // They hold on for a while where the plates are gone, and end somewhere in the open.
    const e = form.torn(a > Math.PI ? a - 2 * Math.PI : a, h.stern) + (h.stern ? -1 : 1) * 2.2 * rand2(j, 5, 523), doors = h.stern ? [frameAt(30) + 0.1, frameAt(32) - 0.1, 0, 2] : [frameAt(11) + 0.1, frameAt(13) - 0.1, 3, 6], cut = j > doors[2] && j < doors[3], from = h.stern ? e : 9, to = h.stern ? 112 : e;
    if (cut) { along(a, 0.15, 0.15, 0.20, from, doors[0], [true, true, false]); along(a, 0.15, 0.15, 0.20, doors[1], to, [true, true, false]); } else along(a, 0.15, 0.15, 0.20, from, to, [true, true, false], detail === 2);
    if (j % 2) yield;
  }
}

/** The round windows, each in its ring of bronze. From outside they flash, from indoors the day glows in their dirt. */
export function* windows(y: Berth): Generator<void> {
  const { m, h, form, detail } = y, N = detail === 2 ? 14 : 8;
  for (const p of form.panes) {
    const s = frameAt(p.k) + BAY / 2;
    if (s > (BOW + STERN) / 2 !== h.stern) continue;
    const { a } = within(s, p.side * 9, PANE.y), f = facing(s, a), [mx, my] = skinAt(s, a), up: Spot = [-f[2] * p.side, f[1] * p.side, 0];
    if (y.above(mx, my, s) < 0.1 || form.gone(p.k, Math.floor((a < 0 ? a + 2 * Math.PI : a) / ROW)) || y.tear(s, a < 0 ? a + 2 * Math.PI : a) < 0.5) continue;
    const ring = (deep: number, r: number, q: number): Spot => { const t = q / N * 2 * Math.PI, c = Math.cos(t) * r, e = Math.sin(t) * r; return [mx - f[1] * deep + up[0] * e, my - f[2] * deep + up[1] * e, s + c]; };
    if (detail === 2) for (const [r0, d0, r1, d1, side] of [[PANE.r + 0.12, -0.05, PANE.r - 0.01, -0.07, 1], [PANE.r + 0.13, 0.02, PANE.r + 0.12, -0.05, 1], [PANE.r + 0.11, 0.07, PANE.r + 0.10, 0.17, -1], [PANE.r + 0.10, 0.17, PANE.r - 0.01, 0.16, -1], [PANE.r - 0.01, 0.10, PANE.r - 0.01, 0.16, 0]] as const) {
      m.sheet = side > 0 ? 0 : WITHIN; m.age = 0.14; const ids: number[] = [];
      for (let q = 0; q <= N; q++) for (const [r, d] of [[r0, d0], [r1, d1]]) { const t = q / N * 2 * Math.PI, w = ring(d, r, q), n: Spot = side ? [f[1] * side, f[2] * side, 0] : [-up[0] * Math.sin(t), -up[1] * Math.sin(t), -Math.cos(t)]; ids.push(y.put(HARD, ...w, n, 0.125 + 0.02 * Math.cos(t), 0.625 + 0.02 * Math.sin(t), 9, 1, 0.4)); }
      for (let q = 0; q < N; q++) { m.face(ids[q * 2], ids[q * 2 + 1], ids[q * 2 + 2]); m.face(ids[q * 2 + 2], ids[q * 2 + 1], ids[q * 2 + 3]); }
    }
    for (const e of detail === 2 ? [1, -1] : [1]) {
      // (Given by its middle: the graphics card spreads it out.)
      m.sheet = e > 0 ? 0 : WITHIN; const ids: number[] = [];
      for (let q = 0; q < 8; q++) { const t = (q + 0.5) / 8 * 2 * Math.PI, k = y.put(GLASS, mx - f[1] * (e > 0 ? -0.03 : 0.12), my - f[2] * (e > 0 ? -0.03 : 0.12), s, [f[1] * e, f[2] * e, f[0] * e], 0, 0, 9, 1, p.broken ? 1 : 0); m.on.set([Math.cos(t) * PANE.r, Math.sin(t) * PANE.r, p.k, 9], k * 4); ids.push(k); }
      for (let q = 1; q < 7; q++) m.face(ids[0], ids[q], ids[q + 1]);
    }
    yield;
  }
  m.sheet = 0;
}
