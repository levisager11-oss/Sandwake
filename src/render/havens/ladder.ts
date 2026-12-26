// The way up to a haven for somebody on foot (where it is and how it runs stands in world/ladders.ts): a rope ladder over the rim of a table
// of rock, two rails of iron with rungs, a steep stair of planks, or a basket at the end of a rope. Each looks as if those who live there
// had made it from what they have. Beside its foot stands a pole with a rag and a lamp, and from its head hangs a long strip of cloth, so that one
// finds it from afar, also by night.
import { WIND } from "../../world/dunes";
import { PIERS, SLAB } from "../../world/forge";
import { footing, type Ladder, type Spot } from "../../world/ladders";
import { reach } from "../../world/rocks";
import type { Pad } from "../../world/stilts";
import { BOARD, CLOTH, INDIGO, IRON, type Kit, LINEN, MADDER, mix, OCHRE, RAW, REED, ROCK, SACK, TAU, WOOD } from "./kit";
import { lantern, type P3 } from "./pieces";
import type { Site } from "./site";
import { beam, crust, floor, Frame, railing, steps } from "./timber";

/** From the ladder's own space (to the right as one looks up to the table, up from its top, out from its middle) into the haven's. */
type At = (u: number, y: number, r: number) => P3;
/** Half the width of a ladder, and how far apart its rungs are, of rope and of iron (m). */
const HALF = 0.25, RUNGS = [0.36, 0.31] as const;

export function* ladder(k: Kit, s: Site, l: Ladder): Generator<void> {
  const f = new Frame(0, s.deck, s.far, Math.PI / 2 - (l.way - s.face)), at: At = (u, y, r) => f.at(u, y, r), { temper, land } = s.haven, left = temper === "left";
  if (l.kind === "rope") yield* rope(k, s, l, at, left);
  else if (l.kind === "iron") yield* iron(k, s, l, at);
  else if (l.kind === "stair") yield* stair(k, s, l, f, at, left);
  else yield* basket(k, s, l, f, at);
  // (What stands out against black stone, against red, and against all the rest. Even the cold havens, which fly nothing but grey, have this one red mark.)
  const dye = land === "black" ? OCHRE : land === "canyon" ? INDIGO : MADDER, side = -Math.sign(l.sign[0]) || 1, tall = s.haven.table.top - l.y, last = l.rests[l.rests.length - 1];
  if (last) strip(k, at, last.at[0] + Math.sign(last.at[0]) * last.hu * 0.1, 0.9, last.at[2] + last.hr + 0.10, 10, dye);
  else if (l.kind === "basket") strip(k, at, 0.85, 1.75, l.line[0][1] - 1.1, 12, dye); else strip(k, at, side * 1.25, 0.05, l.line[0][1] + 0.02, Math.min(13, tall * 0.45), dye);
  sign(k, s, at, l.sign, dye);
}

/** A long strip of cloth that hangs down from a stick: where its upper edge is, and how long it is. */
function strip(k: Kit, at: At, u: number, y: number, r: number, long: number, dye: number): void {
  const W = 0.62, ph = k.roll(); k.use(WOOD, 0); k.pole([at(u - W - 0.09, y + 0.02, r), at(u + W + 0.09, y - 0.01, r)], 0.03, 4);
  for (const e of [-1, 1]) { k.use(WOOD, 0); k.rope([at(u + e * W, y, r), at(u + e * W * 0.7, y + 0.34, r - 0.5)], 0.012); }
  k.use(CLOTH, dye);
  k.sheet(4, 10, (a, v, p) => {
    // (Narrower towards its end, and cut there like the tail of a swallow.)
    const w = 1 - v, x = (a - 0.5) * 2 * W * (1 - 0.35 * w), down = w * long * (w > 0.9 ? 1 - 0.10 * Math.abs(a - 0.5) * 2 + 0.05 : 1), q = at(u + x + 0.05 * Math.sin(w * 7 + ph * 9), y - down, r + 0.06 * Math.sin(a * 6 + ph * 20) * (0.3 + w));
    p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = a * W * 2; p.b = v * long; p.c = 0.95 * w * (0.35 + 0.65 * w); p.d = ph; p.open = 0.95;
  });
}

