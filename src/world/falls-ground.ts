// Where one can walk behind the falling water, on what, and how dark it is there: worked out once for every quarter of a metre, as in
// the caves (cave-ground.ts). Only that here the ledge lies high over the pool, and nobody steps off it.
import { smooth, type Form } from "./cave-form";
import { CELL, distance, edge, fill, HALF, HEAD, KNEE, NEAREST, ROOM, SIDE, soften, spread, spreadUnder, between, type Ground } from "./cave-ground";
import { lighten } from "./cave-light";
import { SANDY, sandAt } from "./falls-form";
import { late, rest } from "./steps";

/** One step up or down that one can take from one point to the next (m). */
const RISE = 0.36;

/** `tread`: what one stands on. (`on` is only what lies on the rock or before it, sand and the bank: the stone is cut down to that.) */
export interface FallsGround extends Ground { readonly tread: Float32Array }
/** In small steps. `low`: the ground before the wall and as if there were none, over the height of the ledge. `bulk`: what stands about (x, z, how wide). */
export function* explore(form: Form, low: (x: number, z: number) => number, seed: number, bulk: readonly (readonly [number, number, number])[]): Generator<void, FallsGround> {
  const n = SIDE * SIDE, at = (i: number): number => i * CELL - HALF, net = (): Float32Array => new Float32Array(n), dune = net(), on = net(), lies = net(), floor = net().fill(NaN), depth = net(), dark = net(), shut = new Uint8Array(n);
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
    const o = j * SIDE + i, x = at(i), z = at(j); let l = dune[o] = low(x, z);
    if (late()) yield* rest();
    const sand = z > SANDY - 1.4 ? sandAt(x, z, seed) : -9;
    if (z > SANDY - 1.4) { floor[o] = sand; l = dune[o] = Math.min(l, sand - 0.2); }
    // From the height of a hip down to what bears: rock, sand or the bank.
    let y = Math.max(l, 0) + 1.25, d = form.rock(x, y, z);
    lies[o] = Math.max(l, sand);
    if (d <= 0) { on[o] = z > SANDY - 1.4 ? sand : Math.max(l, 0); shut[o] = 1; continue; }
    while (d > 0.012 && y > l) { y -= Math.max(0.02, d * 0.75); d = form.rock(x, y, z); }
    on[o] = Math.max(y, l, sand);
  }
  const light = yield* lighten(form, (x, z) => z > SANDY ? 0 : between(dune, x, z));

  // How far it is in from the open.
  const hollow = new Uint8Array(n), open = new Uint8Array(n), inside = net().fill(NaN);
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { if ((i & 7) === 7 && late()) yield* rest(); const o = j * SIDE + i, x = at(i), z = at(j), roof = light.covered(x, z); if (!roof) open[o] = 1; hollow[o] = !shut[o] && form.rock(x, on[o] + 1.1, z) > 0 ? 1 : 0; if (roof && hollow[o]) inside[o] = 1; }
  const reach = net().fill(1e6); reach[0] = 0;
  yield* spread(reach, (k) => open[k] > 0);
  for (let k = 0; k < n; k++) depth[k] = reach[k] < 1e6 ? 0 : 1e6;
  yield* spread(depth, (k) => hollow[k] > 0);
  yield;
  yield* spreadUnder(depth);

  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
    const o = j * SIDE + i, x = at(i), z = at(j);
    if (late()) yield* rest();
    if (shut[o]) continue;
    if (bulk.some(([bx, bz, r]) => Math.hypot(bx - x, bz - z) < r)) { shut[o] = 1; continue; }
    for (let b = KNEE; b < HEAD; ) { const d = form.rock(x, on[o] + b, z); if (d < CELL / 2) { shut[o] = 1; break; } b += Math.max(0.12, d * 0.6); }
  }
  // Beside a drop nobody stands, neither over it nor under it.
  const drop = shut.slice();
  for (let j = 1; j < SIDE - 1; j++) { for (let i = 1; i < SIDE - 1; i++) { const o = j * SIDE + i; if (!shut[o] && [1, -1, SIDE, -SIDE].some((e) => !shut[o + e] && on[o + e] > on[o] + RISE)) drop[o] = 1; } if (late()) yield* rest(); }
  const far = yield* distance(drop), wide = net().fill(1e6), can = new Uint8Array(n);
  wide[0] = 0; yield* spread(wide, (k) => far[k] >= ROOM);
  for (let k = 0; k < n; k++) can[k] = wide[k] < 1e6 ? 1 : 0;
  yield;
  const out = yield* edge(can);
  for (let k = 0; k < n; k++) out[k] -= ROOM - NEAREST;
  yield* soften(out);

  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
    const o = j * SIDE + i;
    if (inside[o] !== inside[o]) continue;
    if (late()) yield* rest();
    const seen = shut[o] ? -1 : light.seen(at(i), on[o] + 1.6, at(j));
    dark[o] = seen < 0 ? -1 : smooth(0, 1, (Math.log(0.60) - Math.log(Math.max(1e-4, seen))) / (Math.log(0.60) - Math.log(0.008)));
  }
  yield* fill(dark, inside);
  for (let k = 0; k < 6; k++) yield* soften(dark);
  return { out, on: lies, tread: on, floor, depth, dark, light };
}
