// The landing table of a village on stilts: a round floor of boards laid in sixteen fields, on two rings of posts, with
// the marks one aims for painted on it. As wide and as high as the tables of rock.
import { CORNERS, TABLE_POSTS, UNDER, WIDE, type P3 } from "../../world/stilts";
import { BOARD, type Kit, mix, RAW_BOARD, TABLE_BOARD, TAU, WOOD } from "./kit";
import { post, beam } from "./timber";

const PART = TAU / CORNERS, HALF = Math.tan(PART / 2), DEEP = WIDE * Math.cos(PART / 2);

/** Its floor, and the beams that lie right under that. */
export function* deck(k: Kit, far: number): Generator<void> {
  const at = (r: number, a: number, y: number): P3 => [Math.cos(a) * r, y, far + Math.sin(a) * r];
  for (let n = 0; n < CORNERS; n++) {
    // In each field the boards lie across the way out from the middle.
    const m = (n + 0.5) * PART, c = Math.cos(m), s = Math.sin(m), put = (t: number, r: number): [number, number] => [c * r - s * t, s * r + c * t];
    k.use(BOARD, TABLE_BOARD);
    // (Seen from above, what runs to the right while the other runs up is the way against the clock, then the way in.)
    k.sheet(4, 10, (u, v, p) => { const r = DEEP * (1 - v) + 0.02, t = (0.5 - u) * 2 * HALF * r, [x, z] = put(t, r); p.x = x; p.z = far + z; p.y = 0; p.a = t; p.b = r; p.c = x; p.d = z; p.open = 1; });
    k.use(BOARD, RAW_BOARD);
    k.sheet(2, 3, (u, v, p) => { const r = DEEP * v + 0.02, t = (0.5 - u) * 2 * HALF * r, [x, z] = put(t, r); p.x = x; p.z = far + z; p.y = -0.10; p.a = t; p.b = r; p.open = 0.5; });
    // What it lies on: a beam under every seam, and one round its rim.
    const a = n * PART; k.use(WOOD, 0); beam(k, at(3, a, -0.32), at(WIDE - 0.1, a, -0.32), 0.15, 0.20);
    k.use(WOOD, 0); beam(k, at(WIDE + 0.06, a, -0.19), at(WIDE + 0.06, a + PART, -0.19), 0.11, 0.20);
    k.use(WOOD, 0); beam(k, at(32.1, a, -0.70), at(32.1, a + PART, -0.70), 0.14, 0.17);
    if (n % 4 === 3) yield;
  }
  for (const [r, n, off] of [[21.4, 16, 0.5], [11, 8, 0]] as const) for (let i = 0; i < n; i++) { k.use(WOOD, 0); beam(k, at(r, (i + off) / n * TAU, -0.68), at(r, (i + 1 + off) / n * TAU, -0.68), 0.13, 0.16); }
}
export function* landing(k: Kit, far: number, grown: number, left: boolean): Generator<void> {
  yield* deck(k, far);
  for (const [n, q] of TABLE_POSTS.entries()) { post(k, { ...q, z: q.z + far, hz: q.hz + far }, grown, 6); if (n % 11 === 10) yield; }
  yield;
  // Crossed braces all round, in three storeys.
  const along = (n: number, y: number): P3 => { const q = TABLE_POSTS[n % CORNERS], t = (y - q.y) / (q.top - q.y); return [mix(q.x, q.hx, t), y, far + mix(q.z, q.hz, t)]; }, tiers = [UNDER + 3.2, UNDER + 10.2, UNDER + 17.4, -2.2];
  for (let n = 0; n < CORNERS; n++) for (let t = 0; t < 4; t++) {
    if (t === 0 && n % 4 === 3) yield;
    if (left && k.shake() < 0.25) continue;
    k.use(WOOD, 0); k.pole([along(n, tiers[t]), along(n + 1, tiers[t] + 0.2)], 0.11, 4);
    if (t < 3) for (const e of [0, 1]) { if ((n + t + e) % 3 === 0) continue; k.use(WOOD, 0); k.pole([along(n + e, tiers[t] + 0.2), along(n + 1 - e, tiers[t + 1] - 0.2)], 0.085, 3); }
  }
}