/** A strip of cloth, tied at one end: it streams out with the wind. Its place, how long and how wide it is. */
function rag(k: Kit, s: Site, [x, y, z]: P3, long: number, wide: number, dye: number): void {
  const c = Math.cos(s.face), q = Math.sin(s.face), wx = c * WIND.x + q * WIND.z, wz = c * WIND.z - q * WIND.x, phase = k.roll();
  k.use(CLOTH, dye);
  k.sheet(7, 4, (u, v, p) => {
    // (Gathered at the knot, and the wind has eaten its end: a long tatter here, a short one there.)
    const w = wide * mix(0.35, 1, Math.min(1, u * 3)) * (1 - 0.25 * u), out = u * long * (1 - u * [0.34, 0, 0.26, 0.08, 0.42][(Math.round(v * 4) + Math.floor(phase * 5)) % 5]);
    p.x = x + wx * out + wz * 0.10 * Math.sin(u * 5 + phase * 9); p.z = z + wz * out - wx * 0.10 * Math.sin(u * 5 + phase * 9); p.y = y + (v - 0.5) * w - 0.34 * long * u * u + 0.05 * Math.sin(u * 8 + phase * 20);
    p.a = u * long; p.b = v * wide; p.c = 0.55 * u; p.d = phase; p.open = 1;
  });
}
/** A pole that somebody has rammed into the ground, not quite upright: a rag at its top, and a lamp on a hook. */
function sign(k: Kit, s: Site, at: At, [u, y, r]: Spot, dye: number): void {
  const lean = (k.roll() - 0.5) * 0.36, tip = at(u + lean, y + 4.5, r + 0.12), arm = Math.sign(u) || 1;
  k.use(WOOD, 0); k.pole([at(u, y - 0.5, r), at(u + lean * 0.4, y + 2.1, r + 0.05), tip], [0.066, 0.055, 0.036], 5);
  // (Its arm points to the ladder, and is stayed.)
  const from = at(u + lean * 0.62, y + 2.62, r + 0.07), hook = at(u + lean * 0.62 - arm * 0.52, y + 2.74, r + 0.07);
  k.use(IRON, 0); k.pole([from, hook], 0.017, 4); k.pole([at(u + lean * 0.55, y + 2.3, r + 0.06), at(u + lean * 0.62 - arm * 0.3, y + 2.68, r + 0.07)], 0.012, 3); k.pole([hook, [hook[0], hook[1] - 0.16, hook[2]]], 0.008, 3);
  lantern(k, hook[0], hook[1] - 0.36, hook[2], 1.0, 6, 1.25);
  // (On stilts, by the sea and in the black land the ground round the table is lit anyway, see soft.ts.)
  if (!s.bare || s.hanging) k.lamps[k.lamps.length - 1].ground = (x, z) => footing(s.haven, ...s.world(x, z)) - s.y;
  rag(k, s, [tip[0], tip[1] - 0.18, tip[2]], 2.1, 0.60, dye); rag(k, s, [tip[0], tip[1] - 0.48, tip[2]], 1.25, 0.28, dye);
  // Stones that keep it upright.
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + k.roll(), q = 0.13 + 0.10 * k.roll(); stone(k, at(u + Math.cos(a) * (0.16 + q * 0.6), y - 0.03, r + Math.sin(a) * (0.16 + q * 0.6)), q); }
}
/** A stone as it lies about. */
function stone(k: Kit, [x, y, z]: P3, size: number): void { k.use(ROCK, RAW); k.turned(x, y - size * 0.25, z, [[size * 0.75, 0], [size, size * 0.4], [size * 0.86, size * 0.85], [size * 0.45, size * 1.08], [0.01, size * 1.1]], 6, 0.9, 0.78, k.roll() * 3); }

/** Where on the line one is at a height. */
const outAt = (l: Ladder, y: number): number => { const { line } = l; for (let i = 1; i < line.length; i++) if (y >= line[i][0]) { const [y0, r0] = line[i - 1], [y1, r1] = line[i]; return mix(r0, r1, Math.min(1, (y0 - y) / Math.max(1e-3, y0 - y1))); } return line[line.length - 1][1]; };
/** As far out as the top of a table of rock is level there. */
const brink = (s: Site, l: Ladder): number => s.bare ? 33.6 : reach(s.haven.table, l.way, 0.992);

