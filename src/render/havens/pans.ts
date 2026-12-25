// What lies on the salt below a village and hangs under its floors: white cones as they are raked together, flat boats,
// nets, and sacks on ropes.
import { UNDER, type Boat, type Cone } from "../../world/stilts";
import { BOARD, CLOTH, CRUST, type Kit, LINEN, mix, SACK, TAU, WOOD } from "./kit";
import type { P3 } from "./pieces";
import { beam } from "./timber";

/** A cone of salt, as steep as it can lie; on one side somebody has already taken some away. */
export function cone(k: Kit, c: Cone, strict: boolean): void {
  const big = c.r > 4, nu = big ? 16 : k.fine > 0 ? 8 : 6, nv = big ? 6 : 3, turn = k.shake() * TAU, bitten = strict ? 0 : 0.28 * k.shake();
  k.use(CRUST, 0);
  k.sheet(nu, nv, (u, v, p) => {
    // (Its foot runs out softly, its tip is round.)
    const a = -u * TAU, lump = strict ? 0 : 0.07 * k.uneven(Math.cos(a) * 3 + c.x, Math.sin(a) * 3 + c.z + v * 3, 1, 78), side = v > 0.1 && v < 0.9 ? bitten * Math.max(0, Math.cos(a - turn)) : 0;
    const out = c.r * (v < 0.01 ? 1.16 : 1 - v * 0.985) * (1 + lump - side);
    p.x = c.x + Math.cos(a) * out; p.z = c.z + Math.sin(a) * out; p.y = UNDER + (v < 0.01 ? 0 : c.high * (v < 0.99 ? v : 0.95)); p.a = a * c.r; p.b = v * c.r; p.open = 0.75 + 0.25 * v;
  }, true);
  // A rake or a shovel that somebody has left in it.
  if (!strict && k.chance(0.2)) { const a = k.roll() * TAU, x = c.x + Math.cos(a) * c.r * 0.5, z = c.z + Math.sin(a) * c.r * 0.5, y = UNDER + c.high * 0.45; k.use(WOOD, 0); k.pole([[x, y - 0.1, z], [x + Math.cos(a) * 0.7, y + 1.7, z + Math.sin(a) * 0.7]], 0.035, 3); }
}

/** A flat boat with a pointed bow, for water that hardly reaches to one's ankles. */
export function boat(k: Kit, b: Boat, sail: readonly number[] | null): void {
  const c = Math.cos(b.turn), s = Math.sin(b.turn), L = b.long / 2, W = b.long * 0.135, H = 0.52, flip = b.over ? -1 : 1, base = b.y + (b.over ? H + 0.10 : 0) + (b.hung === null ? Math.abs(Math.sin(b.roll)) * W : 0); // (nothing of it may reach below the salt: that would show in the mirror)
  /** Across (-1 to 1), up, along (-1 stern to 1 bow). */
  const at = (a: number, u: number, l: number): [number, number, number] => { const x = a * W, y = u * flip + Math.sin(b.roll) * x + 0.10 * l * l * flip, z = l * L; return [b.x + c * x + s * z, base + y, b.z - s * x + c * z]; };
  const wide = (l: number): number => l > 0.2 ? Math.sqrt(Math.max(0, 1 - ((l - 0.2) / 0.82) ** 2)) : 1 - 0.18 * ((l - 0.2) / 1.2) ** 2;
  k.use(BOARD, b.dye);
  k.sheet(5, 7, (u, v, p) => { const l = (0.5 - v) * 2, i = Math.round(u * 5), w = wide(l) + 0.03, [a, y] = [[-1, H], [-0.92, 0.2], [-0.72, 0], [0.72, 0], [0.92, 0.2], [1, H]][i], q = at(a * w * flip, y + (i === 0 || i === 5 ? 0.12 * l * l : 0), l); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = l * L; p.b = i * 0.35; p.open = 0.75; });
  for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([-1, -0.5, 0.1, 0.6, 1].map((l) => at(e * (wide(l) + 0.04), H + 0.12 * l * l, l)), 0.045, 3); }
  k.use(WOOD, 0); beam(k, at(-1, H * 0.6, -0.99), at(1, H * 0.6, -0.99), 0.04, 0.26);
  if (!b.over) for (const l of [-0.45, 0.2]) { k.use(WOOD, 0); beam(k, at(-wide(l), H * 0.72, l), at(wide(l), H * 0.72, l), 0.13, 0.025); }
  // Some have a short mast, its sail tied up.
  if (sail && b.hung === null && !b.over) {
    const foot = at(0, 0, 0.25), top = at(0, b.long * 0.72, 0.18); k.use(WOOD, 0); k.pole([foot, top], [0.06, 0.03], 4);
    const boom: [P3, P3] = [at(0, 1.1, 0.22), at(0, 1.35, -0.75)]; k.use(WOOD, 0); k.pole(boom, 0.035, 3); k.use(SACK, k.pick(sail)); k.pole([at(0, 1.2, 0.2), at(0.1, 1.42, -0.1), at(0, 1.36, -0.4), at(0, 1.47, -0.7)], [0.07, 0.14, 0.12, 0.05], 5);
    k.use(WOOD, 0); k.rope([top, at(0, 1.35, -0.75)], 0.018);
  } else if (b.hung === null && !b.over && k.chance(0.5)) { const p = at(0.3, 0.45, -0.7), q = at(0.5, 0.75, 1.15); k.use(WOOD, 0); k.pole([p, q], 0.03, 3); }
  if (b.hung !== null) for (const l of [-0.7, 0.7]) { const up = at(0, b.hung - base, l * 0.92); k.use(WOOD, 0); k.rope([at(-wide(l), H, l), [up[0], mix(b.y, b.hung, 0.55), up[2]], up], 0.03); k.rope([at(wide(l), H, l), [up[0], mix(b.y, b.hung, 0.55), up[2]]], 0.03); }
}

