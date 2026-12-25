// Puts a place together: first plainly, then in full.
import type { Place } from "../../world/places";
import { LAYOUTS } from "../../world/couriers";
import { frame } from "../craft/frame";
import { AFAR, FULL } from "../craft/solid";
import { WIND } from "../../world/dunes";
import { rand2 } from "../../world/noise";
import { litter } from "./litter";
import { BIRD, HARD, MIRROR, WHOLE, type Mould, type Parts } from "./mould";
import { piecesOf } from "./poses";
import { puppetOf } from "./puppet";
import { SHEETS } from "./sheets";
import { rag } from "./things";
import { lay, lieFrame } from "./wreck";

/** Those of which no wing stands up. */
const WITHOUT = ["back"];
/** What one sees from afar, at the highest place there is: a plate of bright metal on a wire, and where no sail stands a rag that streams with the wind (`blow`: where to, as a heading in the own space). */
function signs(m: Mould, from: number, blow: number | null): void {
  const { at, index } = m;
  let top = -1, high = -1e9;
  for (let i = from; i < m.corners; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2];
    if ((m.how[a * 4] & 15) !== HARD || at[a * 3 + 1] <= high || m.on[a * 4 + 2] < 0.2) continue;
    // (Not on a wire, which nobody can see from here.)
    const x = at[b * 3] - at[a * 3], y = at[b * 3 + 1] - at[a * 3 + 1], z = at[b * 3 + 2] - at[a * 3 + 2], u = at[c * 3] - at[a * 3], v = at[c * 3 + 1] - at[a * 3 + 1], w = at[c * 3 + 2] - at[a * 3 + 2], l = Math.max(Math.hypot(x, y, z), Math.hypot(u, v, w));
    if (Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / l > 0.02) { high = at[a * 3 + 1]; top = a; }
  }
  if (top < 0) return;
  const put = (x: number, y: number): number => { const k = m.put({ x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: WHOLE, sway: 0, shade: 1, worn: 0 }, MIRROR, [x, y, WHOLE, 2]); m.at.copyWithin(k * 3, top * 3, top * 3 + 3); m.at[k * 3 + 1] -= 0.34; return k; };
  const rim = [[-0.07, -0.10], [0.05, -0.12], [0.09, 0.02], [0.03, 0.11], [-0.08, 0.09]].map(([x, y]) => put(x, y));
  for (let k = 1; k < rim.length - 1; k++) m.tri(rim[0], rim[k], rim[k + 1]);
  if (blow === null) return;
  const [x, y, z] = m.own(top), sheet = m.sheet;
  m.sheet = 0;
  rag(m, [x, y + 0.02, z], [x, y - 0.34, z], [Math.sin(blow), -0.24, -Math.cos(blow)], 1.9, 0.27);
  m.sheet = sheet;
}
/** Those that circle over it: small bodies, which the graphics card moves. */
export function flock(m: Mould, seed: number): void {
  const many = 5 + Math.floor(seed * 4);
  // Seen from above, nose along -z: a trunk with its tail, and two joints to each wing.
  const shape = [[0, 0.34], [0.07, 0.1], [0.05, -0.22], [0.11, -0.46], [0, -0.42]], wing = [[0.05, 0.12, -0.12], [0.42, 0.20, -0.08], [0.80, 0.10, -0.08], [1.12, -0.12, -0.16]];
  for (let n = 0; n < many; n++) {
    const dice = rand2(n, 1, Math.floor(seed * 999)), put = (x: number, z: number): number => m.put({ x, y: m.ground(0, 0) + 0.001 * n, z, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: WHOLE, sway: 0, shade: 1, worn: 0 }, BIRD, [dice, 16 + 26 * rand2(n, 2, 5), 26 + 34 * rand2(n, 3, 5), 0.85 + 0.35 * rand2(n, 4, 5)]);
    for (const e of [1, -1]) {
      const a = shape.map(([x, z]) => put(e * x, -z));
      for (let k = 1; k < a.length - 1; k++) m.tri(a[0], a[k], a[k + 1]);
      const w = wing.map(([x, f, b]) => [put(e * x, -f), put(e * x, -b)]);
      for (let k = 0; k < w.length - 1; k++) { m.tri(w[k][0], w[k + 1][0], w[k][1]); m.tri(w[k][1], w[k + 1][0], w[k + 1][1]); }
    }
  }
}

/** In small steps. */
export function* raise(m: Mould, p: Place): Generator<void, Parts> {
  let plain = 0, full = 0;
  const pieces = piecesOf(LAYOUTS[p.layout].name, p.seed, p.age), seat = frame(), doll = puppetOf(p.craft);
  yield;
  for (const detail of [AFAR, FULL]) {
    m.sheet = SHEETS.indexOf(p.craft); m.age = p.age; m.fine = detail === FULL; const from = m.corners;
    for (const piece of pieces) { lieFrame(piece.lie, m, seat); yield* lay(m, doll, p.craft, piece, detail, p.seed, seat); }
    yield; signs(m, from, WITHOUT.includes(LAYOUTS[p.layout].name) ? (p.mirror ? -1 : 1) * (Math.atan2(WIND.x, -WIND.z) - p.turn) : null);
    m.sheet = 0; yield* litter(m, LAYOUTS[p.layout].name, p.seed); yield;
    // (The birds lie between the two forms, so that they go along with either.)
    if (detail === AFAR) { plain = m.corners; m.body = m.points; flock(m, p.seed); full = m.corners; }
  }
  return { near: [plain, m.corners], far: [0, full], birds: [plain, full], cast: [0, plain] };
}