function* rope(k: Kit, s: Site, l: Ladder, at: At, left: boolean): Generator<void> {
  const low = l.line[l.line.length - 1][0], r0 = l.line[0][1], edge = brink(s, l) - 0.12, back = edge - 1.75, ph = k.roll() * 9;
  // It does not hang as if it had been drawn: it sways a little to the side, and turns.
  const side = (y: number): number => 0.07 * Math.sin(y * 0.31 + ph) * Math.min(1, -y * 0.2), turn = (y: number): number => 0.16 * Math.sin(y * 0.19 + ph * 2) * Math.min(1, Math.min(-y, y - low) * 0.25);
  const on = (e: number, y: number): P3 => at(side(y) + e * HALF * Math.cos(turn(y)), y, outAt(l, y) + 0.03 * Math.sin(y * 0.9 + ph) + e * HALF * Math.sin(turn(y)));
  // Two stakes in the rock with a bar between them; the ropes are wound round that, and run over a log on the rim.
  for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([at(e * 0.42, -0.3, back + 0.05), at(e * 0.45, 1.0, back - 0.16)], [0.085, 0.07], 6, 0, true); }
  k.use(WOOD, 0); k.pole([at(-0.66, 0.70, back - 0.10), at(0.66, 0.74, back - 0.10)], 0.055, 5, 0, true); k.use(WOOD, 0); k.pole([at(-0.78, 0.10, edge), at(0.74, 0.12, edge + 0.03)], [0.11, 0.095], 7, 0, true);
  for (const e of [-1, 1]) {
    k.use(SACK, LINEN); k.pole([at(e * 0.25 - 0.07, 0.72, back - 0.10), at(e * 0.25 + 0.07, 0.725, back - 0.10)], 0.088, 6);
    k.use(WOOD, 0); const path: P3[] = [at(e * 0.25, 0.80, back - 0.05), at(e * 0.25, 0.23, edge), at(e * HALF, 0.02, r0 - 0.06)];
    for (let y = -0.4; y > low; y -= 1.1) path.push(on(e, y)); path.push(on(e, low + 0.02));
    k.rope(path, 0.029);
  }
  yield;
  for (let y = -0.32, i = 0; y > low + 0.12; y -= RUNGS[0], i++) {
    const q = left ? k.shake() : 1; if (i % 24 === 23) yield; if (q < 0.07) continue;
    // (Where nobody mends it one end of a rung has come out of its knot here and there.)
    const slip = q < 0.13 ? 0.42 : 0.05 * (k.shake() - 0.5), a = on(-1.24, y), b = on(1.24, y - slip); k.use(WOOD, 0); k.pole([a, b], 0.021 + 0.006 * k.shake(), 4);
  }
  yield;
  // What is left over of the ropes lies in the sand, and a stone holds the lowest rung.
  const r = l.line[l.line.length - 1][1]; for (const e of [-1, 1]) { const n = 13, path: P3[] = [on(e, low + 0.05)]; for (let i = 0; i < n; i++) { const a = i * 0.72 + e, q = 0.10 + 0.016 * i; path.push(at(e * 0.42 + Math.cos(a) * q, low + 0.03 + 0.002 * i, r + 0.12 + Math.sin(a) * q)); } k.use(WOOD, 0); k.rope(path, 0.022); }
  stone(k, at(0.04, low, r + 0.02), 0.26);
  rag(k, s, on(1, low * 0.45), 0.9, 0.24, left ? LINEN : INDIGO); rag(k, s, on(-1, low + 5.2), 0.8, 0.22, MADDER);
}

