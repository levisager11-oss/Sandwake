// The great hollow in the cliff in which a town stands: how it is cut into rock that somebody else draws (see portal.ts), its ceiling
// black with the smoke of centuries, its two floors, round towers, and the round rooms under the yard, into which one climbs by a ladder.
import { archAt, ceilingAt, rearAt, type Hanging, type Tower } from "../../world/hanging";
import { type Kit, mix, PALE, PAVED_RED, BOARD, RED, REDDISH, ROCK, ROOM, smooth, TAU, WOOD } from "./kit";
import { ring, shell, wall } from "./masonry";
import { ladder } from "./pieces";

export function* hollow(k: Kit, v: Hanging, sooty: number): Generator<void> {
  const o = v.hollow!, { lie } = v, mid = (o.x0 + o.x1) / 2, half = (o.x1 - o.x0) / 2, nu = 40;
  // (Closer together towards its ends, where the arch comes down.)
  const across = (u: number): number => mid + half * Math.sin((u - 0.5) * Math.PI) * 0.998, lip = (x: number, y: number): number => lie.face(1, x, y);
  // The hole: on the face of the cliff, a little before it, and right on it at the rim.
  k.hole(nu, 10, (u, w, p) => { const x = across(u), top = archAt(o, x), y = o.y - 0.5 + (top + 0.5) * w, rim = Math.min(top * (1 - w), (half - Math.abs(x - mid)) * 0.7, 6); p.x = x; p.y = y; p.z = lip(x, y) + 0.12 + 0.16 * Math.max(0, rim); });
  yield;
  // The ceiling from its lip to the back, and down to the floor.
  const rows = 12;
  k.use(ROCK, RED, 0.5);
  k.sheet(nu, rows, (u, w, p) => {
    const x = across(1 - u), top = archAt(o, x), zl = lip(x, o.y + top), zr = rearAt(o, lie, x), j = Math.round(w * rows), t = Math.min(1, j / 8), back = j > 8 ? (j - 8) / 4 : 0, z = mix(zl, zr, t) + 0.35, y = ceilingAt(o, lie, x, z - 0.35), bump = 0.7 * k.uneven(x, z * 0.9, 5.5, 92) + 0.35 * k.uneven(x, z, 2.1, 93), low = o.y + o.step - 0.6;
    p.x = x; p.y = back ? mix(y, Math.min(y, low), back) : y + bump * smooth(0, 0.15, t); p.z = z + (back ? 0.9 * Math.sin(back * 2.4) + bump * 0.6 * (1 - back) : 0);
    p.a = 9; p.b = 3; p.c = sooty * (smooth(0.05, 0.35, t) * (1 - 0.75 * back)) * (0.75 + 0.5 * k.uneven(x, z, 9, 94)); p.d = 0; p.open = mix(0.85, 0.20, smooth(0, 0.75, t)) * (1 - 0.35 * back);
  });
  yield;
  // Its lower floor, the wall that holds the upper one, and that.
  const step = (x: number): number => Math.max(rearAt(o, lie, x) + 0.2, lip(x, o.y) - o.back), n = 26;
  k.use(BOARD, PAVED_RED); k.sheet(n, 3, (u, w, p) => { const x = across(u); p.x = x; p.z = mix(lip(x, o.y) + 0.9, step(x), w); p.y = o.y + 0.02; p.a = x; p.b = p.z; p.c = 60; p.open = mix(0.9, 0.5, w); });
  k.use(PALE, REDDISH); k.sheet(n, 1, (u, w, p) => { const x = across(u); p.x = x; p.z = step(x); p.y = o.y + o.step * w; p.a = x; p.b = p.y; p.c = 0.35 * (1 - w); p.d = 0.05; p.open = 0.5; });
  k.use(BOARD, PAVED_RED); k.sheet(n, 2, (u, w, p) => { const x = across(u); p.x = x; p.z = mix(step(x), rearAt(o, lie, x) - 0.5, w); p.y = o.y + o.step; p.a = x; p.b = p.z; p.c = 60; p.open = mix(0.5, 0.25, w); });
  yield;
  // In front the floor has been walled up from the slope, so that it ends in a line.
  for (let i = 0; i < 16; i++) { const a = across(0.03 + 0.94 * i / 16), b = across(0.03 + 0.94 * (i + 1) / 16), za = lip(a, o.y) + 0.95, zb = lip(b, o.y) + 0.95; wall(k, a, za, b, zb, Math.min(lie.ground(a, za), lie.ground(b, zb)) - 1, o.y + 0.32, { lime: 0.05, foot: 0.5, top: 0.3, dye: REDDISH }, a); if (i % 5 === 4) yield; }
  { const N = 16; k.use(PALE, REDDISH); k.sheet(N, 1, (u, w, p) => { const x = across(0.03 + 0.94 * u); p.x = x; p.y = o.y + 0.32; p.z = lip(x, o.y) + 0.95 - 0.5 * w; p.a = x; p.b = w * 0.5; p.c = 0; p.d = 0.1; p.open = 1; }); }
}
/** Four floors of stone, a little narrower at the top, with openings no wider than a head; and the great one at the foot. */
export function keep(k: Kit, t: Tower, lit: number): void {
  const l = { lime: 0.18 + 0.3 * k.shake(), foot: 0.5, top: 0.25, dye: REDDISH }; shell(k, t.x, t.z, t.y - 0.2, t.y + t.high, t.r, t.r * 0.86, 0, 0, l); ring(k, t.x, t.z, t.y + t.high, [[t.r * 0.86, 0], [t.r * 0.70, 0], [t.r * 0.70, -0.5]], 0, 0, l); ring(k, t.x, t.z, t.y + t.high - 0.45, [[t.r * 0.72, 0], [0.02, 0]], 0, 0, l);
  for (let y = 1.1, n = 0; y < t.high - 1.4; y += k.between(2.1, 2.7), n++) {
    const a = k.between(-0.8, 0.8), r = t.r * (1 - 0.14 * y / t.high) + 0.03, w = n ? 0.24 : 0.36, h = n ? 0.6 : 1.1, s = Math.sin(a), c = Math.cos(a), glow = k.chance(lit) ? 0.8 : 0.05 * Math.sign(lit); k.use(ROOM, 0); const q = k.points;
    for (const [u, up] of [[-w, 0], [w, 0], [w, h], [-w, h]]) k.point(t.x + s * r + c * u, t.y + y + up, t.z + c * r - s * u, s, 0, c, u, up + 0.6, 0.9, 1.9, glow); k.quad(q, q + 1, q + 2, q + 3);
    if (glow > 0.3) k.lamp(t.x + s * (r + 0.5), t.y + y + h / 2, t.z + c * (r + 0.5), 0.5, 3.2, 0.5);
  }
}
/** A round room sunk into the yard: its roof is the yard, and out of the hole in that sticks a ladder. Some have lost their roof. */
export function pit(k: Kit, x: number, y: number, z: number, r: number, open: boolean): void {
  ring(k, x, z, y, [[r + 0.42, 0], [r + 0.40, 0.42], [r, 0.42], [r, open ? -0.01 : 0.2]], 0, 0, { lime: 0.08, foot: 0.4, top: 0, dye: REDDISH });
  k.use(ROOM, 0); if (open) { const n = 14, f = k.points; k.point(x, y + 0.05, z, 0, 0, 1, 0, 0.1, 9, 2.6, 0); for (let i = 0; i <= n; i++) { const a = -i / n * TAU; k.point(x + Math.cos(a) * r, y + 0.05, z + Math.sin(a) * r, 0, 0, 1, 0, 0.1, 9, 2.6, 0); } for (let i = 0; i < n; i++) k.corner(f, f + 1 + i, f + 2 + i); }
  else ring(k, x, z, y + 0.2, [[r, 0], [0.02, 0.06]], 0, 0, { lime: 0.2, foot: 0, top: 0, dye: REDDISH });
  k.use(WOOD, 0); ladder(k, [x, y + 0.1, z + 0.3], [x + 0.2, y + 2.2, z - 0.35], 0.5);
}