/** What is waiting to be fetched: slabs of salt on a few boards, with a rope round them; or sacks, one on the other. */
export function goods(k: Kit, x: number, y: number, z: number, turn: number, dye: number): void {
  const c = Math.cos(turn), s = Math.sin(turn), at = (a: number, b: number): [number, number] => [x + c * a + s * b, z - s * a + c * b];
  if (k.chance(0.55)) {
    k.use(BOARD, 9); { const [px, pz] = at(0, 0); k.box(px, y + 0.05, pz, 0.95, 0.05, 0.6, turn); }
    const rows = 2 + Math.floor(k.roll() * 2);
    for (let r = 0; r < rows; r++) for (let i = 0; i < (r === rows - 1 ? 1 : 2); i++) { k.use(CRUST, 0); const [px, pz] = at((i - 0.5) * 0.88 * (r === rows - 1 ? 0 : 1) + (k.shake() - 0.5) * 0.08, (k.shake() - 0.5) * 0.06); k.box(px, y + 0.22 + r * 0.25, pz, 0.42, 0.118, 0.5, turn + (k.shake() - 0.5) * 0.09); }
  } else for (const [a, b, u] of [[-0.45, 0, 0], [0.4, 0.1, 0], [-0.02, 0.05, 0.42]] as const) { const [px, pz] = at(a, b); k.use(SACK, k.chance(0.7) ? LINEN : dye); k.turned(px, y + u - 0.02, pz, [[0.34, 0], [0.43, 0.18], [0.36, 0.42], [0.05, 0.5]], 6, 0.8, 0.72, turn + (k.shake() - 0.5)); }
}
/** A barrel for rain, which hardly ever comes. */
export function barrel(k: Kit, x: number, y: number, z: number): void {
  const r = k.between(0.3, 0.38); k.use(BOARD, 9); const n = 8, first = k.points;
  k.turned(x, y - 0.02, z, [[r * 0.86, 0], [r, 0.42], [r * 0.86, 0.86], [r * 0.7, 0.8], [0.02, 0.8]], n, 0.85);
  // (Its staves stand upright.)
  for (let i = first; i < k.points; i++) { const o = i * 4, a = k.on[o]; k.on[o] = k.on[o + 1]; k.on[o + 1] = a; k.on[o + 2] = 0; }
}

/** A net between two places, hanging down: one sees through it. */
export function net(k: Kit, a: P3, b: P3, long: number, nu = 5, nv = 4): void {
  const wide = Math.hypot(b[0] - a[0], b[2] - a[2]), phase = k.roll();
  k.torn = 2; k.use(CLOTH, LINEN);
  k.sheet(nu, nv, (u, v, p) => { const w = 1 - v, side = 4 * u * (1 - u); p.x = mix(a[0], b[0], u); p.z = mix(a[2], b[2], u); p.y = mix(a[1], b[1], u) - 0.10 * wide * side - w * long * (0.82 + 0.18 * Math.sin(u * 5 + phase * 9)); p.a = u * wide * (1 + 0.1 * w); p.b = v * long; p.c = 0.24 * w * (0.4 + side); p.d = phase; p.open = 0.9; });
  k.torn = 0; k.use(WOOD, 0); k.rope(k.hang(a, b, 0.10 * wide, 5), 0.03, 0.02);
}
/** Something in a sack on a rope, below a floor. */
export function bundle(k: Kit, x: number, y: number, z: number, down: number, dye: number): void {
  k.use(WOOD, 0); k.rope([[x, y, z], [x, y - down, z]], 0.028, 0.08); k.use(SACK, dye); const r = k.between(0.3, 0.5); k.turned(x, y - down - r * 2.1, z, [[r * 0.3, 0], [r, r * 0.6], [r * 0.95, r * 1.3], [r * 0.25, r * 2.1]], 6, 0.8);
}