function* iron(k: Kit, s: Site, l: Ladder, at: At): Generator<void> {
  const low = l.line[l.line.length - 1][0], r0 = l.line[0][1], edge = Math.min(brink(s, l), r0 - 0.3) - 0.35, foot = l.line[l.line.length - 1][1];
  // How far what it is stayed against lies back: the rock, or the face of a pier. (Under the table of an iron works its slab comes first.)
  const wall = (y: number): number => { if (s.forge) { const v = Math.min(1, Math.max(0, (y - low) / (-SLAB - low))); return y > -SLAB - 1 ? r0 - 0.2 : PIERS.r + PIERS.deep + PIERS.more * (1 - v) ** 1.6; } const t = s.haven.table, tall = t.top - t.foot; return reach(t, l.way, Math.min(1, Math.max(0, (y + tall) / tall))); };
  for (const e of [-1, 1]) {
    // The rails go up over the rim, to hold on to, and come down again on the table.
    const path: P3[] = [at(e * HALF, -0.12, edge - 0.55), at(e * HALF, 0.72, edge - 0.5), at(e * HALF, 1.08, edge - 0.2), at(e * HALF, 1.12, r0 - 0.35), at(e * HALF, 0.86, r0 - 0.06), at(e * HALF, 0.1, r0)];
    for (let y = -2.5; y > low + 1; y -= 2.5) path.push(at(e * HALF, y, outAt(l, y))); path.push(at(e * HALF, low - 0.25, foot));
    k.use(IRON, 0, 0.35); k.pole(path, 0.034, 5); k.use(IRON, 0, 0.3); k.box(...at(e * HALF, 0.02, edge - 0.55), 0.1, 0.025, 0.1, 0, 0, 0);
  }
  yield;
  for (let y = -0.1, i = 0; y > low + 0.15; y -= RUNGS[1], i++) { const r = outAt(l, y); k.use(IRON, 0, 0.45); k.pole([at(-HALF, y, r), at(HALF, y, r)], 0.019, 4); if (i % 24 === 23) yield; }
  // Stays, a pair every few metres, spread like the legs of a trestle, and a plate where they go into the stone.
  const n = Math.max(2, Math.round(-low / 5.6));
  for (let i = 0; i < n; i++) {
    const y = -1.9 + (low + 4.2) * i / (n - 1), r = outAt(l, y), w = wall(y - 0.5), gap = r - w; if (gap < 0.05) continue;
    for (const e of [-1, 1]) { const wide = HALF + Math.min(1.1, gap * 0.22); k.use(IRON, 0, 0.4); k.pole([at(e * HALF, y, r), at(e * wide, y - 0.2, w - 0.15)], 0.021, 4); if (gap > 1.4) k.pole([at(e * HALF, y - Math.min(1.9, gap * 0.42), outAt(l, y - 1.2)), at(e * mix(HALF, wide, 0.62), y - 0.13, r - gap * 0.62)], 0.015, 3); k.use(IRON, 0, 0.3); k.box(...at(e * wide, y - 0.2, w + 0.02), 0.13, 0.13, 0.03, Math.PI / 2 - (l.way - s.face)); }
    if (gap > 0.8) { k.use(IRON, 0, 0.4); k.pole([at(-HALF - Math.min(1.1, gap * 0.22) * 0.55, y - 0.11, r - gap * 0.55), at(HALF + Math.min(1.1, gap * 0.22) * 0.55, y - 0.11, r - gap * 0.55)], 0.015, 3); }
  }
}

function* stair(k: Kit, s: Site, l: Ladder, f: Frame, at: At, left: boolean): Generator<void> {
  const gone = left ? 0.14 : 0, salt = !!s.stilts;
  for (const { a, b, wide } of l.flights) { steps(k, at(...a), at(...b), wide, gone); yield; }
  for (const [n, { at: [u, y, r], hu, hr, posts }] of l.rests.entries()) {
    const [x, , z] = at(u, 0, r), way = Math.sign(u) || 1, last = n === l.rests.length - 1, pad: Pad = { x, z, y: s.deck + y, hx: hu, hz: hr, turn: f.turn, sx: 0, sz: 0, cross: true, gone: gone * 0.4, rail: false, gates: [], first: 0, last: 0 };
    floor(k, pad); railing(k, pad, { edges: [[way * hu, -hr, way * hu, hr], [-hu, hr, hu, hr], ...(last ? [] : [[-hu, -hr, hu, -hr] as const])] });
    // It stands on trunks of its own, crossed once or twice; those under the topmost lean against the rim.
    const top = (p: Spot): P3 => at(p[0], y - 0.12, p[2]), bend = (): number => (k.shake() - 0.5) * 0.10;
    for (const p of posts) { k.use(WOOD, 0); k.pole([at(p[0] + bend(), p[1] - 0.4, p[2] + bend()), at(p[0] + bend(), mix(p[1], y, 0.5), p[2] + bend()), top(p)], [0.125, 0.115, 0.10], 6); if (salt) { const [cx, , cz] = at(p[0], 0, p[2]); crust(k, cx, cz, 0.12, s.stilts!.grown); } }
    if (last) { for (const e of [-1, 1]) { k.use(WOOD, 0); beam(k, at(u + e * hu * 0.8, y - 0.2, r + hr - 0.1), at(u + e * hu * 0.8, y - 2.0, 33.3), 0.05, 0.07); } yield; continue; }
    const [p, q] = posts, high = y - Math.max(p[1], q[1]), many = Math.max(1, Math.round(high / 5.5)); for (let i = 0; i < many; i++) { const y0 = Math.max(p[1], q[1]) + high * (i + 0.08) / many, y1 = Math.max(p[1], q[1]) + high * (i + 0.92) / many; k.use(WOOD, 0); k.pole(i % 2 ? [at(p[0], y0, p[2]), at(q[0], y1, q[2])] : [at(q[0], y0, q[2]), at(p[0], y1, p[2])], 0.055, 4); const o = posts[2]; k.use(WOOD, 0); k.pole(i % 2 ? [at(p[0], y1, p[2]), at(o[0], y0, o[2])] : [at(p[0], y0, p[2]), at(o[0], y1, o[2])], 0.05, 4); }
    yield;
  }
}

function* basket(k: Kit, s: Site, l: Ladder, f: Frame, at: At): Generator<void> {
  const [, r] = l.line[0], low = l.line[1][0], floorY = low + 0.30, tip: Spot = [0, 2.0, r];
  // On the table: a boom in the fork of two crossed legs, its tail held down by a crate of stones, and the drum on which the rope is wound.
  k.use(WOOD, 0); beam(k, at(0, 0.98, 29.7), at(0, tip[1] + 0.13, r + 0.35), 0.11, 0.13);
  for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([at(e * 0.95, -0.05, 32.5), at(-e * 0.16, 1.92, 32.75)], [0.10, 0.075], 6, 0, true); k.use(WOOD, 0); k.pole([at(e * 0.55, -0.05, 30.5), at(e * 0.5, 0.95, 30.5)], 0.075, 5, 0, true); }
  k.use(SACK, LINEN); k.pole([at(-0.13, 1.56, 32.68), at(0.13, 1.60, 32.68)], 0.17, 7);
  k.use(WOOD, 0); k.pole([at(-0.64, 0.72, 30.5), at(0.64, 0.72, 30.5)], 0.05, 6, 0, true); k.use(WOOD, 0); k.pole([at(-0.36, 0.72, 30.5), at(0.36, 0.72, 30.5)], 0.19, 9, 0, true);
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + 0.3 + e * 0.3; k.use(WOOD, 0); k.pole([at(e * 0.7, 0.72 - Math.sin(a) * 0.52, 30.5 - Math.cos(a) * 0.52), at(e * 0.7, 0.72 + Math.sin(a) * 0.52, 30.5 + Math.cos(a) * 0.52)], 0.022, 4); }
  k.use(WOOD, 0); k.box(...at(0, 0.28, 29.65), 0.42, 0.28, 0.32, f.turn); for (let i = 0; i < 5; i++) stone(k, at((k.roll() - 0.5) * 0.5, 0.50, 29.65 + (k.roll() - 0.5) * 0.35), 0.13 + 0.05 * k.roll());
  k.use(SACK, LINEN); k.pole([at(0, 0.55, 29.72), at(0, 0.92, 29.72)], 0.05, 5);
  yield;
  // The wheel at its tip, and the rope: from the drum over that and down to the hook. A second, thin one goes down beside it to a peg, to pull at when somebody wants to come up.
  const wheel = (rad: number, half: number): void => { k.sheet(12, 1, (u, v, p) => { const a = u * TAU, [x, y, z] = at((v - 0.5) * 2 * half, tip[1] - 0.12 + Math.sin(a) * rad, r + Math.cos(a) * rad); p.x = x; p.y = y; p.z = z; p.a = a * rad; p.b = v * half; p.open = 0.9; }, true); };
  k.use(WOOD, 0); wheel(0.21, 0.045); for (const e of [-1, 1]) { k.use(IRON, 0); k.pole([at(e * 0.075, tip[1] + 0.12, r), at(e * 0.075, tip[1] - 0.16, r)], 0.022, 4); k.use(WOOD, 0); k.sheet(12, 1, (u, v, p) => { const a = e * u * TAU, q = v * 0.21, c = at(e * 0.045, tip[1] - 0.12 + Math.sin(a) * q, r + Math.cos(a) * q); p.x = c[0]; p.y = c[1]; p.z = c[2]; p.a = a; p.b = q; p.open = 0.9; }, true); }
  const hook = floorY + 2.35, line: P3[] = [at(0.05, 0.9, 30.5), at(0, tip[1] + 0.09, r - 0.05), at(0, tip[1] - 0.05, r + 0.2)], n = 14; for (let i = 1; i <= n; i++) line.push(at(0, mix(tip[1] - 0.12, hook, i / n), r + 0.2 * (1 - i / n)));
  k.use(WOOD, 0); k.rope(line, 0.030); k.use(WOOD, 0); k.rope(k.hang(at(-0.5, 0.05, 34.05), at(-1.15, low + 0.35, r + 0.5), 0, 12).map(([x, y, z], i): P3 => { const q = Math.sin(i / 12 * Math.PI) * 0.5; return [x + q * f.s, y, z + q * f.c]; }), 0.014, 0.35);
  k.use(WOOD, 0); k.pole([at(-1.15, low - 0.3, r + 0.5), at(-1.18, low + 0.5, r + 0.55)], 0.045, 5, 0, true);
  // (Rags in it, so that one sees where it hangs, and that it is not a crack in the wall behind.)
  for (const up of [6.5, 13, 22, 34, 50]) if (up < -low - 8) rag(k, s, at(0.02, low + up, r), 1.3 + 0.02 * up, 0.42, up < 10 ? MADDER : INDIGO);
  yield;
  // The basket on a few planks: woven of reed round a frame, its rim bound with cloth.
  const [x, , z] = at(0, 0, r), y = f.y + floorY; floor(k, { x, z, y: y - 0.02, hx: 1.05, hz: 0.95, turn: f.turn, sx: 0, sz: 0, cross: true, gone: 0, rail: false, gates: [], first: 0, last: 0 }, { beams: false });
  for (const e of [-0.62, 0.62]) { k.use(WOOD, 0); k.pole([at(e, floorY - 0.24, r - 1.15), at(e + 0.05, floorY - 0.25, r + 1.12)], [0.17, 0.15], 7, 0, true); }
  const form = [[0.46, 0], [0.56, 0.22], [0.61, 0.55], [0.60, 0.88], [0.63, 1.04]] as const, woven = (inside: boolean): void => { const m = form.length - 1; k.use(BOARD, REED, 0.4); k.sheet(14, m, (u, v, p) => { const [q, h] = form[Math.round(v * m)], a = (inside ? 1 : -1) * u * TAU, w = q - (inside ? 0.04 : 0); p.x = x + Math.cos(a) * w; p.z = z + Math.sin(a) * w; p.y = y + 0.05 + h; p.a = h * 1.4; p.b = u * TAU * q; p.open = inside ? 0.25 + 0.45 * v : 0.65 + 0.3 * v; }, true); };
  woven(false); woven(true); k.use(BOARD, REED, 0.3); k.turned(x, y + 0.07, z, [[0.45, 0], [0.01, 0.01]], 10, 0.4);
  const ring = (h: number, q: number, thick: number): void => { k.pole(Array.from({ length: 15 }, (_, i): P3 => [x + Math.cos(i / 14 * TAU) * q, y + 0.05 + h, z + Math.sin(i / 14 * TAU) * q]), thick, 4); };
  k.use(SACK, LINEN); ring(1.05, 0.62, 0.05); k.use(WOOD, 0); ring(0.55, 0.625, 0.022); ring(0.03, 0.47, 0.03);
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 2; k.use(WOOD, 0); k.rope([[x + Math.cos(a) * 0.61, y + 1.02, z + Math.sin(a) * 0.61], [x + Math.cos(a) * 0.05, f.y + hook - 0.05, z + Math.sin(a) * 0.05]], 0.018); }
  k.use(IRON, 0); k.pole([[x, f.y + hook - 0.14, z], [x, f.y + hook + 0.1, z]], 0.035, 5);
}
